import json
from django.test import TestCase
from django.contrib.auth.models import User
from orchestrator.models import Workspace, Workflow, TaskDefinition, WorkflowRun, TaskRun, TaskOutput
from orchestrator.serializers import WorkflowRunSerializer

class WorkflowSourceAndOutputTests(TestCase):
    def setUp(self):
        self.workspace = Workspace.objects.create(name="Test Workspace")
        self.user = User.objects.create_user(username="testuser", password="password")
        
        self.workflow = Workflow.objects.create(
            workspace=self.workspace,
            title="Test Workflow",
            source_type="crm_contacts",
            source_description="Contacts from current workspace"
        )
        
        self.task_def = TaskDefinition.objects.create(
            workflow=self.workflow,
            task_key="extract_contacts",
            name="Extract Contacts"
        )
        
        self.run = WorkflowRun.objects.create(
            workflow=self.workflow,
            status="success",
            trigger_type="manual"
        )
        
        self.task_run = TaskRun.objects.create(
            workflow_run=self.run,
            task_definition=self.task_def,
            status="success"
        )

    def test_workflow_has_source_metadata(self):
        self.assertEqual(self.workflow.source_type, "crm_contacts")
        self.assertEqual(self.workflow.source_description, "Contacts from current workspace")

    def test_run_serializer_extracts_input_counts(self):
        # Create an extraction JSON output
        out_data = {
            "action": "Extract",
            "records_extracted": 124,
            "source": "crm_contacts"
        }
        TaskOutput.objects.create(
            task_run=self.task_run,
            kind="json",
            content=json.dumps(out_data)
        )
        
        # Add another module that wouldn't contribute to 'extracted' count
        out_random = {
            "action": "Ignored",
            "other_count": 50
        }
        TaskOutput.objects.create(
            task_run=self.task_run,
            kind="json",
            content=json.dumps(out_random)
        )
        
        serializer = WorkflowRunSerializer(self.run)
        self.assertEqual(serializer.data['total_input_records'], 124)
        
    def test_run_serializer_extracts_output_counts(self):
        # Create a load JSON output
        out_data = {
            "action": "Load",
            "records_loaded": 117,
            "target": "processed_contact_summary"
        }
        TaskOutput.objects.create(
            task_run=self.task_run,
            kind="json",
            content=json.dumps(out_data)
        )
        
        serializer = WorkflowRunSerializer(self.run)
        self.assertEqual(serializer.data['total_output_records'], 117)
        
    def test_run_serializer_exposes_source_from_workflow(self):
        serializer = WorkflowRunSerializer(self.run)
        self.assertEqual(serializer.data['source_type'], "crm_contacts")
        self.assertEqual(serializer.data['source_description'], "Contacts from current workspace")

    def test_zero_output_is_safe(self):
        # Even with no json outputs, computation should be 0, not fail
        serializer = WorkflowRunSerializer(self.run)
        self.assertEqual(serializer.data['total_input_records'], 0)
        self.assertEqual(serializer.data['total_output_records'], 0)

    def test_bad_json_is_safe(self):
        # Invalid JSON should be trapped and return 0 gracefully
        TaskOutput.objects.create(
            task_run=self.task_run,
            kind="json",
            content="THIS IS NOT JSON AND SHOULD BREAK PARSERS BUT IT WONT DUE TO CATCH { [ }"
        )
        serializer = WorkflowRunSerializer(self.run)
        self.assertEqual(serializer.data['total_input_records'], 0)
