from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from orchestrator.models import WorkspaceMembership
from orchestrator.permissions import IsWorkspaceMember
from django.utils import timezone
from .models import WorkspaceSubscription
from .serializers import WorkspaceSubscriptionSerializer

class WorkspaceSubscriptionViewSet(viewsets.ViewSet):
    """
    Workspace-scoped subscription management.
    Requires the user to have the 'admin' role in the requested workspace.
    """
    permission_classes = [IsAuthenticated, IsWorkspaceMember]

    def _get_workspace_id(self, request):
        return request.headers.get('X-Workspace-Id')

    def _require_admin(self, request, workspace_id):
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
            
        sub, _ = WorkspaceSubscription.objects.get_or_create(
            workspace_id=workspace_id,
        )
        serializer = WorkspaceSubscriptionSerializer(sub)
        return Response(serializer.data)

    def create(self, request):
        workspace_id = self._get_workspace_id(request)
        if not self._require_admin(request, workspace_id):
            return Response({"error": "Admin role required."}, status=status.HTTP_403_FORBIDDEN)
            
        card_number = request.data.get('card_number', '').replace(' ', '')
        plan = request.data.get('plan', 'pro')
        
        if card_number == '4242424242424242':
            sub, _ = WorkspaceSubscription.objects.get_or_create(workspace_id=workspace_id)
            sub.plan = plan
            sub.status = 'active'
            sub.payment_last4 = '4242'
            sub.activated_at = timezone.now()
            sub.save()
            return Response({"message": "Subscription activated successfully."}, status=status.HTTP_200_OK)
        else:
            return Response({"error": "Payment declined. Please check your card details."}, status=status.HTTP_400_BAD_REQUEST)
