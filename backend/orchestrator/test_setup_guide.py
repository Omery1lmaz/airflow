from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from orchestrator.models import Workspace, WorkspaceMembership, Workflow, WorkflowRun, TaskRun, TaskDefinition
from crm.models import Contact
from django.urls import reverse
import uuid

User = get_user_model()

class SetupGuideProgressTests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(username='test_setup', password='pw')
        self.other_user = User.objects.create_user(username='other', password='pw')
        
        self.workspace = Workspace.objects.create(name='Test WS')
        self.membership = WorkspaceMembership.objects.create(
            user=self.user,
            workspace=self.workspace,
            role='admin'
        )
        self.client.force_authenticate(user=self.user)
        self.url = f'/api/workspaces/{self.workspace.id}/progress/'

    def test_progress_empty_workspace(self):
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['completed_steps'], [])

    def test_progress_with_team_member(self):
        WorkspaceMembership.objects.create(
            user=self.other_user,
            workspace=self.workspace,
            role='viewer'
        )
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['completed_steps'], [0])

    def test_progress_with_crm_contact(self):
        Contact.objects.create(workspace=self.workspace, first_name='John', last_name='Doe')
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['completed_steps'], [1])

    def test_progress_with_scored_contact(self):
        Contact.objects.create(workspace=self.workspace, first_name='John', last_name='Doe', email_count_30d=15)
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        # Score inherently exists if contact exists, so both 1 and 2 check off
        self.assertIn(1, res.data['completed_steps'])
        self.assertIn(2, res.data['completed_steps'])

    def test_progress_with_workflow(self):
        Workflow.objects.create(workspace=self.workspace, title='Starter')
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['completed_steps'], [3])

    def test_progress_with_workflow_run(self):
        wf = Workflow.objects.create(workspace=self.workspace, title='Starter')
        WorkflowRun.objects.create(workflow=wf, status='completed')
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        # Run requires workflow, so both 3 and 4 check off
        self.assertIn(3, res.data['completed_steps'])
        self.assertIn(4, res.data['completed_steps'])

    def test_progress_all_completed(self):
        WorkspaceMembership.objects.create(user=self.other_user, workspace=self.workspace, role='viewer')
        Contact.objects.create(workspace=self.workspace, first_name='John', email_count_30d=5)
        wf = Workflow.objects.create(workspace=self.workspace, title='Starter')
        WorkflowRun.objects.create(workflow=wf, status='completed')
        
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data['completed_steps']), 5)
        self.assertEqual(sorted(res.data['completed_steps']), [0, 1, 2, 3, 4])
