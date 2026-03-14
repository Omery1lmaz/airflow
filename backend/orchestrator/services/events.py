from django.db import transaction
from orchestrator.models import RunEvent

def emit_event(workflow_run_id: int, event_type: str, message: str, source: str = 'system', task_run_id: int = None, actor=None):
    """
    Utility to reliably document state changes in the append-only events timeline.
    Since some events are emitted inside transactions that might be rolled back (though we avoid that),
    or need to be emitted separately, this is a clean wrapper.
    """
    RunEvent.objects.create(
        workflow_run_id=workflow_run_id,
        task_run_id=task_run_id,
        event_type=event_type,
        message=message,
        source=source,
        actor=actor
    )
