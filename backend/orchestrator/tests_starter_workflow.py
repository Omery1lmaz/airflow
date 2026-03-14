"""
Tests for starter workflow creation, workspace binding, and idempotency.
"""
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from orchestrator.models import (
    Workspace, WorkspaceMembership, Workflow, TaskDefinition,
)

EXPECTED_TASK_KEYS = ['extract', 'transform_normalize', 'transform_score', 'load', 'notify']
EXPECTED_SCRIPTS = [
    'extract_contacts.py',
    'transform_normalize_contacts.py',
    'transform_score_contacts.py',
    'load_processed_contacts.py',
    'notify_completion.py',
]
EXPECTED_DEPS = {
    'extract': [],
    'transform_normalize': ['extract'],
    'transform_score': ['extract'],
    'load': ['transform_normalize', 'transform_score'],
    'notify': ['load'],
}


class StarterWorkflowCreationTests(TestCase):
    """Tests that load_starter creates the correct workflow in the correct workspace."""

    def setUp(self):
        self.admin = User.objects.create_user(username='admin_user', password='pass')
        self.viewer = User.objects.create_user(username='viewer_user', password='pass')

        self.ws1 = Workspace.objects.create(name='Workspace A')
        self.ws2 = Workspace.objects.create(name='Workspace B')

        WorkspaceMembership.objects.create(user=self.admin, workspace=self.ws1, role='admin')
        WorkspaceMembership.objects.create(user=self.viewer, workspace=self.ws1, role='viewer')
        WorkspaceMembership.objects.create(user=self.admin, workspace=self.ws2, role='admin')

        self.client = APIClient()

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def _load_starter(self, workspace_id):
        return self.client.post(
            '/api/workflows/load_starter/',
            HTTP_X_WORKSPACE_ID=str(workspace_id),
        )

    # --- Core creation tests ---

    def test_creates_workflow_in_correct_workspace(self):
        self._auth(self.admin)
        resp = self._load_starter(self.ws1.id)
        self.assertIn(resp.status_code, [200, 201])

        wf = Workflow.objects.get(workspace=self.ws1, title='Data Extraction Pipeline')
        self.assertEqual(wf.workspace_id, self.ws1.id)

    def test_creates_all_task_definitions(self):
        self._auth(self.admin)
        self._load_starter(self.ws1.id)

        wf = Workflow.objects.get(workspace=self.ws1, title='Data Extraction Pipeline')
        tds = list(wf.task_definitions.values_list('task_key', flat=True))
        self.assertEqual(sorted(tds), sorted(EXPECTED_TASK_KEYS))

    def test_task_scripts_are_correct(self):
        self._auth(self.admin)
        self._load_starter(self.ws1.id)

        wf = Workflow.objects.get(workspace=self.ws1)
        for td in wf.task_definitions.all():
            script = td.parameters.get('script')
            self.assertIn(script, EXPECTED_SCRIPTS,
                          f"Task {td.task_key} has unexpected script: {script}")

    def test_task_dependencies_are_correct(self):
        self._auth(self.admin)
        self._load_starter(self.ws1.id)

        wf = Workflow.objects.get(workspace=self.ws1)
        for td in wf.task_definitions.all():
            expected = EXPECTED_DEPS.get(td.task_key, [])
            self.assertEqual(sorted(td.dependencies), sorted(expected),
                             f"Wrong deps for {td.task_key}")

    def test_all_tasks_belong_to_same_workflow(self):
        self._auth(self.admin)
        self._load_starter(self.ws1.id)

        wf = Workflow.objects.get(workspace=self.ws1)
        for td in TaskDefinition.objects.filter(workflow=wf):
            self.assertEqual(td.workflow_id, wf.id)
            self.assertEqual(td.workflow.workspace_id, self.ws1.id)

    # --- Idempotency ---

    def test_idempotent_second_call(self):
        self._auth(self.admin)
        r1 = self._load_starter(self.ws1.id)
        r2 = self._load_starter(self.ws1.id)

        self.assertIn(r1.status_code, [200, 201])
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(Workflow.objects.filter(workspace=self.ws1, title='Data Extraction Pipeline').count(), 1)

    # --- Workspace isolation ---

    def test_two_workspaces_get_separate_workflows(self):
        self._auth(self.admin)
        self._load_starter(self.ws1.id)
        self._load_starter(self.ws2.id)

        self.assertEqual(Workflow.objects.filter(title='Data Extraction Pipeline').count(), 2)
        wf1 = Workflow.objects.get(workspace=self.ws1)
        wf2 = Workflow.objects.get(workspace=self.ws2)
        self.assertNotEqual(wf1.id, wf2.id)
        self.assertEqual(wf1.task_definitions.count(), 5)
        self.assertEqual(wf2.task_definitions.count(), 5)

    # --- Authorization ---

    def test_viewer_cannot_create_starter(self):
        self._auth(self.viewer)
        resp = self._load_starter(self.ws1.id)
        self.assertEqual(resp.status_code, 403)

    def test_non_member_cannot_create_starter(self):
        """Admin of ws1 should not be able to create in a workspace they are not a member of."""
        other_ws = Workspace.objects.create(name='Isolated')
        self._auth(self.admin)
        resp = self._load_starter(other_ws.id)
        self.assertEqual(resp.status_code, 403)
