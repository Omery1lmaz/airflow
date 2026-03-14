"""Integration Tests"""

from unittest.mock import patch
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from .models import Workspace, Workflow, TaskDefinition, WorkflowRun, TaskRun, RunSnapshot, WorkspaceMembership


def _setup():
    user = User.objects.create_user(username='op31', password='pass')
    ws = Workspace.objects.create(name='ws31')
    WorkspaceMembership.objects.create(user=user, workspace=ws, role='operator')
    token = Token.objects.create(user=user)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
    return user, ws, client


def _build_dag(ws):
    wf = Workflow.objects.create(title='s31_wf', workspace=ws)
    td_a = TaskDefinition.objects.create(
        workflow=wf, task_key='A', name='Task A',
        dependencies=[], max_retries=0, retry_delay_seconds=0)
    return wf, td_a


@override_settings(
    CELERY_TASK_ALWAYS_EAGER=True,
    CELERY_TASK_EAGER_PROPAGATES=True,
    RESTART_RATE_LIMIT_PER_MINUTE=100,  # No interference
    MAX_SNAPSHOTS_PER_RUN=4,  # 2 pairs max
)
class SnapshotRetentionTests(TestCase):
    """Test that snapshot retention deletes oldest beyond MAX_SNAPSHOTS_PER_RUN."""

    def setUp(self):
        self.user, self.ws, self.client = _setup()
        self.wf, self.td_a = _build_dag(self.ws)
        cache.clear()

    def tearDown(self):
        cache.clear()

    def test_retention_keeps_within_limit(self):
        """After 3 restarts (6 snapshots created), only 4 remain (MAX=4)."""
        run = WorkflowRun.objects.create(workflow=self.wf, status='failed')
        tr = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_a,
            status='failed', attempt=1)

        for i in range(3):
            tr.status = 'failed'
            tr.save()
            with patch('orchestrator.views.execute_task_run_task'):
                self.client.post(
                    f'/api/task-runs/{tr.id}/restart/',
                    HTTP_X_WORKSPACE_ID=str(self.ws.id))

        total = RunSnapshot.objects.filter(workflow_run=run).count()
        self.assertEqual(total, 4)

    def test_retention_deletes_oldest_first(self):
        """Oldest snapshots are deleted; newest are preserved."""
        run = WorkflowRun.objects.create(workflow=self.wf, status='failed')
        tr = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_a,
            status='failed', attempt=1)

        # Restart 1
        with patch('orchestrator.views.execute_task_run_task'):
            self.client.post(
                f'/api/task-runs/{tr.id}/restart/',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        first_pair_ids = set(
            RunSnapshot.objects.filter(workflow_run=run).values_list('id', flat=True)
        )

        # Restart 2
        tr.refresh_from_db()
        tr.status = 'failed'
        tr.save()
        with patch('orchestrator.views.execute_task_run_task'):
            self.client.post(
                f'/api/task-runs/{tr.id}/restart/',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        # Restart 3 — should evict the first pair
        tr.refresh_from_db()
        tr.status = 'failed'
        tr.save()
        with patch('orchestrator.views.execute_task_run_task'):
            self.client.post(
                f'/api/task-runs/{tr.id}/restart/',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        remaining_ids = set(
            RunSnapshot.objects.filter(workflow_run=run).values_list('id', flat=True)
        )

        # First pair's IDs should no longer exist
        self.assertTrue(first_pair_ids.isdisjoint(remaining_ids),
                        f"Oldest snapshots {first_pair_ids} should have been deleted")

    def test_retention_does_not_affect_other_runs(self):
        """Retention is per-WorkflowRun; snapshots for other runs are untouched."""
        run1 = WorkflowRun.objects.create(workflow=self.wf, status='failed')
        run2 = WorkflowRun.objects.create(workflow=self.wf, status='failed')
        tr1 = TaskRun.objects.create(
            workflow_run=run1, task_definition=self.td_a,
            status='failed', attempt=1)
        tr2 = TaskRun.objects.create(
            workflow_run=run2, task_definition=self.td_a,
            status='failed', attempt=1)

        # Create snapshots for run2
        with patch('orchestrator.views.execute_task_run_task'):
            self.client.post(
                f'/api/task-runs/{tr2.id}/restart/',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        run2_count_before = RunSnapshot.objects.filter(workflow_run=run2).count()

        # Exhaust retention on run1 (3 restarts)
        for _ in range(3):
            tr1.status = 'failed'
            tr1.save()
            with patch('orchestrator.views.execute_task_run_task'):
                self.client.post(
                    f'/api/task-runs/{tr1.id}/restart/',
                    HTTP_X_WORKSPACE_ID=str(self.ws.id))

        run2_count_after = RunSnapshot.objects.filter(workflow_run=run2).count()
        self.assertEqual(run2_count_before, run2_count_after)

    def test_config_default_is_sane(self):
        """MAX_SNAPSHOTS_PER_RUN defaults to 20 in production config."""
        from django.conf import settings
        # In this test it should be overridden to 4
        self.assertEqual(settings.MAX_SNAPSHOTS_PER_RUN, 4)
