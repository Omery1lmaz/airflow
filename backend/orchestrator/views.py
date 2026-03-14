from rest_framework import viewsets, status, mixins
from rest_framework.decorators import api_view, action
from rest_framework.response import Response
from django.db import transaction
from django.utils import timezone
from .models import Workflow, WorkflowRun, TaskRun, TaskDefinition, RunEvent, WorkspaceMembership, Workspace, WorkflowVersion
from crm.models import Contact
from .serializers import WorkflowSerializer, WorkflowRunSerializer, RunEventSerializer, TaskRunSerializer, WorkspaceSerializer
from .services.runner import trigger_workflow_run
from .services.events import emit_event
from .permissions import IsWorkspaceMember
from .tasks import execute_task_run as execute_task_run_task
from .throttles import check_restart_throttle
from .services.snapshots import capture_run_snapshot
from .metrics import metrics

@api_view(['GET'])
def api_health(request):
    return Response({"status": "ok", "version": "1.0.0"})

@api_view(['GET'])
def api_metrics(request):
    """Admin-only endpoint exposing in-memory metrics as JSON.

    Status codes:
    - 401: unauthenticated
    - 403: authenticated but not admin role
    - 200: admin access granted
    """
    if not request.user or not request.user.is_authenticated:
        return Response({"error": "Authentication required."}, status=status.HTTP_401_UNAUTHORIZED)

    if request.user.is_superuser:
        return Response(metrics.snapshot())

    workspace_id = request.headers.get('X-Workspace-Id')
    if not workspace_id:
        return Response({"error": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

    try:
        membership = WorkspaceMembership.objects.get(user=request.user, workspace_id=workspace_id)
        if membership.role != 'admin':
            return Response({"error": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
    except WorkspaceMembership.DoesNotExist:
        return Response({"error": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

    return Response(metrics.snapshot())

class WorkspaceViewSet(viewsets.ModelViewSet):
    serializer_class = WorkspaceSerializer
    
    def get_queryset(self):
        # A user only sees workspaces they are a member of
        return Workspace.objects.filter(workspacemembership__user=self.request.user).distinct()

    def perform_create(self, serializer):
        workspace = serializer.save()
        WorkspaceMembership.objects.create(
            user=self.request.user,
            workspace=workspace,
            role='admin'
        )

    def update(self, request, *args, **kwargs):
        if request.user.is_superuser:
            return super().update(request, *args, **kwargs)
            
        workspace = self.get_object()
        membership = WorkspaceMembership.objects.filter(
            workspace=workspace,
            user=request.user,
            is_active=True
        ).first()

        if not membership or membership.role != 'admin':
            return Response({'error': 'Only workspace admins can modify the workspace settings.'}, status=status.HTTP_403_FORBIDDEN)
            
        return super().update(request, *args, **kwargs)

    @action(detail=True, methods=['get'])
    def progress(self, request, pk=None):
        """Returns boolean array of completed setup steps [has_members, has_crm, has_scores, has_workflow, has_run]"""
        try:
            workspace = self.get_object()
        except Workspace.DoesNotExist:
            return Response({"error": "Workspace not found"}, status=status.HTTP_404_NOT_FOUND)
            
        # Optional: verify membership again (though get_queryset should handle it)
        if not WorkspaceMembership.objects.filter(workspace=workspace, user=request.user).exists() and not request.user.is_superuser:
            return Response({"error": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

        has_team = WorkspaceMembership.objects.filter(workspace=workspace).count() > 1
        has_crm = Contact.objects.filter(workspace=workspace).exists()
        has_scores = Contact.objects.filter(workspace=workspace, email_count_30d__gt=0).exists()
        has_workflow = Workflow.objects.filter(workspace=workspace).exists()
        has_run = WorkflowRun.objects.filter(workflow__workspace=workspace).exists()
        
        # Determine completed integer indices based on UI steps array
        completed_steps = []
        if has_team: completed_steps.append(0)
        if has_crm: completed_steps.append(1)
        if has_scores: completed_steps.append(2)
        if has_workflow: completed_steps.append(3)
        if has_run: completed_steps.append(4)

        return Response({"completed_steps": completed_steps})

class WorkflowViewSet(viewsets.ModelViewSet):
    serializer_class = WorkflowSerializer
    permission_classes = [IsWorkspaceMember]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return Workflow.objects.filter(
            workspace_id=workspace_id,
            workspace__workspacemembership__user=self.request.user
        )

    def perform_create(self, serializer):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        workspace = Workspace.objects.get(id=workspace_id)
        serializer.save(workspace=workspace)

    def destroy(self, request, *args, **kwargs):
        workflow = self.get_object()
        if workflow.runs.exists():
            return Response(
                {"error": "Cannot delete a workflow that has historical runs. Please archive it instead."},
                status=status.HTTP_400_BAD_REQUEST
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        workflow = self.get_object()
        
        if workflow.status == 'published':
            return Response({"status": "already_published"})
            
        if not workflow.task_definitions.exists():
            return Response(
                {"error": "Cannot publish a workflow with no tasks."},
                status=status.HTTP_400_BAD_REQUEST
            )
            
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            for td in workflow.task_definitions.all():
                td.clean()
        except DjangoValidationError as e:
            return Response(
                {"error": "Cannot publish workflow with invalid configuration.", "details": e.message_dict if hasattr(e, 'message_dict') else e.messages},
                status=status.HTTP_400_BAD_REQUEST
            )
            
        with transaction.atomic():
            workflow.status = 'published'
            workflow.latest_version_number += 1
            workflow.last_published_at = timezone.now()
            workflow.last_published_by = request.user
            workflow.save(update_fields=['status', 'updated_at', 'latest_version_number', 'last_published_at', 'last_published_by'])
            
            # Create immutable snapshot
            task_data = []
            for td in workflow.task_definitions.all():
                task_data.append({
                    "task_key": td.task_key,
                    "name": td.name,
                    "description": td.description,
                    "dependencies": td.dependencies,
                    "parameters": td.parameters,
                    "max_retries": td.max_retries,
                    "retry_delay_seconds": td.retry_delay_seconds
                })
            
            snapshot = {
                "title": workflow.title,
                "description": workflow.description,
                "schedule_type": workflow.schedule_type,
                "cron_expression": workflow.cron_expression,
                "is_paused": workflow.is_paused,
                "source_type": workflow.source_type,
                "source_description": workflow.source_description,
                "source_config": workflow.source_config,
                "tasks": task_data
            }
            
            WorkflowVersion.objects.create(
                workflow=workflow,
                version_number=workflow.latest_version_number,
                snapshot=snapshot,
                published_by=request.user,
                task_count=len(task_data),
                summary_text=f"Published with {len(task_data)} tasks."
            )
            
        return Response({"status": "published", "version": workflow.latest_version_number})

    @action(detail=True, methods=['post'])
    def archive(self, request, pk=None):
        workflow = self.get_object()
        if workflow.status == 'archived':
            return Response({"status": "already_archived"})
            
        workflow.status = 'archived'
        workflow.save(update_fields=['status', 'updated_at'])
        return Response({"status": "archived"})

    @action(detail=True, methods=['post'])
    def unarchive(self, request, pk=None):
        workflow = self.get_object()
        if workflow.status != 'archived':
            return Response({"error": "Workflow is not archived.", "status": workflow.status}, status=status.HTTP_400_BAD_REQUEST)
            
        workflow.status = 'draft'
        workflow.save(update_fields=['status', 'updated_at'])
        return Response({"status": "draft"})

    @action(detail=True, methods=['post'])
    def duplicate(self, request, pk=None):
        workflow = self.get_object()
        
        with transaction.atomic():
            new_workflow = Workflow.objects.create(
                workspace=workflow.workspace,
                title=f"Copy of {workflow.title}",
                description=workflow.description,
                status='draft',
                schedule_type=workflow.schedule_type,
                cron_expression=workflow.cron_expression,
                is_paused=workflow.is_paused,
                source_type=workflow.source_type,
                source_description=workflow.source_description,
                source_config=workflow.source_config
            )
            
            for td in workflow.task_definitions.all():
                TaskDefinition.objects.create(
                    workflow=new_workflow,
                    task_key=td.task_key,
                    name=td.name,
                    description=td.description,
                    dependencies=td.dependencies,
                    parameters=td.parameters,
                    max_retries=td.max_retries,
                    retry_delay_seconds=td.retry_delay_seconds
                )
                
        serializer = self.get_serializer(new_workflow)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def versions(self, request, pk=None):
        workflow = self.get_object()
        versions = workflow.versions.all()
        from orchestrator.serializers import WorkflowVersionSerializer
        serializer = WorkflowVersionSerializer(versions, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        workflow = self.get_object()
        version_number = request.data.get('version_number')
        
        if not version_number:
            return Response({"error": "version_number is required"}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            version = workflow.versions.get(version_number=version_number)
        except WorkflowVersion.DoesNotExist:
            return Response({"error": "Version not found"}, status=status.HTTP_404_NOT_FOUND)
            
        snapshot = version.snapshot
        
        with transaction.atomic():
            # Update workflow fields
            workflow.title = snapshot.get('title', workflow.title)
            workflow.description = snapshot.get('description', workflow.description)
            workflow.schedule_type = snapshot.get('schedule_type', workflow.schedule_type)
            workflow.cron_expression = snapshot.get('cron_expression', workflow.cron_expression)
            workflow.is_paused = snapshot.get('is_paused', workflow.is_paused)
            workflow.source_type = snapshot.get('source_type', workflow.source_type)
            workflow.source_description = snapshot.get('source_description', workflow.source_description)
            workflow.source_config = snapshot.get('source_config', workflow.source_config)
            workflow.status = 'draft'
            workflow.save()
            
            # Recreate task definitions
            workflow.task_definitions.all().delete()
            for t_data in snapshot.get('tasks', []):
                TaskDefinition.objects.create(
                    workflow=workflow,
                    task_key=t_data['task_key'],
                    name=t_data['name'],
                    description=t_data['description'],
                    dependencies=t_data['dependencies'],
                    parameters=t_data['parameters'],
                    max_retries=t_data.get('max_retries', 0),
                    retry_delay_seconds=t_data.get('retry_delay_seconds', 5)
                )
                
        serializer = self.get_serializer(workflow)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='load_starter')
    def load_starter(self, request):
        workspace_id = request.headers.get('X-Workspace-Id')
        membership = WorkspaceMembership.objects.filter(
            user=request.user, workspace_id=workspace_id, is_active=True
        ).first()
        if not membership or membership.role not in ('admin', 'operator'):
            return Response({'error': 'Admin or operator role required.'}, status=status.HTTP_403_FORBIDDEN)

        workspace = Workspace.objects.get(id=workspace_id)
        workflow, created = Workflow.objects.get_or_create(
            workspace=workspace,
            title="Data Extraction Pipeline",
            defaults={"description": "Pipeline that extracts, transforms, and loads CRM contact data."}
        )
        if not created:
            return Response({'message': 'Starter workflow already exists.', 'workflow_id': str(workflow.id)})

        tasks = [
            {"task_key": "extract", "name": "Extract Contacts", "description": "Reads contacts from CRM workspace",
             "dependencies": [], "parameters": {"script": "extract_contacts.py", "source_type": "crm_contacts", "source_config": {"entity": "contacts"}}},
            {"task_key": "transform_normalize", "name": "Normalize Contacts", "description": "Cleans and normalizes email/names",
             "dependencies": ["extract"], "parameters": {"script": "transform_normalize_contacts.py"}, "max_retries": 1, "retry_delay_seconds": 3},
            {"task_key": "transform_score", "name": "Score Contacts", "description": "Computes score-related fields",
             "dependencies": ["extract"], "parameters": {"script": "transform_score_contacts.py"}},
            {"task_key": "load", "name": "Load Processed Contacts", "description": "Writes a summarized result artifact",
             "dependencies": ["transform_normalize", "transform_score"], "parameters": {"script": "load_processed_contacts.py"}},
            {"task_key": "notify", "name": "Send Notification", "description": "Sends completion notification",
             "dependencies": ["load"], "parameters": {"script": "notify_completion.py"}},
        ]
        for t in tasks:
            TaskDefinition.objects.update_or_create(
                workflow=workflow, task_key=t["task_key"],
                defaults={"name": t["name"], "description": t["description"], "dependencies": t["dependencies"],
                           "parameters": t["parameters"], "max_retries": t.get("max_retries", 0),
                           "retry_delay_seconds": t.get("retry_delay_seconds", 5)}
            )
        serializer = self.get_serializer(workflow)
        return Response({'message': 'Starter workflow created.', 'workflow': serializer.data}, status=status.HTTP_201_CREATED)

class WorkflowRunViewSet(mixins.CreateModelMixin,
                         mixins.RetrieveModelMixin,
                         mixins.ListModelMixin,
                         viewsets.GenericViewSet):
    serializer_class = WorkflowRunSerializer
    permission_classes = [IsWorkspaceMember]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return WorkflowRun.objects.prefetch_related('task_runs__task_definition').filter(
            workflow__workspace_id=workspace_id,
            workflow__workspace__workspacemembership__user=self.request.user
        ).order_by('-created_at')

    def create(self, request, *args, **kwargs):
        workflow_id = request.data.get('workflow')
        if not workflow_id:
            return Response({"error": "workflow ID is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            workflow = Workflow.objects.get(id=workflow_id)
        except Workflow.DoesNotExist:
            return Response({"error": "Workflow does not exist"}, status=status.HTTP_404_NOT_FOUND)

        # Trigger execution via service layer, pass request.user for audit trail
        workflow_run = trigger_workflow_run(workflow.id, user=request.user)

        serializer = self.get_serializer(workflow_run)
        metrics.increment('workflow_run_trigger_total')
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def events(self, request, pk=None):
        workflow_run = self.get_object()
        events = workflow_run.events.all().order_by('-created_at')
        serializer = RunEventSerializer(events, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        with transaction.atomic():
            workflow_run = WorkflowRun.objects.select_for_update().get(pk=pk)
            if workflow_run.status not in ['queued', 'running']:
                return Response(
                    {"error": f"Cannot cancel run in state {workflow_run.status}"},
                    status=status.HTTP_400_BAD_REQUEST
                )

            workflow_run.status = 'cancelled'
            workflow_run.finished_at = timezone.now()
            workflow_run.save(update_fields=['status', 'finished_at', 'updated_at'])

            emit_event(
                workflow_run_id=workflow_run.id,
                event_type="run_cancelled",
                message="Workflow run cancelled via API.",
                source="api",
                actor=request.user
            )

            # Cancel all pending/queued tasks
            task_runs = TaskRun.objects.select_for_update().filter(
                workflow_run=workflow_run,
                status__in=['pending', 'queued']
            )
            for tr in task_runs:
                tr.status = 'cancelled'
                tr.finished_at = timezone.now()
                tr.log_text = (tr.log_text or "") + "\nCancelled via API."
                tr.save(update_fields=['status', 'finished_at', 'log_text', 'updated_at'])

                emit_event(
                    workflow_run_id=workflow_run.id,
                    task_run_id=tr.id,
                    event_type="task_cancelled",
                    message="Task run cancelled via API.",
                    source="api",
                    actor=request.user
                )

        metrics.increment('workflow_run_cancel_total')
        return Response({"status": "cancelled"})

    @action(detail=True, methods=['post'], url_path='restart_failed')
    def restart_failed(self, request, pk=None):
        """Restart all failed tasks in a workflow run.

        Guardrails:
        - WorkflowRun must be 'failed' (not running/cancelled)

        Semantics:
        - Queue all 'failed' TaskRuns for re-execution
        - If cascade=true (default): reset transitive downstream 'skipped'
          TaskRuns to 'pending'
        - Emit aggregate events (not per-task spam)
        """
        cascade = request.query_params.get('cascade', 'true').lower() != 'false'

        # Rate limit check
        throttle_response = check_restart_throttle(pk)
        if throttle_response:
            return throttle_response

        with transaction.atomic():
            try:
                workflow_run = self.get_queryset().select_for_update().get(pk=pk)
            except WorkflowRun.DoesNotExist:
                return Response(
                    {"error": "WorkflowRun not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            # Idempotency: if workflow is already running (from a prior restart), allow it
            if workflow_run.status not in ('failed', 'running'):
                return Response(
                    {"error": f"Cannot restart tasks when workflow run is in state '{workflow_run.status}'. Only 'failed' or 'running' workflow runs allow restarts."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Find all failed TaskRuns
            failed_runs = list(
                TaskRun.objects.select_for_update().filter(
                    workflow_run=workflow_run,
                    status='failed'
                ).select_related('task_definition')
            )

            if not failed_runs:
                return Response(
                    {"error": "No failed tasks to restart."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Queue each failed TaskRun (skip if already queued/running for idempotency)

            # --- Pre-restart snapshot ---
            capture_run_snapshot(workflow_run, 'pre_restart', actor=request.user)

            restarted_ids = []
            restarted_keys = []
            skipped_keys = []
            for tr in failed_runs:
                if tr.status in ('queued', 'running'):
                    skipped_keys.append(tr.task_definition.task_key)
                    continue
                tr.status = 'queued'
                tr.finished_at = None
                tr.error_reason = None
                tr.log_text = (tr.log_text or "") + f"\n--- Restarted (batch) by {request.user.username} ---"
                tr.save(update_fields=['status', 'finished_at', 'error_reason', 'log_text', 'updated_at'])
                restarted_ids.append(tr.id)
                restarted_keys.append(tr.task_definition.task_key)

            # Transition workflow back to running (idempotent: skip if already running)
            if workflow_run.status != 'running':
                workflow_run.status = 'running'
                workflow_run.finished_at = None
                workflow_run.save(update_fields=['status', 'finished_at', 'updated_at'])

            # Aggregate restart event (only if we actually restarted something)
            if restarted_keys:
                emit_event(
                    workflow_run_id=workflow_run.id,
                    event_type="tasks_restarted",
                    message=f"{len(restarted_ids)} failed task(s) restarted by {request.user.username}: {', '.join(restarted_keys)}",
                    source="api",
                    actor=request.user
                )

            # Cascade: reset skipped downstream tasks to pending
            reset_count = 0
            if cascade:
                workflow = workflow_run.workflow
                all_task_defs = list(workflow.task_definitions.all())

                # Build reverse dependency graph
                reverse_deps = {}
                for td in all_task_defs:
                    for dep_key in (td.dependencies or []):
                        reverse_deps.setdefault(dep_key, []).append(td.task_key)

                # BFS from ALL restarted keys to find transitive downstream
                downstream_keys = set()
                queue = []
                for key in restarted_keys:
                    queue.extend(reverse_deps.get(key, []))

                while queue:
                    key = queue.pop(0)
                    if key not in downstream_keys and key not in restarted_keys:
                        downstream_keys.add(key)
                        queue.extend(reverse_deps.get(key, []))

                if downstream_keys:
                    downstream_runs = TaskRun.objects.select_for_update().filter(
                        workflow_run=workflow_run,
                        task_definition__task_key__in=downstream_keys,
                        status='skipped'
                    )
                    reset_task_keys = []
                    for dr in downstream_runs:
                        dr.status = 'pending'
                        dr.log_text = (dr.log_text or "") + "\n--- Reset to pending (batch cascade restart) ---"
                        dr.save(update_fields=['status', 'log_text', 'updated_at'])
                        reset_task_keys.append(dr.task_definition.task_key)
                        reset_count += 1

                    if reset_count > 0:
                        emit_event(
                            workflow_run_id=workflow_run.id,
                            event_type="downstream_reset",
                            message=f"{reset_count} downstream task(s) reset to pending: {', '.join(reset_task_keys)}",
                            source="api",
                            actor=request.user
                        )

            # --- Post-restart snapshot ---
            capture_run_snapshot(workflow_run, 'post_restart', actor=request.user)

        # Schedule execution for all restarted tasks after commit
        def dispatch(ids):
            for tid in ids:
                execute_task_run_task.delay(tid)
        transaction.on_commit(lambda: dispatch(restarted_ids))

        metrics.increment('restart_failed_total')
        return Response({
            "status": "restarted",
            "restarted_count": len(restarted_ids),
            "restarted_keys": restarted_keys,
            "skipped_keys": skipped_keys,
            "cascade": cascade,
            "downstream_reset": reset_count
        })


class TaskRunViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = TaskRunSerializer
    permission_classes = [IsWorkspaceMember]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return TaskRun.objects.filter(
            workflow_run__workflow__workspace_id=workspace_id,
            workflow_run__workflow__workspace__workspacemembership__user=self.request.user
        ).select_related('task_definition').prefetch_related('outputs')

    @action(detail=True, methods=['post'])
    def restart(self, request, pk=None):
        """Restart a failed task with optional cascade repair.

        Guardrails:
        - TaskRun must be 'failed'
        - Parent WorkflowRun must be 'failed' (not running/cancelled)

        Cascade (default=true):
        - Finds all transitive downstream TaskRuns (via dependency graph)
        - Resets 'skipped' downstream TaskRuns to 'pending'
        - Does NOT touch success/failed/running/queued downstream tasks
        """
        cascade = request.query_params.get('cascade', 'true').lower() != 'false'

        with transaction.atomic():
            try:
                task_run = self.get_queryset().select_for_update().get(pk=pk)
            except TaskRun.DoesNotExist:
                return Response(
                    {"error": "TaskRun not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            # Rate limit check (using workflow_run_id as throttle key)
            throttle_response = check_restart_throttle(task_run.workflow_run_id)
            if throttle_response:
                return throttle_response

            # Guard: task must be failed (idempotent: already queued/running is a noop)
            if task_run.status in ('queued', 'running'):
                return Response({
                    "status": "already_restarted",
                    "task_run_id": task_run.id,
                    "cascade": cascade,
                    "downstream_reset": 0
                })

            if task_run.status != 'failed':
                return Response(
                    {"error": f"Cannot restart task in state '{task_run.status}'. Only 'failed' tasks can be restarted."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            workflow_run = task_run.workflow_run

            # Guard: workflow must be failed or already running (from a prior restart)
            if workflow_run.status not in ('failed', 'running'):
                return Response(
                    {"error": f"Cannot restart task when workflow run is in state '{workflow_run.status}'. Only 'failed' or 'running' workflow runs allow task restarts."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # --- Pre-restart snapshot ---
            capture_run_snapshot(workflow_run, 'pre_restart', actor=request.user)

            # Reset task run status to queued
            task_run.status = 'queued'
            task_run.finished_at = None
            task_run.error_reason = None
            task_run.log_text = (task_run.log_text or "") + f"\n--- Restarted by {request.user.username} ---"
            task_run.save(update_fields=['status', 'finished_at', 'error_reason', 'log_text', 'updated_at'])

            # Transition workflow run back to running (idempotent)
            if workflow_run.status != 'running':
                workflow_run.status = 'running'
                workflow_run.finished_at = None
                workflow_run.save(update_fields=['status', 'finished_at', 'updated_at'])

            emit_event(
                workflow_run_id=workflow_run.id,
                task_run_id=task_run.id,
                event_type="task_restarted",
                message=f"Task restarted by {request.user.username}.",
                source="api",
                actor=request.user
            )

            emit_event(
                workflow_run_id=workflow_run.id,
                task_run_id=task_run.id,
                event_type="task_queued",
                message="Task queued for re-execution.",
                source="api",
                actor=request.user
            )

            # --- Cascade: reset skipped downstream tasks to pending ---
            reset_count = 0
            if cascade:
                restarted_key = task_run.task_definition.task_key
                workflow = workflow_run.workflow

                # Build dependency graph: task_key -> list of task_keys that depend on it
                all_task_defs = list(workflow.task_definitions.all())
                reverse_deps = {}  # parent_key -> [child_keys]
                for td in all_task_defs:
                    for dep_key in (td.dependencies or []):
                        reverse_deps.setdefault(dep_key, []).append(td.task_key)

                # BFS to find all transitive downstream task_keys
                downstream_keys = set()
                queue = list(reverse_deps.get(restarted_key, []))
                while queue:
                    key = queue.pop(0)
                    if key not in downstream_keys:
                        downstream_keys.add(key)
                        queue.extend(reverse_deps.get(key, []))

                if downstream_keys:
                    # Reset only 'skipped' downstream TaskRuns to 'pending'
                    downstream_runs = TaskRun.objects.select_for_update().filter(
                        workflow_run=workflow_run,
                        task_definition__task_key__in=downstream_keys,
                        status='skipped'
                    )
                    reset_keys = []
                    for dr in downstream_runs:
                        dr.status = 'pending'
                        dr.log_text = (dr.log_text or "") + "\n--- Reset to pending (cascade restart) ---"
                        dr.save(update_fields=['status', 'log_text', 'updated_at'])
                        reset_keys.append(dr.task_definition.task_key)
                        reset_count += 1

                    if reset_count > 0:
                        emit_event(
                            workflow_run_id=workflow_run.id,
                            task_run_id=task_run.id,
                            event_type="downstream_reset",
                            message=f"{reset_count} downstream task(s) reset to pending: {', '.join(reset_keys)}",
                            source="api",
                            actor=request.user
                        )

            # --- Post-restart snapshot ---
            capture_run_snapshot(workflow_run, 'post_restart', actor=request.user)

        # Schedule execution after commit
        transaction.on_commit(lambda: execute_task_run_task.delay(task_run.id))

        metrics.increment('task_restart_total')
        return Response({
            "status": "restarted",
            "task_run_id": task_run.id,
            "cascade": cascade,
            "downstream_reset": reset_count
        })

