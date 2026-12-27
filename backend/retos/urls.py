from rest_framework.routers import DefaultRouter

from .views import RetoViewSet

router = DefaultRouter()
router.register('retos', RetoViewSet, basename='reto')

urlpatterns = router.urls
