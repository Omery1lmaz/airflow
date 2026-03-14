from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from orchestrator.models import Workspace, WorkspaceMembership, Workflow, TaskDefinition

class WorkflowBuilderTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='builder', password='password')
        self.workspace = Workspace.objects.create(name='test_workspace')
        WorkspaceMembership.objects.create(user=self.user, workspace=self.workspace, role='admin')
        
        self.token = Token.objects.create(user=self.user)
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
        self.headers = {'HTTP_X_WORKSPACE_ID': str(self.workspace.id)}

    def test_create_workflow_with_tasks(self):
        """Test creating a workflow with valid predefined tasks and dependencies."""
        payload = {
            "title": "My Custom Workflow",
            "description": "A workflow built via API",
            "schedule_type": "manual",
            "source_type": "crm_contacts",
            "task_definitions": [
                {
                    "task_key": "extract",
                    "name": "Extract",
                    "description": "Extract data",
                    "dependencies": [],
                    "parameters": {"script": "extract_contacts.py"}
                },
                {
                    "task_key": "transform",
                    "name": "Transform",
                    "description": "Transform data",
                    "dependencies": ["extract"],
                    "parameters": {"script": "transform_normalize_contacts.py"}
                }
            ]
        }
        
        response = self.client.post('/api/workflows/', payload, format='json', **self.headers)
        self.assertEqual(response.status_code, 201)
        
        # Verify db state
        wf = Workflow.objects.get(id=response.data['id'])
        self.assertEqual(wf.title, "My Custom Workflow")
        self.assertEqual(wf.task_definitions.count(), 2)
        
        # Verify dependencies
        transform_task = wf.task_definitions.get(task_key="transform")
        self.assertEqual(transform_task.dependencies, ["extract"])

    def test_create_workflow_with_cycle(self):
        """Test creating a workflow with a cyclic dependency should fail validation."""
        payload = {
            "title": "Cyclic Workflow",
            "task_definitions": [
                {
                    "task_key": "A",
                    "name": "Task A",
                    "dependencies": ["B"]
                },
                {
                    "task_key": "B",
                    "name": "Task B",
                    "dependencies": ["A"]
                }
            ]
        }
        
        response = self.client.post('/api/workflows/', payload, format='json', **self.headers)
        self.assertEqual(response.status_code, 400)
        self.assertIn("task_definitions", response.data)
        
        # Ensure it didn't create a Workflow
        self.assertFalse(Workflow.objects.filter(title="Cyclic Workflow").exists())
