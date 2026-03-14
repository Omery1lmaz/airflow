from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import login_view, me_view, register_view
from .api_users import WorkspaceUserViewSet
from .api_subscription import WorkspaceSubscriptionViewSet

router = DefaultRouter()
router.register(r'users', WorkspaceUserViewSet, basename='users')
router.register(r'subscription', WorkspaceSubscriptionViewSet, basename='subscription')

urlpatterns = [
    path('auth/login/', login_view, name='auth-login'),
    path('auth/register/', register_view, name='auth-register'),
    path('me/', me_view, name='auth-me'),
    path('', include(router.urls)),
]
