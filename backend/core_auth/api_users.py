from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from django.db import transaction
from django.utils.crypto import get_random_string

from orchestrator.models import WorkspaceMembership, Workspace
from orchestrator.permissions import IsWorkspaceMember

class WorkspaceUserViewSet(viewsets.ViewSet):
    """
    Workspace-scoped user management.
    Requires the user to have the 'admin' role in the requested workspace.
    """
    permission_classes = [IsAuthenticated, IsWorkspaceMember]

    def _get_workspace_id(self, request):
        return request.headers.get('X-Workspace-Id')

    def _require_admin(self, request, workspace_id):
        # The IsWorkspaceMember permission ensures the request comes from a valid, active user.
        # But we must verify they have 'admin' role to manage users.
        if request.user.is_superuser:
            return True
        membership = WorkspaceMembership.objects.get(user=request.user, workspace_id=workspace_id)
        if membership.role != 'admin':
            return False
        return True

    def list(self, request):
        workspace_id = self._get_workspace_id(request)
        if not self._require_admin(request, workspace_id):
            return Response({"error": "Admin role required."}, status=status.HTTP_403_FORBIDDEN)

        memberships = WorkspaceMembership.objects.filter(workspace_id=workspace_id).select_related('user')
        data = []
        for m in memberships:
            data.append({
                "id": m.user.id,
                "user": {
                    "id": m.user.id,
                    "email": m.user.username,
                    "first_name": m.user.first_name,
                    "last_name": m.user.last_name,
                },
                "role": m.role,
                "is_active": m.is_active
            })
        return Response({"results": data})

    def create(self, request):
        """Create a user and add them to the workspace."""
        workspace_id = self._get_workspace_id(request)
        if not self._require_admin(request, workspace_id):
            return Response({"error": "Admin role required."}, status=status.HTTP_403_FORBIDDEN)

        email = request.data.get('email')
        role = request.data.get('role', 'viewer')
        first_name = request.data.get('first_name', '')
        last_name = request.data.get('last_name', '')

        if not email:
            return Response({"error": "Email is required."}, status=status.HTTP_400_BAD_REQUEST)
        if role not in [choice[0] for choice in WorkspaceMembership.ROLE_CHOICES]:
            return Response({"error": "Invalid role."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user, created = User.objects.get_or_create(
                username=email,
                defaults={
                    'first_name': first_name,
                    'last_name': last_name
                }
            )
            if created:
                # Set an unusable password initially or a random one. They can reset it later.
                random_pass = get_random_string(32)
                user.set_password(random_pass)
                user.save()

            membership, membership_created = WorkspaceMembership.objects.get_or_create(
                user=user,
                workspace_id=workspace_id,
                defaults={
                    'role': role,
                    'is_active': True
                }
            )
            if not membership_created:
                # If they are already in the workspace, this is essentially an update to is_active/role.
                membership.role = role
                membership.is_active = True
                membership.save()

            # For the demo, we generate a token to return so the admin can give it to the new user.
            token, _ = Token.objects.get_or_create(user=user)

        return Response({
            "message": "User added to workspace.",
            "user": {
                "id": user.id,
                "email": user.username,
                "first_name": user.first_name,
                "last_name": user.last_name,
            },
            "role": membership.role,
            "is_active": membership.is_active,
            "token": token.key
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch'])
    def membership(self, request, pk=None):
        """Change role or active status explicitly."""
        workspace_id = self._get_workspace_id(request)
        if not self._require_admin(request, workspace_id):
            return Response({"error": "Admin role required."}, status=status.HTTP_403_FORBIDDEN)

        try:
            membership = WorkspaceMembership.objects.get(user_id=pk, workspace_id=workspace_id)
        except WorkspaceMembership.DoesNotExist:
            return Response({"error": "User not in workspace."}, status=status.HTTP_404_NOT_FOUND)

        role = request.data.get('role')
        if role:
            if role not in [choice[0] for choice in WorkspaceMembership.ROLE_CHOICES]:
                return Response({"error": "Invalid role."}, status=status.HTTP_400_BAD_REQUEST)
            membership.role = role

        is_active = request.data.get('is_active')
        if is_active is not None:
             membership.is_active = bool(is_active)
        
        # Guard: Don't allow the last active admin to demote or deactivate themselves
        if (role != 'admin' or membership.is_active == False) and str(pk) == str(request.user.id):
             admin_count = WorkspaceMembership.objects.filter(workspace_id=workspace_id, role='admin', is_active=True).count()
             if admin_count <= 1:
                 return Response({"error": "Cannot demote or deactivate the last active admin in the workspace."}, status=status.HTTP_400_BAD_REQUEST)

        membership.save()
        return Response({
            "id": membership.user.id,
            "role": membership.role,
            "is_active": membership.is_active
        })

    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Convenience endpoint to deactivate a user."""
        workspace_id = self._get_workspace_id(request)
        if not self._require_admin(request, workspace_id):
            return Response({"error": "Admin role required."}, status=status.HTTP_403_FORBIDDEN)

        try:
            membership = WorkspaceMembership.objects.get(user_id=pk, workspace_id=workspace_id)
        except WorkspaceMembership.DoesNotExist:
            return Response({"error": "User not in workspace."}, status=status.HTTP_404_NOT_FOUND)

        # Guard: Don't allow the last active admin to demote or deactivate themselves
        if membership.role == 'admin' and str(pk) == str(request.user.id):
             admin_count = WorkspaceMembership.objects.filter(workspace_id=workspace_id, role='admin', is_active=True).count()
             if admin_count <= 1:
                 return Response({"error": "Cannot deactivate the last active admin in the workspace."}, status=status.HTTP_400_BAD_REQUEST)

        membership.is_active = False
        membership.save()
        return Response({"status": "deactivated", "is_active": False})

    @action(detail=True, methods=['post'])
    def reset_token(self, request, pk=None):
        """Generates a new token for the user and returns it."""
        workspace_id = self._get_workspace_id(request)
        if not self._require_admin(request, workspace_id):
            return Response({"error": "Admin role required."}, status=status.HTTP_403_FORBIDDEN)

        try:
            membership = WorkspaceMembership.objects.get(user_id=pk, workspace_id=workspace_id)
        except WorkspaceMembership.DoesNotExist:
            return Response({"error": "User not in workspace."}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            Token.objects.filter(user_id=pk).delete()
            token = Token.objects.create(user_id=pk)

        return Response({"message": "Token reset successfully.", "token": token.key})
