from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Buswagen"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str = ""
    SECRET_KEY: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    CORS_ORIGINS: Annotated[list[str], NoDecode] = ["http://localhost:3000"]

    DEMO_MODE_ENABLED: bool = True
    DEMO_ORG_SLUG: str = "autocares-demo"

    @field_validator("DATABASE_URL", "SECRET_KEY")
    @classmethod
    def ensure_not_empty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Missing required environment variable in .env")
        return value

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


settings = Settings()