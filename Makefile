.PHONY: help verify-governance db-up up down logs lint typecheck test

help:
	@echo "Comandos disponibles en Buswagen:"
	@echo "  make verify-governance  - Comprueba que ROADMAP.md esta ignorado por Git"
	@echo "  make db-up              - Levanta solo PostgreSQL en segundo plano"
	@echo "  make up                 - Levanta todo el stack (db, backend, frontend)"
	@echo "  make down               - Detiene los contenedores"
	@echo "  make logs               - Muestra logs en tiempo real"
	@echo "  make lint               - Ejecuta linters en backend y frontend"
	@echo "  make typecheck          - Verifica tipado estricto en frontend y backend"
	@echo "  make test               - Ejecuta suites de tests"

verify-governance:
	@git check-ignore -q ROADMAP.md && echo "OK: ROADMAP.md esta excluido de Git." || (echo "ERROR: ROADMAP.md NO esta en .gitignore" && exit 1)

db-up:
	docker compose up -d db

up: verify-governance
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

lint:
	docker compose exec backend ruff check .
	docker compose exec frontend npm run lint

typecheck:
	docker compose exec backend mypy --namespace-packages --explicit-package-bases app
	docker compose exec frontend npm run typecheck

test:
	docker compose exec backend pytest