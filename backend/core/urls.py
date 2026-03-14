from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('core_auth.urls')),
    path('api/', include('orchestrator.urls')),
    path('api/', include('crm.urls')),
]
