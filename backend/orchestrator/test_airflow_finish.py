from django.test import TestCase
from rest_framework.test import APIClient
from django.contrib.auth import get_user_model
from orchestrator.models import Workspace, WorkspaceMembership, Workflow, WorkflowRun

User = get_user_model()

class AirflowDemoFinishTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='password123',
            first_name='Test',
            last_name='User'
        )
        self.workspace = Workspace.objects.create(name="Test Workspace")
        WorkspaceMembership.objects.create(
            workspace=self.workspace,
            user=self.user,
            role='admin'
        )
        self.client.force_authenticate(user=self.user)
        self.client.credentials(HTTP_X_WORKSPACE_ID=str(self.workspace.id))
        
        self.workflow = Workflow.objects.create(
            workspace=self.workspace,
            title="Test Workflow",
            description="Testing scheduling updates",
        )

    def test_workflow_scheduler_update(self):
        url = f'/api/workflows/{self.workflow.id}/'
        response = self.client.patch(url, {
            'schedule_type': 'cron',
            'cron_expression': '0 12 * * *',
            'is_paused': True
        }, format='json')
        
        self.assertEqual(response.status_code, 200, response.data)
        self.workflow.refresh_from_db()
        self.assertEqual(self.workflow.schedule_type, 'cron')
        self.assertEqual(self.workflow.cron_expression, '0 12 * * *')
        self.assertTrue(self.workflow.is_paused)

    def test_workflow_run_trigger_type_manual(self):
        url = f'/api/workflow-runs/'
        response = self.client.post(url, {'workflow': self.workflow.id}, format='json')
        
        self.assertEqual(response.status_code, 201, response.data)
        run_id = response.data['id']
        run = WorkflowRun.objects.get(id=run_id)
        
        self.assertEqual(run.trigger_type, 'manual')
