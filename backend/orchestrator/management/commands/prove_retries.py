from django.core.management.base import BaseCommand
from orchestrator.models import Workflow, TaskDefinition, Workspace
from orchestrator.services.runner import trigger_workflow_run
from django.contrib.auth.models import User
import time
import os

class Command(BaseCommand):
    help = 'Proves deterministic Attempt/Retry bounds.'

    def handle(self, *args, **options):
        workspace, _ = Workspace.objects.get_or_create(name='Demo Workspace')
        admin_user, _ = User.objects.get_or_create(username='admin')
        
        # Ensure job script exists
        job_dir = '/app/jobs' if os.environ.get('IN_DOCKER') else os.path.join(os.getcwd(), 'jobs')
        os.makedirs(job_dir, exist_ok=True)
        script_path = os.path.join(job_dir, 'fail_script.py')
        with open(script_path, 'w') as f:
            f.write("import sys; print('Failing intentionally'); sys.exit(1)")
            
        print(f"Created script at {script_path}")

        workflow = Workflow.objects.create(title="Retry Test Workflow", description="Tests bounds", workspace=workspace)
        
        TaskDefinition.objects.create(
            workflow=workflow,
            task_key="fail_task",
            name="Always Fails",
            binary="python",
            script_path="fail_script.py",
            max_retries=2,
            retry_delay_seconds=2
        )
        
        run = trigger_workflow_run(workflow.id, admin_user)
        self.stdout.write(f"Triggered workflow run {run.id}. Waiting for completion...")
        
        for _ in range(30):
            run.refresh_from_db()
            if run.status in ['success', 'failed']:
                break
            time.sleep(1)
            
        self.stdout.write(f"\nFinal Workflow Status: {run.status}")
        
        for tr in run.task_runs.all():
            self.stdout.write(f"\nTask: {tr.task_definition.task_key}")
            self.stdout.write(f"Status: {tr.status}")
            self.stdout.write(f"Final Attempt Count: {tr.attempt} (Expected 3: 1 initial + 2 retries)")
            self.stdout.write(f"Exit Code: {tr.exit_code}")
            self.stdout.write(f"Error Reason: {tr.error_reason}")
            self.stdout.write("--- Log Tail ---")
            lines = (tr.log_text or "").split('\n')
            for line in lines[-10:]:
                self.stdout.write(line)
