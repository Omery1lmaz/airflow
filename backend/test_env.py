import sys
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from orchestrator.models import *
from orchestrator.services.executors import PythonSubprocessExecutor

# Create a mock task run
u = User.objects.first()
if not u: u = User.objects.create_user('test', 'test@test.com', 'test')
ws = Workspace.objects.first()
if not ws: ws = Workspace.objects.create(name='test')
wf = Workflow.objects.first()
if not wf: wf = Workflow.objects.create(workspace=ws, title='test_wf')
td = TaskDefinition.objects.first()
if not td: td = TaskDefinition.objects.create(workflow=wf, task_key='test_task', name='test_task')

wfr = WorkflowRun.objects.create(workflow=wf, status='queued')
tr = TaskRun.objects.create(workflow_run=wfr, task_definition=td, status='queued')

executor = PythonSubprocessExecutor()
print("Workflow workspace ID:", tr.workflow_run.workflow.workspace_id)

executor_env = os.environ.copy()
executor_env["WORKSPACE_ID"] = str(tr.workflow_run.workflow.workspace_id)
print("Env injected:", executor_env["WORKSPACE_ID"])

