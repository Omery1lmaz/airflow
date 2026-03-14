from rest_framework import serializers
from django.contrib.auth.models import User
from orchestrator.models import WorkspaceMembership
from orchestrator.serializers import WorkspaceSerializer


class WorkspaceMembershipSerializer(serializers.ModelSerializer):
    workspace = WorkspaceSerializer(read_only=True)

    class Meta:
        model = WorkspaceMembership
        fields = ['id', 'workspace', 'role']


class UserDetailSerializer(serializers.ModelSerializer):
    memberships = WorkspaceMembershipSerializer(source='workspacemembership_set', many=True, read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'is_superuser', 'memberships']

from .models import WorkspaceSubscription

class WorkspaceSubscriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkspaceSubscription
        fields = ['plan', 'status', 'payment_last4', 'activated_at', 'updated_at']

