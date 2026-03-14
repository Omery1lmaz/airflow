"""Integration Tests"""

from unittest.mock import patch
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from .models import Workspace, Workflow, TaskDefinition, WorkflowRun, TaskRun, RunEvent, WorkspaceMembership


def _setup():
    user = User.objects.create_user(username='op', password='pass')
    ws = Workspace.objects.create(name='ws')
    WorkspaceMembership.objects.create(user=user, workspace=ws, role='operator')
    token = Token.objects.create(user=user)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
    return user, ws, client


def _build_dag(ws):
    """Build the test DAG: A→B→C, A→D, B+D→E"""
    wf = Workflow.objects.create(title='dag_wf', workspace=ws)

    td_a = TaskDefinition.objects.create(
        workflow=wf, task_key='A', name='Task A',
        dependencies=[], max_retries=0, retry_delay_seconds=0)
    td_b = TaskDefinition.objects.create(
        workflow=wf, task_key='B', name='Task B',
        dependencies=['A'], max_retries=0, retry_delay_seconds=0)
    td_c = TaskDefinition.objects.create(
        workflow=wf, task_key='C', name='Task C',
        dependencies=['B'], max_retries=0, retry_delay_seconds=0)
    td_d = TaskDefinition.objects.create(
        workflow=wf, task_key='D', name='Task D',
        dependencies=['A'], max_retries=0, retry_delay_seconds=0)
    td_e = TaskDefinition.objects.create(
        workflow=wf, task_key='E', name='Task E (join)',
        dependencies=['B', 'D'], max_retries=0, retry_delay_seconds=0)

    return wf, td_a, td_b, td_c, td_d, td_e


def _create_failed_run(wf, td_a, td_b, td_c, td_d, td_e):
    """Simulate A failed → B,C,D,E skipped, workflow failed."""
    run = WorkflowRun.objects.create(workflow=wf, status='failed')

    tr_a = TaskRun.objects.create(
        workflow_run=run, task_definition=td_a,
        status='failed', attempt=1, error_reason='crash')
    tr_b = TaskRun.objects.create(
        workflow_run=run, task_definition=td_b,
        status='skipped', attempt=0,
        log_text='Skipped due to upstream failure.')
    tr_c = TaskRun.objects.create(
        workflow_run=run, task_definition=td_c,
        status='skipped', attempt=0,
        log_text='Skipped due to upstream failure.')
    tr_d = TaskRun.objects.create(
        workflow_run=run, task_definition=td_d,
        status='skipped', attempt=0,
        log_text='Skipped due to upstream failure.')
    tr_e = TaskRun.objects.create(
        workflow_run=run, task_definition=td_e,
        status='skipped', attempt=0,
        log_text='Skipped due to upstream failure.')

    return run, tr_a, tr_b, tr_c, tr_d, tr_e


@override_settings(CELERY_TASK_ALWAYS_EAGER=True, CELERY_TASK_EAGER_PROPAGATES=True, RESTART_RATE_LIMIT_PER_MINUTE=100)
class CascadeRestartTests(TestCase):
    """Prove cascade restart resets skipped downstream tasks to pending."""

    def setUp(self):
        self.user, self.ws, self.client = _setup()
        self.wf, self.td_a, self.td_b, self.td_c, self.td_d, self.td_e = _build_dag(self.ws)

    def test_cascade_resets_all_skipped_downstream(self):
        """Restart A with cascade=true → B,C,D,E become pending."""
        run, tr_a, tr_b, tr_c, tr_d, tr_e = _create_failed_run(
            self.wf, self.td_a, self.td_b, self.td_c, self.td_d, self.td_e)

        with patch('orchestrator.views.execute_task_run_task'):
            resp = self.client.post(
                f'/api/task-runs/{tr_a.id}/restart/',
                format='json',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data['cascade'])
        self.assertEqual(data['downstream_reset'], 4)

        # Verify all downstream tasks are now pending
        for tr in [tr_b, tr_c, tr_d, tr_e]:
            tr.refresh_from_db()
            self.assertEqual(tr.status, 'pending',
                             f"Task {tr.task_definition.task_key} should be pending, got {tr.status}")
            self.assertIn('cascade restart', tr.log_text)

        # Root task should be queued
        tr_a.refresh_from_db()
        self.assertEqual(tr_a.status, 'queued')

        # Workflow should be running
        run.refresh_from_db()
        self.assertEqual(run.status, 'running')

        # Verify downstream_reset event emitted
        reset_events = RunEvent.objects.filter(
            workflow_run=run, event_type='downstream_reset')
        self.assertEqual(reset_events.count(), 1)
        self.assertIn('4 downstream', reset_events.first().message)

    def test_no_cascade_leaves_downstream_skipped(self):
        """Restart A with cascade=false → B,C,D,E stay skipped."""
        run, tr_a, tr_b, tr_c, tr_d, tr_e = _create_failed_run(
            self.wf, self.td_a, self.td_b, self.td_c, self.td_d, self.td_e)

        with patch('orchestrator.views.execute_task_run_task'):
            resp = self.client.post(
                f'/api/task-runs/{tr_a.id}/restart/?cascade=false',
                format='json',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertFalse(data['cascade'])
        self.assertEqual(data['downstream_reset'], 0)

        for tr in [tr_b, tr_c, tr_d, tr_e]:
            tr.refresh_from_db()
            self.assertEqual(tr.status, 'skipped',
                             f"Task {tr.task_definition.task_key} should stay skipped, got {tr.status}")

    def test_cascade_only_resets_skipped_not_success(self):
        """If a downstream task already succeeded, cascade must NOT touch it."""
        run, tr_a, tr_b, tr_c, tr_d, tr_e = _create_failed_run(
            self.wf, self.td_a, self.td_b, self.td_c, self.td_d, self.td_e)

        # Simulate: B somehow succeeded before (edge case)
        tr_b.status = 'success'
        tr_b.save(update_fields=['status'])

        with patch('orchestrator.views.execute_task_run_task'):
            resp = self.client.post(
                f'/api/task-runs/{tr_a.id}/restart/',
                format='json',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()['downstream_reset'], 3)  # C, D, E reset; B untouched

        tr_b.refresh_from_db()
        self.assertEqual(tr_b.status, 'success', "Successful task must not be touched")

    def test_join_node_reset_to_pending_not_queued(self):
        """
        Join node E depends on both B and D.
        On cascade restart, E should become 'pending', NOT 'queued'.
        It should only run when both B and D have succeeded — that's the
        DAG evaluator's job, not the restart endpoint's.
        """
        run, tr_a, tr_b, tr_c, tr_d, tr_e = _create_failed_run(
            self.wf, self.td_a, self.td_b, self.td_c, self.td_d, self.td_e)

        with patch('orchestrator.views.execute_task_run_task'):
            resp = self.client.post(
                f'/api/task-runs/{tr_a.id}/restart/',
                format='json',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        self.assertEqual(resp.status_code, 200)

        tr_e.refresh_from_db()
        self.assertEqual(tr_e.status, 'pending',
                         "Join node must be pending (not queued) — DAG eval decides when to dispatch")

    def test_partial_dag_restart_mid_chain(self):
        """
        Scenario: A succeeded, B failed, C/E skipped, D succeeded.
        Restart B → only C and E should be cascade-reset (they are downstream of B).
        D stays at success (it's downstream of A, not B).
        """
        run = WorkflowRun.objects.create(workflow=self.wf, status='failed')

        tr_a = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_a,
            status='success', attempt=1)
        tr_b = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_b,
            status='failed', attempt=1, error_reason='timeout')
        tr_c = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_c,
            status='skipped', attempt=0)
        tr_d = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_d,
            status='success', attempt=1)
        tr_e = TaskRun.objects.create(
            workflow_run=run, task_definition=self.td_e,
            status='skipped', attempt=0)

        with patch('orchestrator.views.execute_task_run_task'):
            resp = self.client.post(
                f'/api/task-runs/{tr_b.id}/restart/',
                format='json',
                HTTP_X_WORKSPACE_ID=str(self.ws.id))

        self.assertEqual(resp.status_code, 200)
        # C and E are downstream of B and were skipped → reset to pending
        self.assertEqual(resp.json()['downstream_reset'], 2)

        tr_c.refresh_from_db()
        self.assertEqual(tr_c.status, 'pending')

        tr_e.refresh_from_db()
        self.assertEqual(tr_e.status, 'pending')

        # A and D should be untouched
        tr_a.refresh_from_db()
        self.assertEqual(tr_a.status, 'success')
        tr_d.refresh_from_db()
        self.assertEqual(tr_d.status, 'success')
