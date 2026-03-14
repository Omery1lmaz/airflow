from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'contacts', views.ContactViewSet, basename='contact')
router.register(r'companies', views.CompanyViewSet, basename='company')
router.register(r'opportunities', views.OpportunityViewSet, basename='opportunity')
router.register(r'import-batches', views.ImportBatchViewSet, basename='import-batch')


urlpatterns = router.urls
