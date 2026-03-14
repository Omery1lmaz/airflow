from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import WorkflowViewSet, WorkflowRunViewSet, TaskRunViewSet, WorkspaceViewSet, api_health, api_metrics

router = DefaultRouter()
router.register(r'workspaces', WorkspaceViewSet, basename='workspace')
router.register(r'workflows', WorkflowViewSet, basename='workflow')
router.register(r'workflow-runs', WorkflowRunViewSet, basename='workflowrun')
router.register(r'task-runs', TaskRunViewSet, basename='taskrun')

urlpatterns = [
    path('health/', api_health, name='api-health'),
    path('metrics/', api_metrics, name='api-metrics'),
    path('', include(router.urls)),
]
