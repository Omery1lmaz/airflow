import logging
from django.core.management.base import BaseCommand
from multiprocessing import Process
from orchestrator.models import WorkflowRun
from orchestrator.tasks import execute_workflow_run

logger = logging.getLogger(__name__)

def attempt_claim(run_id, worker_id):
    """
    Simulates a Celery worker trying to claim the WorkflowRun.
    Instead of `.delay()`, we call the celery task synchronously mapping 
    to the exact locking logic, but inside competing processes.
    """
    import django
    django.setup()
    
    # We call the task directly (synchronously) to simulate celery worker execution
    result = execute_workflow_run(run_id)
    print(f"[Worker {worker_id}] Result: {result}")

class Command(BaseCommand):
    help = 'Verify concurrent claim locks securely on a WorkflowRun without failing it.'

    def handle(self, *args, **kwargs):
        self.stdout.write("Setting up concurrent claim test...")

        # Find or create a queued run
        run = WorkflowRun.objects.filter(status='queued').first()
        if not run:
            run = WorkflowRun.objects.filter(status='draft').first()
            if not run:
                self.stderr.write("No draft or queued WorkflowRun found. Please trigger one or seed the DB.")
                return
            
            run.status = 'queued'
            run.save()
            
        run_id = run.id
        self.stdout.write(f"Targeting WorkflowRun {run_id} (Status: {run.status}). Spawning 5 concurrent workers...")

        processes = []
        for i in range(5):
            p = Process(target=attempt_claim, args=(run_id, i+1))
            processes.append(p)
            p.start()

        for p in processes:
            p.join()

        run.refresh_from_db()
        self.stdout.write(self.style.SUCCESS(f"\nFinal WorkflowRun {run_id} status: {run.status}"))
        self.stdout.write("Expected result: Only ONE worker should have processed it successfully. "
                          "The other 4 should have returned a lock acquisition failure/noop message "
                          "without crashing or marking the run as failed.")
