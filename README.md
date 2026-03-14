# Orchestrator Platform

A modern B2B platform combining a CRM engine with an Airflow-style workflow orchestration layer, designed for deterministic data execution and seamless synchronization.

## Features
- **Workflow Orchestration**: Define complex, dependent jobs and run them predictably.
- **Embedded CRM**: Manage Companies, Contacts, and Opportunities with automatic scoring and strict tenancy.
- **Role-Based Access Control**: Viewer, Operator, and Admin roles providing granular permissions.
- **Immutable Snapshots**: Workflows retain published configurations for historical traceability and rollbacks.

## Tech Stack
- **Backend**: Django, Django REST Framework, Celery, PostgreSQL, Redis.
- **Frontend**: React, TypeScript, Next.js (Marketing), Vite (App), TailwindCSS.

## Getting Started
Please refer to the [RUNBOOK.md](RUNBOOK.md) for local setup, testing, and deployment commands.

## Documentation
- [Architecture Guide](docs/architecture.md)
- [Testing Standards](docs/testing.md)
