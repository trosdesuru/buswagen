DIGEST_DIR := .digests

.PHONY: help verify-governance db-up up down logs reset-cache migrate migrate-status migrate-new lint typecheck test digest digest-root digest-backend digest-backend-tests digest-frontend-core digest-frontend-ui digest-clean

help:
	@echo "Comandos disponibles en Buswagen:"
	@echo "  make verify-governance     - Comprueba que ROADMAP.md esta ignorado por Git"
	@echo "  make db-up                 - Levanta solo PostgreSQL en segundo plano"
	@echo "  make up                    - Levanta todo el stack (db, backend, frontend)"
	@echo "  make down                  - Detiene los contenedores"
	@echo "  make logs                  - Muestra logs en tiempo real"
	@echo "  make reset-cache           - Limpia /app/.next y reinicia backend y frontend"
	@echo "  make migrate               - Aplica migraciones pendientes de Alembic (upgrade head)"
	@echo "  make migrate-status        - Muestra revision actual y verifica drift con modelos"
	@echo "  make migrate-new MSG=..    - Genera una nueva migracion autogenerada en Alembic"
	@echo "  make lint                  - Ejecuta linters en backend y frontend"
	@echo "  make typecheck             - Verifica tipado estricto en frontend y backend"
	@echo "  make test                  - Ejecuta suites de tests (pytest + vitest)"
	@echo "  make digest                - Genera todos los digests fragmentados en $(DIGEST_DIR)/"
	@echo "  make digest-root           - Digest de la raiz del proyecto, backend root y frontend root"
	@echo "  make digest-backend        - Digest de backend/app"
	@echo "  make digest-backend-tests  - Digest de backend/tests y migraciones Alembic"
	@echo "  make digest-frontend-core  - Digest de frontend/src (shared, entities, features)"
	@echo "  make digest-frontend-ui    - Digest de frontend/src (widgets y app)"
	@echo "  make digest-clean          - Elimina la carpeta $(DIGEST_DIR)/"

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

reset-cache:
	docker compose stop frontend
	docker compose exec backend sh -c "true" >/dev/null 2>&1 || true
	docker compose run --rm --no-deps --entrypoint sh frontend -c "find /app/.next -mindepth 1 -maxdepth 1 -exec rm -rf {} +"
	docker compose up -d frontend
	docker compose restart backend

migrate:
	docker compose exec backend alembic upgrade head

migrate-status:
	docker compose exec backend alembic current
	docker compose exec backend alembic check

migrate-new:
	@test -n "$(MSG)" || (echo "ERROR: Indica el mensaje con MSG='descripcion'" && exit 1)
	docker compose exec backend alembic revision --autogenerate -m "$(MSG)"

lint:
	docker compose exec backend ruff check .
	docker compose exec frontend npm run lint

typecheck:
	docker compose exec backend mypy --namespace-packages --explicit-package-bases app
	docker compose exec frontend npm run typecheck

test:
	docker compose exec backend pytest
	docker compose exec frontend npm test

digest-root:
	@command -v gitingest >/dev/null 2>&1 || (echo "ERROR: Instala gitingest con 'pipx install gitingest'" && exit 1)
	@mkdir -p $(DIGEST_DIR)
	gitingest . \
		-e "$(DIGEST_DIR)/*" \
		-e "backend/app/*" \
		-e "backend/tests/*" \
		-e "backend/alembic/versions/*" \
		-e "backend/**/__pycache__/*" \
		-e "backend/.venv/*" \
		-e "backend/.pytest_cache/*" \
		-e "backend/.mypy_cache/*" \
		-e "backend/.ruff_cache/*" \
		-e "*.pyc" \
		-e "frontend/src/*" \
		-e "frontend/public/*" \
		-e "frontend/node_modules/*" \
		-e "frontend/.next/*" \
		-e "frontend/coverage/*" \
		-e "frontend/next-env.d.ts" \
		-e "*-lock.json" \
		-e "*.lock" \
		-e ".env" \
		-e "**/.env" \
		-e "**/.env.local" \
		-e "**/.env.*.local" \
		-s 102400 \
		-o $(DIGEST_DIR)/project-root.txt

digest-backend:
	@command -v gitingest >/dev/null 2>&1 || (echo "ERROR: Instala gitingest con 'pipx install gitingest'" && exit 1)
	@mkdir -p $(DIGEST_DIR)
	gitingest backend/app -e "**/__pycache__/*" -e "*.pyc" -s 102400 -o $(DIGEST_DIR)/backend-app.txt

digest-backend-tests:
	@command -v gitingest >/dev/null 2>&1 || (echo "ERROR: Instala gitingest con 'pipx install gitingest'" && exit 1)
	@mkdir -p $(DIGEST_DIR)
	gitingest backend -i "tests/*" -i "alembic/versions/*" -e "**/__pycache__/*" -e "*.pyc" -s 102400 -o $(DIGEST_DIR)/backend-tests.txt

digest-frontend-core:
	@command -v gitingest >/dev/null 2>&1 || (echo "ERROR: Instala gitingest con 'pipx install gitingest'" && exit 1)
	@mkdir -p $(DIGEST_DIR)
	gitingest frontend/src -i "shared/*" -i "entities/*" -i "features/*" -e "*.test.*" -s 102400 -o $(DIGEST_DIR)/frontend-core.txt

digest-frontend-ui:
	@command -v gitingest >/dev/null 2>&1 || (echo "ERROR: Instala gitingest con 'pipx install gitingest'" && exit 1)
	@mkdir -p $(DIGEST_DIR)
	gitingest frontend/src -i "widgets/*" -i "app/*" -s 102400 -o $(DIGEST_DIR)/frontend-ui.txt

digest: digest-root digest-backend digest-backend-tests digest-frontend-core digest-frontend-ui
	@wc -l $(DIGEST_DIR)/*.txt

digest-clean:
	rm -rf $(DIGEST_DIR)