.PHONY: help demo-up demo-down build logs cli-backend shell test-crm test-crm-local test-frontend test-orchestrator test-orchestrator-local release-check release-check-local test-all-local

help:
	@echo "Available commands:"
	@echo "  demo-up         - Build and start all services detatched"
	@echo "  demo-down       - Stop all services and remove volumes"
	@echo "  build           - Rebuild docker images"
	@echo "  logs            - Tail logs for all services"
	@echo "  cli-backend     - Open a bash shell in the backend container"
	@echo "  shell           - Open a Django shell"
	@echo "  test-crm        - Run CRM tests in Docker (with Postgres)"
	@echo "  test-crm-local  - Run CRM tests locally (requires local Postgres)"
	@echo "  test-frontend   - Run Vite/React tests in the frontend Docker container"
	@echo "  test-orchestrator      - Run orchestrator tests in Docker (eager Celery)"
	@echo "  test-orchestrator-local - Run orchestrator tests locally (requires local Postgres)"

demo: demo-up

demo-up:
	docker compose up --build -d

demo-down:
	docker compose down -v

build:
	docker compose build

logs:
	docker compose logs -f

cli-backend:
	docker compose exec backend bash

shell:
	docker compose exec backend python manage.py shell

test-crm:
	docker compose exec backend python manage.py test crm --verbosity=2

test-crm-local:
	cd backend && python manage.py test crm --verbosity=2

test-frontend:
	docker compose exec frontend npm run test

test-orchestrator:
	docker compose exec -e CELERY_TASK_ALWAYS_EAGER=True backend python manage.py test orchestrator --verbosity=2

test-orchestrator-local:
	cd backend && CELERY_TASK_ALWAYS_EAGER=True python manage.py test orchestrator --verbosity=2

test-all-local:
	@echo "=== Orchestrator Tests ==="
	cd backend && CELERY_TASK_ALWAYS_EAGER=True python manage.py test orchestrator --verbosity=1
	@echo ""
	@echo "=== CRM Tests ==="
	cd backend && python manage.py test crm --verbosity=1
	@echo ""
	@echo "✅ All backend tests passed."

release-check:
	@echo "🚀 Release Check (Docker)"
	@echo "========================="
	@echo ""
	@echo "--- Frontend Tests ---"
	docker compose exec frontend npm run test
	@echo ""
	@echo "--- Orchestrator Tests ---"
	docker compose exec -e CELERY_TASK_ALWAYS_EAGER=True backend python manage.py test orchestrator --verbosity=1
	@echo ""
	@echo "--- CRM Tests ---"
	docker compose exec backend python manage.py test crm --verbosity=1
	@echo ""
	@echo "✅ Release check passed."

release-check-local:
	@echo "🚀 Release Check (Local)"
	@echo "========================="
	@echo ""
	@echo "--- Orchestrator Tests ---"
	cd backend && CELERY_TASK_ALWAYS_EAGER=True python manage.py test orchestrator --verbosity=1
	@echo ""
	@echo "--- CRM Tests ---"
	cd backend && python manage.py test crm --verbosity=1
	@echo ""
	@echo "✅ Release check passed."
