from django.db import transaction
from django.contrib.auth.models import User
from ..models import Workflow, WorkflowRun, TaskRun
from ..tasks import execute_workflow_run
from .events import emit_event

def trigger_workflow_run(workflow_id: int, user: User=None, trigger_type: str='manual') -> WorkflowRun:
    """
    Creates a new WorkflowRun in 'queued' state.
    TaskRun records for every TaskDefinition are created as 'pending'.
    Dispatches Celery task to formally claim and start the WorkflowRun.
    """
    
    with transaction.atomic():
        workflow = Workflow.objects.get(id=workflow_id)
        
        # Create a WorkflowRun
        workflow_run = WorkflowRun.objects.create(
            workflow=workflow,
            status='queued',
            trigger_type=trigger_type
        )

        emit_event(
            workflow_run_id=workflow_run.id,
            event_type="run_queued",
            message="Workflow run triggered successfully via API.",
            source="api",
            actor=user
        )

        task_definitions = workflow.task_definitions.all()
        task_runs = []
        
        # Create all tasks as pending
        for td in task_definitions:
            tr = TaskRun(
                workflow_run=workflow_run,
                task_definition=td,
                status='pending',
                log_text=f"Task {td.task_key} initialized."
            )
            task_runs.append(tr)
            
        TaskRun.objects.bulk_create(task_runs)

    # Dispatch to background task asynchronously for the workflow claim
    transaction.on_commit(lambda: execute_workflow_run.delay(workflow_run.id))
    
    return workflow_run
