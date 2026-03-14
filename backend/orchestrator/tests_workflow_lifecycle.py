from rest_framework.test import APITestCase
from rest_framework import status
from django.contrib.auth.models import User
from .models import Workspace, WorkspaceMembership, Workflow, TaskDefinition, WorkflowRun

class WorkflowLifecycleTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='testuser', password='password')
        self.workspace = Workspace.objects.create(name="Test Workspace")
        WorkspaceMembership.objects.create(user=self.user, workspace=self.workspace, role='admin')
        self.client.force_authenticate(user=self.user)
        self.client.credentials(HTTP_X_WORKSPACE_ID=str(self.workspace.id))

        self.workflow = Workflow.objects.create(
            workspace=self.workspace,
            title="Test Workflow",
            status="draft"
        )
        self.url = f"/api/workflows/{self.workflow.id}/"

    def test_default_status_is_draft(self):
        response = self.client.post("/api/workflows/", {
            "title": "New Workflow",
            "description": "desc"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['status'], 'draft')

    def test_publish_workflow_without_tasks_fails(self):
        response = self.client.post(f"{self.url}publish/")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)
        
        self.workflow.refresh_from_db()
        self.assertEqual(self.workflow.status, "draft")

    def test_publish_workflow_with_tasks_succeeds(self):
        TaskDefinition.objects.create(
            workflow=self.workflow,
            task_key="step1",
            name="Step 1",
            parameters={"script": "extract_contacts.py"}
        )
        response = self.client.post(f"{self.url}publish/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.workflow.refresh_from_db()
        self.assertEqual(self.workflow.status, "published")

    def test_archive_and_unarchive_workflow(self):
        response = self.client.post(f"{self.url}archive/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.workflow.refresh_from_db()
        self.assertEqual(self.workflow.status, "archived")

        response = self.client.post(f"{self.url}unarchive/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.workflow.refresh_from_db()
        self.assertEqual(self.workflow.status, "draft")

    def test_duplicate_workflow(self):
        TaskDefinition.objects.create(
            workflow=self.workflow,
            task_key="step1",
            name="Step 1",
            parameters={"script": "extract_contacts.py"}
        )
        response = self.client.post(f"{self.url}duplicate/")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        new_id = response.data['id']
        self.assertNotEqual(new_id, self.workflow.id)
        
        new_workflow = Workflow.objects.get(id=new_id)
        self.assertEqual(new_workflow.title, "Copy of Test Workflow")
        self.assertEqual(new_workflow.status, "draft")
        self.assertEqual(new_workflow.task_definitions.count(), 1)

    def test_delete_workflow_with_no_runs_succeeds(self):
        response = self.client.delete(self.url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Workflow.objects.count(), 0)

    def test_delete_workflow_with_runs_fails(self):
        WorkflowRun.objects.create(workflow=self.workflow, status="success")
        
        response = self.client.delete(self.url)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)
        self.assertEqual(Workflow.objects.count(), 1)
