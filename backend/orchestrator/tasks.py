from celery import shared_task
from django.db import transaction, OperationalError
from django.utils import timezone
from .models import WorkflowRun, TaskRun, TaskOutput
from .services.executors import PythonSubprocessExecutor
from .services.events import emit_event

import logging
import time as _time
logger = logging.getLogger(__name__)


@shared_task
def execute_workflow_run(workflow_run_id: int):
    """Claims a queued WorkflowRun and dispatches root tasks."""
    tasks_to_trigger = []
    with transaction.atomic():
        try:
            workflow_run = WorkflowRun.objects.select_for_update(nowait=True).get(id=workflow_run_id)
        except WorkflowRun.DoesNotExist:
            return f"WorkflowRun {workflow_run_id} not found."
        except OperationalError:
            logger.debug(f"WorkflowRun {workflow_run_id} already claimed (lock held by another worker).")
            return f"WorkflowRun {workflow_run_id} already claimed — noop."

        if workflow_run.status != 'queued':
            return f"WorkflowRun {workflow_run_id} is not queued. Status: {workflow_run.status}"

        # Transition queued -> running safely within lock
        workflow_run.status = 'running'
        workflow_run.started_at = timezone.now()
        workflow_run.save(update_fields=['status', 'started_at', 'updated_at'])

        emit_event(
            workflow_run_id=workflow_run.id,
            event_type="run_started",
            message="Workflow run started.",
            source="worker"
        )

        # Identify root task runs (pending with no dependencies)
        all_task_runs = list(workflow_run.task_runs.select_for_update().filter(status='pending'))

        for tr in all_task_runs:
            if not tr.task_definition.dependencies:
                tr.status = 'queued'
                tr.save(update_fields=['status', 'updated_at'])
                tasks_to_trigger.append(tr.id)

    # Dispatch root tasks after commit
    if tasks_to_trigger:
        transaction.on_commit(lambda ids=tasks_to_trigger: [execute_task_run.delay(tid) for tid in ids])

    return f"WorkflowRun {workflow_run_id} claimed. Queued {len(tasks_to_trigger)} root tasks."


@shared_task
def execute_task_run(task_run_id: int):
    """Executes a single TaskRun, persists telemetry, handles retry, evaluates DAG."""

    # --- Phase 1: Claim the TaskRun (queued -> running) ---
    with transaction.atomic():
        try:
            task_run = TaskRun.objects.select_for_update(nowait=True).get(id=task_run_id)
        except TaskRun.DoesNotExist:
            return f"TaskRun {task_run_id} not found."
        except OperationalError:
            logger.debug(f"TaskRun {task_run_id} already claimed (lock held by another worker).")
            return f"TaskRun {task_run_id} already claimed — noop."

        if task_run.status in ['success', 'failed', 'skipped', 'cancelled']:
            return f"TaskRun {task_run_id} already terminal: {task_run.status}"

        if task_run.status != 'queued':
            return f"TaskRun {task_run_id} not queued: {task_run.status}"

        # If workflow has been cancelled, abort before locking
        if task_run.workflow_run.status == 'cancelled':
            task_run.status = 'cancelled'
            task_run.log_text = (task_run.log_text or "") + "\nWorkflow was cancelled before task started."
            task_run.save(update_fields=['status', 'log_text', 'updated_at'])
            return f"TaskRun {task_run_id} aborted (workflow cancelled)."

        # Transition to running, increment attempt
        task_run.status = 'running'
        task_run.attempt += 1
        task_run.started_at = timezone.now()
        task_run.log_text = (task_run.log_text or "") + f"\n[attempt {task_run.attempt}] Started at {task_run.started_at}"
        task_run.save(update_fields=['status', 'attempt', 'started_at', 'log_text', 'updated_at'])

    workflow_run_id = task_run.workflow_run_id
    task_def = task_run.task_definition

    emit_event(
        workflow_run_id=workflow_run_id,
        task_run_id=task_run_id,
        event_type="task_started",
        message=f"Task started (Attempt {task_run.attempt}).",
        source="worker"
    )

    # --- Phase 2: Execute via PythonSubprocessExecutor ---
    executor = PythonSubprocessExecutor()
    _exec_start = _time.monotonic()
    result = executor.execute(task_run)
    _exec_ms = (_time.monotonic() - _exec_start) * 1000

    from .metrics import metrics
    metrics.record_timing('task_exec_duration_ms', _exec_ms)

    # --- Phase 3: Persist telemetry ---
    task_failed = result.failure_reason is not None
    should_retry = False

    with transaction.atomic():
        tr = TaskRun.objects.select_for_update().get(id=task_run_id)
        tr.exit_code = result.exit_code
        tr.error_reason = (result.failure_reason or "")[:255]  # truncate to field max

        # Build log
        log_entry = f"\n--- stdout ---\n{result.stdout}\n--- stderr ---\n{result.stderr}"
        tr.log_text = (tr.log_text or "") + log_entry

        # Persist structured TaskOutput rows
        if result.stdout.strip():
            import json
            clean_stdout = []
            for line in result.stdout.splitlines():
                if line.strip().startswith('{"__task_output__":') or line.strip().startswith('{"__task_output__" :'):
                    try:
                        parsed = json.loads(line)
                        if "__task_output__" in parsed:
                            TaskOutput.objects.create(task_run=tr, kind='json', content=json.dumps(parsed['__task_output__']))
                            continue
                    except json.JSONDecodeError:
                        pass
                clean_stdout.append(line)
            
            clean_stdout_str = "\n".join(clean_stdout).strip()
            if clean_stdout_str:
                TaskOutput.objects.create(task_run=tr, kind='stdout', content=clean_stdout_str)
        if result.stderr.strip():
            TaskOutput.objects.create(task_run=tr, kind='stderr', content=result.stderr)

        if task_failed:
            # Check if workflow was cancelled mid-execution:
            workflow_run = WorkflowRun.objects.get(id=workflow_run_id)
            if workflow_run.status == 'cancelled':
                tr.status = 'cancelled'
                tr.finished_at = timezone.now()
                tr.log_text += f"\n[attempt {tr.attempt}] Failed/Interrupted ({result.failure_reason}). Workflow cancelled."
                emit_event(
                    workflow_run_id=workflow_run_id,
                    task_run_id=task_run_id,
                    event_type="task_cancelled",
                    message="Task cancelled due to workflow cancellation mid-execution.",
                    source="worker"
                )
            elif tr.attempt <= task_def.max_retries:
                # Reset to queued for retry.  attempt 1 vs max_retries 1 means 1 retry is allowed.
                tr.status = 'queued'
                tr.finished_at = None
                tr.log_text += f"\n[attempt {tr.attempt}] Failed ({result.failure_reason}). Retrying in {task_def.retry_delay_seconds}s..."
                should_retry = True
                emit_event(
                    workflow_run_id=workflow_run_id,
                    task_run_id=task_run_id,
                    event_type="task_retrying",
                    message=f"Task failed ({result.failure_reason}). Retrying in {task_def.retry_delay_seconds}s...",
                    source="worker"
                )
            else:
                tr.status = 'failed'
                tr.finished_at = timezone.now()
                tr.log_text += f"\n[attempt {tr.attempt}] Failed ({result.failure_reason}). No retries left."
                emit_event(
                    workflow_run_id=workflow_run_id,
                    task_run_id=task_run_id,
                    event_type="task_failed",
                    message=f"Task failed ({result.failure_reason}). No retries left.",
                    source="worker"
                )
        else:
            # Check if workflow was cancelled mid-execution:
            workflow_run = WorkflowRun.objects.get(id=workflow_run_id)
            if workflow_run.status == 'cancelled':
                tr.status = 'cancelled'
                tr.finished_at = timezone.now()
                tr.log_text += f"\n[attempt {tr.attempt}] Completed successfully but Workflow mapping is cancelled."
                emit_event(
                    workflow_run_id=workflow_run_id,
                    task_run_id=task_run_id,
                    event_type="task_cancelled",
                    message="Task finished, but workflow cancelled mid-execution.",
                    source="worker"
                )
            else:
                tr.status = 'success'
                tr.finished_at = timezone.now()
                tr.log_text += f"\n[attempt {tr.attempt}] Completed successfully at {tr.finished_at}"
                emit_event(
                    workflow_run_id=workflow_run_id,
                    task_run_id=task_run_id,
                    event_type="task_success",
                    message="Task completed successfully.",
                    source="worker"
                )

        tr.save(update_fields=['status', 'exit_code', 'error_reason', 'finished_at', 'log_text', 'updated_at'])

    # --- Phase 3b: Schedule retry if needed ---
    if should_retry:
        execute_task_run.apply_async(
            args=[task_run_id],
            countdown=task_def.retry_delay_seconds,
        )
        return f"TaskRun {task_run_id} failed on attempt {task_run.attempt}. Retry scheduled in {task_def.retry_delay_seconds}s."

    # --- Phase 4: DAG evaluation (only on terminal outcome) ---
    tasks_to_trigger = []
    with transaction.atomic():
        try:
            workflow_run = WorkflowRun.objects.select_for_update(nowait=True).get(id=workflow_run_id)
        except OperationalError:
            logger.debug(f"DAG eval lock contention for WorkflowRun {workflow_run_id} — noop.")
            return f"DAG eval lock contention for WR {workflow_run_id} — noop."

        if workflow_run.status != 'running':
            return f"WorkflowRun {workflow_run_id} no longer running (Status: {workflow_run.status}), aborting DAG eval."

        # Lock all sibling task runs for idempotent evaluation
        all_task_runs = list(workflow_run.task_runs.select_for_update().all())
        run_status_map = {t.task_definition.task_key: t.status for t in all_task_runs}

        # Fail-fast: if this task ultimately failed, fail the whole run
        if task_failed:
            workflow_run.status = 'failed'
            workflow_run.finished_at = timezone.now()
            workflow_run.save(update_fields=['status', 'finished_at', 'updated_at'])

            emit_event(
                workflow_run_id=workflow_run_id,
                event_type="run_failed",
                message=f"Workflow run failed due to task '{task_def.task_key}'.",
                source="worker"
            )

            for t in all_task_runs:
                if t.status in ['pending', 'queued']:
                    t.status = 'skipped'
                    t.log_text = (t.log_text or "") + "\nSkipped due to upstream failure."
                    t.save(update_fields=['status', 'log_text', 'updated_at'])
            return f"TaskRun {task_run_id} failed. WorkflowRun {workflow_run_id} marked failed."

        # Evaluate unblocked tasks
        all_completed = True
        for t in all_task_runs:
            if t.status not in ['success', 'failed', 'skipped']:
                all_completed = False

            if t.status == 'pending':
                deps = t.task_definition.dependencies
                deps_met = all(run_status_map.get(dep) == 'success' for dep in deps)
                if deps_met:
                    t.status = 'queued'
                    t.save(update_fields=['status', 'updated_at'])
                    tasks_to_trigger.append(t.id)
                    run_status_map[t.task_definition.task_key] = 'queued'

        if all_completed:
            workflow_run.status = 'success'
            workflow_run.finished_at = timezone.now()
            workflow_run.save(update_fields=['status', 'finished_at', 'updated_at'])
            emit_event(
                workflow_run_id=workflow_run_id,
                event_type="run_success",
                message="Workflow run completed successfully.",
                source="worker"
            )
            return f"WorkflowRun {workflow_run_id} completed successfully."

    # Dispatch newly unblocked tasks after commit
    if tasks_to_trigger:
        transaction.on_commit(lambda ids=tasks_to_trigger: [execute_task_run.delay(tid) for tid in ids])

    return f"TaskRun {task_run_id} completed. Unblocked {len(tasks_to_trigger)} downstream tasks."


@shared_task(name='orchestrator.tasks.cleanup_task_outputs_task')
def cleanup_task_outputs_task():
    """Celery beat task: clean up old/excessive TaskOutputs.

    Reads policy from Django settings (configurable via env):
    - TASK_OUTPUT_MAX_AGE_DAYS (default 7)
    - TASK_OUTPUT_MAX_PER_TASK (default 20)
    - TASK_OUTPUT_MAX_BYTES_PER_TASK (default 500KB)
    """
    import time
    from django.conf import settings

    start = time.monotonic()
    max_age_days = getattr(settings, 'TASK_OUTPUT_MAX_AGE_DAYS', 7)
    max_per_task = getattr(settings, 'TASK_OUTPUT_MAX_PER_TASK', 20)
    max_bytes = getattr(settings, 'TASK_OUTPUT_MAX_BYTES_PER_TASK', 500 * 1024)

    deleted_count = 0
    import datetime as dt

    # 1. Time-based sweep
    cutoff = timezone.now() - dt.timedelta(days=max_age_days)
    count, _ = TaskOutput.objects.filter(created_at__lt=cutoff).delete()
    deleted_count += count

    # 2. Per-TaskRun bounds
    task_run_ids = TaskOutput.objects.values_list('task_run_id', flat=True).distinct()
    affected_task_runs = 0

    for tr_id in task_run_ids:
        outputs = list(TaskOutput.objects.filter(task_run_id=tr_id).order_by('-created_at'))
        to_delete = []
        kept_count = 0
        kept_bytes = 0

        for o in outputs:
            size = len(o.content.encode('utf-8')) if o.content else 0
            if kept_count >= max_per_task or (kept_bytes + size) > max_bytes:
                to_delete.append(o.id)
            else:
                kept_count += 1
                kept_bytes += size

        if to_delete:
            with transaction.atomic():
                c, _ = TaskOutput.objects.filter(id__in=to_delete).delete()
                deleted_count += c
                affected_task_runs += 1

    duration = round(time.monotonic() - start, 2)
    summary = {
        'deleted_count': deleted_count,
        'affected_task_runs': affected_task_runs,
        'duration_seconds': duration,
        'policy': {
            'max_age_days': max_age_days,
            'max_per_task': max_per_task,
            'max_bytes_per_task': max_bytes,
        }
    }
    logger.info("TaskOutput cleanup complete: %s", summary)

    from .metrics import metrics
    metrics.increment('cleanup_task_outputs_deleted_total', deleted_count)
    metrics.increment('cleanup_task_outputs_runs_total')

    return summary

