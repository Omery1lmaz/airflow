from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from .models import Workspace, WorkspaceMembership, Workflow, TaskDefinition

class TaskBuilderTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='builder', password='password')
        self.workspace = Workspace.objects.create(name='Builder WS')
        WorkspaceMembership.objects.create(user=self.user, workspace=self.workspace, role='admin')
        
        self.token = Token.objects.create(user=self.user)
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
        self.headers = {'HTTP_X_WORKSPACE_ID': str(self.workspace.id)}

    def test_create_workflow_valid_task_config(self):
        """Test creating a workflow with valid task configurations."""
        payload = {
            "title": "Valid Run",
            "schedule_type": "manual",
            "task_definitions": [
                {
                    "task_key": "step1",
                    "name": "Extract",
                    "parameters": {
                        "script": "extract_contacts.py",
                        "source_scope": "all",
                        "filter": "HOT",
                        "timeout_seconds": 600
                    }
                },
                {
                    "task_key": "step2",
                    "name": "Notify",
                    "dependencies": ["step1"],
                    "parameters": {
                        "script": "notify_completion.py",
                        "message_template": "Done!",
                        "enabled": False
                    }
                }
            ]
        }
        resp = self.client.post('/api/workflows/', payload, format='json', **self.headers)
        self.assertEqual(resp.status_code, 201)
        wf = Workflow.objects.get(id=resp.data['id'])
        self.assertEqual(wf.task_definitions.count(), 2)

    def test_create_workflow_invalid_script(self):
        """Test creating a task with an unauthorized script."""
        payload = {
            "title": "Hacked Run",
            "task_definitions": [
                {
                    "task_key": "hack1",
                    "name": "Hack",
                    "parameters": {
                        "script": "rm_rf.py"
                    }
                }
            ]
        }
        resp = self.client.post('/api/workflows/', payload, format='json', **self.headers)
        self.assertEqual(resp.status_code, 400)
        self.assertIn("Invalid or unauthorized script", str(resp.data))

    def test_create_workflow_invalid_config_key(self):
        """Test providing an illegal configuration parameter to a valid script."""
        payload = {
            "title": "Bad Config Run",
            "task_definitions": [
                {
                    "task_key": "extract1",
                    "name": "Extract",
                    "parameters": {
                        "script": "extract_contacts.py",
                        "malicious_injection": "drop table contacts;"
                    }
                }
            ]
        }
        resp = self.client.post('/api/workflows/', payload, format='json', **self.headers)
        self.assertEqual(resp.status_code, 400)
        self.assertIn("Invalid configuration key", str(resp.data))

    def test_update_workflow_tasks(self):
        """Test safely replacing a workflow's tasks via update."""
        # Create initial workflow
        wf = Workflow.objects.create(title="Updatable", workspace=self.workspace)
        TaskDefinition.objects.create(workflow=wf, task_key="A", name="A", parameters={"script": "extract_contacts.py"})
        
        # Update via API
        update_payload = {
            "task_definitions": [
                {
                    "task_key": "B",
                    "name": "New Task B",
                    "parameters": {
                        "script": "notify_completion.py",
                        "message_template": "Hello"
                    }
                }
            ]
        }
        
        resp = self.client.patch(f'/api/workflows/{wf.id}/', update_payload, format='json', **self.headers)
        self.assertEqual(resp.status_code, 200)
        
        # Verify old tasks gone, new tasks present
        self.assertEqual(wf.task_definitions.count(), 1)
        self.assertEqual(wf.task_definitions.first().task_key, "B")
