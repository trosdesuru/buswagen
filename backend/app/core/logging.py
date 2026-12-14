import json
import logging
import sys
import time
import uuid
from contextvars import ContextVar
from datetime import UTC, datetime

from starlette.types import ASGIApp, Message, Receive, Scope, Send

ScalarLogValue = str | int | float | bool | None

REQUEST_ID_HEADER = "x-request-id"
MAX_REQUEST_ID_LENGTH = 64

request_id_ctx: ContextVar[str | None] = ContextVar(
    "buswagen_request_id",
    default=None,
)


def get_current_request_id() -> str | None:
    return request_id_ctx.get()


def _sanitize_request_id(raw_value: str | None) -> str:
    if raw_value is None:
        return uuid.uuid4().hex

    cleaned = raw_value.strip()
    if not cleaned or len(cleaned) > MAX_REQUEST_ID_LENGTH:
        return uuid.uuid4().hex

    if all(ch.isalnum() or ch in ("-", "_", ".") for ch in cleaned):
        return cleaned

    return uuid.uuid4().hex


class JsonLogFormatter(logging.Formatter):
    def __init__(self, service_name: str = "buswagen-backend") -> None:
        super().__init__()
        self.service_name = service_name

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, ScalarLogValue] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "service": self.service_name,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": get_current_request_id(),
        }

        extra_fields = getattr(record, "event_fields", None)
        if isinstance(extra_fields, dict):
            for key, value in extra_fields.items():
                if isinstance(key, str) and (
                    value is None or isinstance(value, str | int | float | bool)
                ):
                    payload[key] = value

        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)

        return json.dumps(payload, ensure_ascii=False)


def configure_structured_logging(debug: bool = False) -> None:
    level = logging.DEBUG if debug else logging.INFO
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonLogFormatter())

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(level)

    for uvicorn_logger_name in ("uvicorn", "uvicorn.error"):
        uv_logger = logging.getLogger(uvicorn_logger_name)
        uv_logger.handlers.clear()
        uv_logger.propagate = True

    access_logger = logging.getLogger("uvicorn.access")
    access_logger.handlers.clear()
    access_logger.propagate = False


def log_structured_event(
    logger: logging.Logger,
    level: int,
    message: str,
    **fields: ScalarLogValue,
) -> None:
    logger.log(level, message, extra={"event_fields": fields})


class RequestTelemetryMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.logger = logging.getLogger("buswagen.http")

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        incoming_id: str | None = None
        for raw_key, raw_val in scope.get("headers", ()):
            if raw_key.lower() == b"x-request-id":
                incoming_id = raw_val.decode("latin-1")
                break

        request_id = _sanitize_request_id(incoming_id)
        token = request_id_ctx.set(request_id)
        started_at = time.perf_counter()
        status_code = 500
        method = str(scope.get("method", "UNKNOWN"))
        path = str(scope.get("path", ""))

        async def send_with_request_id(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = int(message["status"])
                raw_headers = list(message.get("headers", ()))
                has_header = any(
                    key.lower() == b"x-request-id" for key, _ in raw_headers
                )
                if not has_header:
                    raw_headers.append(
                        (b"x-request-id", request_id.encode("latin-1"))
                    )
                    message["headers"] = raw_headers
            await send(message)

        try:
            await self.app(scope, receive, send_with_request_id)
        finally:
            duration_ms = round((time.perf_counter() - started_at) * 1000, 2)
            log_level = logging.DEBUG if path == "/health" else logging.INFO
            log_structured_event(
                self.logger,
                log_level,
                "http_request_completed",
                http_method=method,
                http_path=path,
                http_status=status_code,
                duration_ms=duration_ms,
            )
            request_id_ctx.reset(token)