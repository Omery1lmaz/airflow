"""
Snapshot helper for capturing WorkflowRun state before/after restarts.
"""

from django.conf import settings
from orchestrator.models import RunSnapshot, TaskRun


def capture_run_snapshot(workflow_run, snapshot_type, actor=None):
    """Capture a point-in-time snapshot of all TaskRun states in a WorkflowRun.

    Also enforces snapshot retention: deletes oldest snapshots beyond
    MAX_SNAPSHOTS_PER_RUN (default 20 = 10 pre/post pairs).

    Args:
        workflow_run: WorkflowRun instance
        snapshot_type: 'pre_restart' or 'post_restart'
        actor: User who triggered the snapshot (optional)

    Returns:
        RunSnapshot instance
    """
    task_runs = TaskRun.objects.filter(
        workflow_run=workflow_run
    ).select_related('task_definition').prefetch_related('outputs')

    tasks_data = {}
    for tr in task_runs:
        tasks_data[tr.task_definition.task_key] = {
            'task_run_id': tr.id,
            'task_name': tr.task_definition.name,
            'status': tr.status,
            'attempt': tr.attempt,
            'error_reason': tr.error_reason or None,
            'output_count': tr.outputs.count(),
        }

    snapshot_data = {
        'workflow_run_id': workflow_run.id,
        'workflow_run_status': workflow_run.status,
        'task_count': len(tasks_data),
        'tasks': tasks_data,
    }

    snapshot = RunSnapshot.objects.create(
        workflow_run=workflow_run,
        snapshot_type=snapshot_type,
        data=snapshot_data,
        actor=actor
    )

    # Enforce retention: keep only newest MAX_SNAPSHOTS_PER_RUN
    max_snapshots = getattr(settings, 'MAX_SNAPSHOTS_PER_RUN', 20)
    total = RunSnapshot.objects.filter(workflow_run=workflow_run).count()
    if total > max_snapshots:
        excess = total - max_snapshots
        oldest_ids = list(
            RunSnapshot.objects.filter(workflow_run=workflow_run)
            .order_by('created_at')
            .values_list('id', flat=True)[:excess]
        )
        RunSnapshot.objects.filter(id__in=oldest_ids).delete()

    return snapshot
