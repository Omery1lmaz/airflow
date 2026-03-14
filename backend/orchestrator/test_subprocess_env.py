import os
import sys
import json
from unittest.mock import patch, MagicMock
from django.test import TestCase
from django.contrib.auth.models import User
from orchestrator.models import Workspace, Workflow, TaskDefinition, WorkflowRun, TaskRun, WorkspaceMembership
from orchestrator.services.executors import PythonSubprocessExecutor

class SubprocessEnvironmentTests(TestCase):
    def setUp(self):
        # Setup basic data required to build a task run
        self.user = User.objects.create_user(username='envtester', password='pw')
        self.workspace = Workspace.objects.create(name='test_workspace')
        WorkspaceMembership.objects.create(user=self.user, workspace=self.workspace, role='admin')
        
        self.workflow = Workflow.objects.create(workspace=self.workspace, title='test_workflow')
        self.task_def = TaskDefinition.objects.create(
            workflow=self.workflow,
            task_key='env_test',
            name='Env Test Task',
            parameters={'script': 'notify_completion.py'}
        )
        self.workflow_run = WorkflowRun.objects.create(workflow=self.workflow, status='running')
        self.task_run = TaskRun.objects.create(
            workflow_run=self.workflow_run,
            task_definition=self.task_def,
            status='queued'
        )
        self.executor = PythonSubprocessExecutor()

    @patch('orchestrator.services.executors.subprocess.run')
    def test_env_injection_workspace_id(self, mock_run):
        """Test that WORKSPACE_ID is correctly injected into the subprocess env."""
        # Setup mock return value
        mock_run.returncode = 0
        mock_proc = MagicMock()
        mock_proc.returncode = 0
        mock_proc.stdout = b'Success'
        mock_proc.stderr = b''
        mock_run.return_value = mock_proc

        # Execute
        result = self.executor.execute(self.task_run)

        # Verify
        self.assertEqual(result.exit_code, 0)
        self.assertTrue(mock_run.called)
        
        # Check that env was passed to subprocess
        kwargs = mock_run.call_args.kwargs
        self.assertIn('env', kwargs)
        env = kwargs['env']
        
        # Validate critical injections
        self.assertIn('WORKSPACE_ID', env)
        self.assertEqual(env['WORKSPACE_ID'], str(self.workspace.id))
        self.assertEqual(env['TASK_RUN_ID'], str(self.task_run.id))
        self.assertEqual(env['WORKFLOW_RUN_ID'], str(self.workflow_run.id))

    def test_defensive_missing_workspace(self):
        """Test that execution halts defensively if workflow has no workspace_id."""
        # Create a mock task_run whose workflow has a null workspace_id
        mock_task_run = MagicMock()
        mock_task_run.workflow_run.workflow.workspace_id = None
        mock_task_run.task_definition.parameters = {'script': 'notify_completion.py'}
        
        result = self.executor.execute(mock_task_run)
        
        # Assert execution was aborted gracefully without calling subprocess
        self.assertEqual(result.exit_code, -1)
        self.assertEqual(result.failure_reason, "missing_workspace: workflow has no attached workspace_id")
        self.assertIn("Workflow is not bound to a workspace", result.stderr)

    @patch('orchestrator.services.executors.subprocess.run')
    def test_source_config_injection(self, mock_run):
        """Test that SOURCE_TYPE and SOURCE_CONFIG are injected if part of parameters."""
        mock_run.returncode = 0
        mock_proc = MagicMock()
        mock_proc.returncode = 0
        mock_proc.stdout = b'Success'
        mock_proc.stderr = b''
        mock_run.return_value = mock_proc

        # Update task parameters
        self.task_def.parameters = {
            'script': 'extract_contacts.py',
            'source_type': 'test_source',
            'source_config': {'key': 'val'}
        }
        self.task_def.save()

        # Reload
        self.task_run.refresh_from_db()
        
        result = self.executor.execute(self.task_run)
        
        # Verify
        self.assertEqual(result.exit_code, 0)
        kwargs = mock_run.call_args.kwargs
        env = kwargs['env']
        
        self.assertEqual(env['SOURCE_TYPE'], 'test_source')
        self.assertEqual(json.loads(env['SOURCE_CONFIG']), {'key': 'val'})
