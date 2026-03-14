# RUNBOOK — Orchestrator + CRM

## 1. Boot

```bash
make demo-up        # Build images, start Postgres/Redis/Backend/Worker/Frontend
make logs           # Tail logs
```

### Service Expectations

| Service | Port | Health Check |
|---------|------|-------------|
| Postgres | 5432 | `pg_isready` |
| Redis | 6379 | `redis-cli ping` |
| Backend (Django) | 8000 | `GET /api/health/` → `{"status":"ok"}` |
| Worker (Celery) | — | Connected to Redis broker |
| Frontend (Vite) | 5173 | Dev server |

### First-time Setup
The backend startup runs `python manage.py migrate` then `python manage.py seed_data` automatically.

---

## 2. Authentication

### Login
```bash
POST /api/auth/login/
Content-Type: application/json
{"username": "admin", "password": "admin"}
# Returns: {"token": "abc123..."}
```

### Using Tokens
All API requests require:
```
Authorization: Token <token>
X-Workspace-Id: <workspace_id>
```

### Roles
| Role | Read | Export CSV | Trigger/Cancel/Restart | Metrics |
|------|------|-----------|----------------------|---------|
| viewer | ✅ | ❌ | ❌ | ❌ |
| operator | ✅ | ✅ | ✅ | ❌ |
| admin | ✅ | ✅ | ✅ | ✅ |

---

## 3. Common Failures & Fixes

### Database connection refused
```
django.db.utils.OperationalError: could not connect to server
```
**Fix**: Ensure Postgres is healthy: `docker compose ps postgres`. Check `DB_HOST`, `DB_USER`, `DB_PASSWORD` env vars.

### Redis connection refused
```
celery.exceptions.OperationalError: Error while reading from socket
```
**Fix**: `docker compose ps redis`. Verify `CELERY_BROKER_URL=redis://redis:6379/0`.

### Celery worker not picking up tasks
**Fix**: Check worker logs: `docker compose logs worker`. Ensure worker started after backend is healthy. Restart: `docker compose restart worker`.

### Permission denied (403)
**Check**:
1. Is `Authorization: Token <token>` header present? (Missing → 401)
2. Is `X-Workspace-Id` header present? (Missing → 403)
3. Does user have a `WorkspaceMembership` for that workspace?
4. Does the role match the required level? (viewer/operator/admin)

### Celery Beat (scheduled tasks) not running
Beat is not in `docker-compose.yml` by default. Run manually:
```bash
docker compose exec worker celery -A core beat -l INFO
```
Schedule: `cleanup-task-outputs-daily` at 03:00 UTC.

---

## 4. Running Tests

```bash
# All tests (Docker)
make release-check

# All tests (local, requires venv + Postgres)
make release-check-local

# Individual suites
make test-orchestrator          # 68 tests (Docker)
make test-crm                   # 63 tests (Docker)
make test-frontend               # Frontend tests (Docker)
make test-orchestrator-local     # Local orchestrator
make test-crm-local              # Local CRM
```

---

## 5. Key Environment Variables

| Variable | Default | Description |
|---------|---------|-------------|
| `DB_NAME` | `orchestrator` | Postgres database name |
| `DB_USER` | `admin` | Postgres user |
| `DB_PASSWORD` | `admin` | Postgres password |
| `DB_HOST` | `postgres` | Postgres host (Docker service name) |
| `CELERY_BROKER_URL` | `redis://redis:6379/0` | Redis broker for Celery |
| `CELERY_TASK_ALWAYS_EAGER` | `False` | Set `True` for sync task execution in tests |
| `TASK_OUTPUT_MAX_AGE_DAYS` | `7` | Output retention: delete outputs older than N days |
| `TASK_OUTPUT_MAX_PER_TASK` | `20` | Max outputs per task definition |
| `TASK_OUTPUT_MAX_BYTES_PER_TASK` | `512000` | Max bytes per task output |
| `RESTART_RATE_LIMIT_PER_MINUTE` | `5` | Max restart calls per minute per workflow run |
| `MAX_SNAPSHOTS_PER_RUN` | `20` | Max snapshots per workflow run (10 pre/post pairs) |

---

## 6. E2E Smoke Checklist

### CRM Smoke

| Step | Command / Action | Expected |
|------|-----------------|----------|
| 1. List contacts | `GET /api/contacts/?limit=5` | 200, paginated response with `count`, `results` |
| 2. Filter by tier | `GET /api/contacts/?tier=HOT` | 200, only HOT-tier contacts |
| 3. Pagination | `GET /api/contacts/?offset=0&limit=2` | 200, `next` link present |
| 4. Company detail | `GET /api/companies/1/` | 200, company with score |
| 5. Export CSV | `GET /api/contacts/export_csv/` | 200, `Content-Type: text/csv` |
| 6. Export limit | Mock 5001 rows | 400, `EXPORT_LIMIT_EXCEEDED` |
| 7. Unauth access | `GET /api/contacts/` (no token) | 401 |
| 8. Viewer export | `GET /api/contacts/export_csv/` (viewer) | 403 |

### Orchestrator Smoke

| Step | Command / Action | Expected |
|------|-----------------|----------|
| 1. Trigger run | `POST /api/workflow-runs/` `{"workflow": 1}` | 201, run created with `pending` tasks |
| 2. Cancel mid-run | `POST /api/workflow-runs/<id>/cancel/` | 200, status → `cancelled`, tasks → `cancelled` |
| 3. Restart failed task | `POST /api/task-runs/<id>/restart/` `{"cascade": true}` | 200, task → `queued`, downstream `skipped` → `pending` |
| 4. Restart (no cascade) | `POST /api/task-runs/<id>/restart/` `{"cascade": false}` | 200, only target task restarted |
| 5. Restart all failed | `POST /api/workflow-runs/<id>/restart_failed/` | 200, all `failed` tasks → `queued` |
| 6. View snapshots | `GET /api/workflow-runs/<id>/` | 200, `snapshots` nested in serializer |
| 7. Rate limit | Restart >5 times in 1 minute | 429, `RATE_LIMITED` |
| 8. Metrics (admin) | `GET /api/metrics/` (admin) | 200, `counters` + `timings` |
| 9. Metrics (unauth) | `GET /api/metrics/` (no token) | 401 |
| 10. Metrics (viewer) | `GET /api/metrics/` (viewer) | 403 |

### Retention Notes
- **Output cleanup**: Celery Beat runs `cleanup_task_outputs_task` daily at 03:00 UTC
- **Snapshot retention**: Creating new snapshots auto-deletes oldest beyond `MAX_SNAPSHOTS_PER_RUN` limit
