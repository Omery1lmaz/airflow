from rest_framework import permissions
from django.shortcuts import get_object_or_404
from .models import WorkspaceMembership, Workspace

class IsWorkspaceMember(permissions.BasePermission):
    """
    Custom permission to check workspace access and role via WorkspaceMembership.
    """

    def has_permission(self, request, view):
        # Allow authentication/token generation endpoints (handled by other permissions usually)
        if not request.user or not request.user.is_authenticated:
            return False
            
        # Superuser bypass for convenience, strictly demo boundary
        if request.user.is_superuser:
            return True

        workspace_id = request.headers.get('X-Workspace-Id')
        
        # If no workspace header is provided, we deny access because all resources
        # are bound to a workspace context in this environment.
        if not workspace_id:
            return False
            
        try:
            membership = WorkspaceMembership.objects.get(
                user=request.user,
                workspace_id=workspace_id
            )
        except WorkspaceMembership.DoesNotExist:
            return False

        if not membership.is_active:
            return False

        # Verify role-based actions
        role = membership.role

        # export_csv is a GET-based action but requires operator+ role
        if hasattr(view, 'action') and view.action == 'export_csv':
            return role in ('operator', 'admin')

        if role == 'admin':
            return True

        elif role == 'operator':
            # Operators can do all safe methods
            if request.method in permissions.SAFE_METHODS:
                return True
            
            # Allow CRM CRUD and orchestrator triggers
            allowed_actions = [
                'create', 'update', 'partial_update', 'import_csv',
                'cancel', 'restart', 'restart_failed'
            ]
            if hasattr(view, 'action') and view.action in allowed_actions:
                return True
            return False

        elif role == 'viewer':
            return request.method in permissions.SAFE_METHODS

        return False
        
    def has_object_permission(self, request, view, obj):
        if request.user.is_superuser:
            return True
            
        workspace_id = request.headers.get('X-Workspace-Id')
        if not workspace_id:
            return False
            
        # Check if the requested object actually belongs to the provided workspace
        if hasattr(obj, 'workspace_id'):
            if str(obj.workspace_id) != str(workspace_id):
                return False
        elif hasattr(obj, 'workflow') and hasattr(obj.workflow, 'workspace_id'):
            if str(obj.workflow.workspace_id) != str(workspace_id):
                return False
        elif hasattr(obj, 'workflow_run') and hasattr(obj.workflow_run, 'workflow') and hasattr(obj.workflow_run.workflow, 'workspace_id'):
            if str(obj.workflow_run.workflow.workspace_id) != str(workspace_id):
                return False
        elif hasattr(obj, 'task_definition') and hasattr(obj.task_definition, 'workflow') and hasattr(obj.task_definition.workflow, 'workspace_id'):
            if str(obj.task_definition.workflow.workspace_id) != str(workspace_id):
                return False
                
        return True
