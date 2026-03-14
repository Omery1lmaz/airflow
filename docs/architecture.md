# Architecture Overview

Orchestrator is a monolithic multi-tenant Django application coupled with an asynchronous Celery worker system and a modern React frontend.

## Core Domain Models

### CRM Layer
1. **Workspace**: The root boundary for all data.
2. **Company / Contact / Opportunity**: Business entities linked to a Workspace. 

### Orchestrator Layer
1. **Workflow**: A logical grouping of dependent tasks.
2. **TaskDefinition**: Defines an individual step (e.g., Extract, Transform, Load) mapped to a Celery task.
3. **WorkflowRun & TaskRun**: Execution artifacts tracking state, logs, and outputs.
4. **WorkflowVersion**: Immutable snapshots of published workflows for auditing and restore operations.

## Execution Flow
- **Trigger**: Workflows are triggered via the API or a scheduled Celery Beat cron job.
- **Scheduler**: The `WorkflowRunner` service computes target tasks and dispatches ready tasks to Celery.
- **Execution**: Celery workers execute the `run_task` function, capture stdout/stderr, save outputs, and recursively trigger downstream tasks upon success.
- **Determinism**: Failed tasks can be restarted (cascading to skipped downstream tasks), carrying over the iteration context accurately.

## Frontend Architecture
- **Marketing App (Next.js)**: Statically optimized landing pages in `marketing/`.
- **Core Dashboard (React/Vite)**: SPA in `frontend/` powered by a custom hook managing polling for real-time task updates.
