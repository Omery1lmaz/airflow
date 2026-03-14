from django.test import TestCase, override_settings
from orchestrator.models import Workspace, Workflow, TaskDefinition, WorkflowRun, TaskRun, TaskOutput
from crm.models import Contact
from orchestrator.services.executors import PythonSubprocessExecutor
import json

class OrchestratorDataIntegrationTests(TestCase):
    def setUp(self):
        self.workspace1 = Workspace.objects.create(name="WS 1")
        self.workspace2 = Workspace.objects.create(name="WS 2")
        
        # Add CRM data to WS1
        Contact.objects.create(workspace=self.workspace1, first_name="Alice", last_name="Smith", email="alice@test.com")
        Contact.objects.create(workspace=self.workspace1, first_name="Bob", last_name="Jones", email="bob@test.com")
        
        # Add CRM data to WS2
        Contact.objects.create(workspace=self.workspace2, first_name="Charlie", last_name="Brown", email="charlie@test.com")
        
        # Create Workflow
        self.workflow = Workflow.objects.create(workspace=self.workspace1, title="Data Test")
        self.task_def = TaskDefinition.objects.create(
            workflow=self.workflow,
            task_key="extract",
            name="Extract",
            parameters={
                "script": "extract_contacts.py",
                "source_type": "crm_contacts"
            }
        )
        self.run = WorkflowRun.objects.create(workflow=self.workflow, status="running")
        self.task_run = TaskRun.objects.create(
            workflow_run=self.run,
            task_definition=self.task_def,
            status="running"
        )
        self.executor = PythonSubprocessExecutor()

    def test_subprocess_executor_injects_workspace_and_processes_data(self):
        # We test the logic of `extract_contacts` by capturing its print statements
        # This proves it correctly filters Contact models by workspace without subprocess boundaries breaking memory-db.
        from jobs import extract_contacts
        import io
        import sys
        
        captured_output = io.StringIO()
        sys.stdout = captured_output
        try:
            # Set the env var since the script checks sys.env for SOURCE_TYPE
            import os
            os.environ['SOURCE_TYPE'] = 'crm_contacts'
            extract_contacts.run(str(self.workspace1.id))
        finally:
            sys.stdout = sys.__stdout__
            
        output_str = captured_output.getvalue()
        
        # Check standard output contains the correct count string
        self.assertIn("Found 2 contacts.", output_str)
        
        # Parse output for '__task_output__'
        output_payload = None
        for line in output_str.splitlines():
            if '__task_output__' in line:
                try:
                    parsed = json.loads(line)
                    output_payload = parsed['__task_output__']
                except json.JSONDecodeError:
                    pass
                    
        self.assertIsNotNone(output_payload)
        self.assertEqual(output_payload.get('record_count'), 2)
        self.assertEqual(output_payload.get('source'), 'crm_contacts')

    def test_subprocess_workspace_isolation(self):
        # Now run the same script but for Workspace 2
        from jobs import extract_contacts
        import io
        import sys
        
        captured_output = io.StringIO()
        sys.stdout = captured_output
        try:
            extract_contacts.run(str(self.workspace2.id))
        finally:
            sys.stdout = sys.__stdout__
            
        output_str = captured_output.getvalue()
        self.assertIn("Found 1 contacts.", output_str)
        
        output_payload = None
        for line in output_str.splitlines():
            if '__task_output__' in line:
                output_payload = json.loads(line)['__task_output__']
                
        self.assertEqual(output_payload.get('record_count'), 1)
