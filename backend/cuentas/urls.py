from django.urls import path
from rest_framework_simplejwt.views import (
    TokenBlacklistView,
    TokenObtainPairView,
    TokenRefreshView,
)

from .views import (
    ConfirmarRestablecimientoAPIView,
    GrupoDetalleAPIView,
    GrupoPerfilAPIView,
    GruposAPIView,
    RegistroAPIView,
    SolicitarRestablecimientoAPIView,
    UsuarioActualAPIView,
)

urlpatterns = [
    path('auth/registro/', RegistroAPIView.as_view(), name='registro'),
    path('auth/login/', TokenObtainPairView.as_view(), name='login'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/logout/', TokenBlacklistView.as_view(), name='logout'),
    path('auth/me/', UsuarioActualAPIView.as_view(), name='usuario-actual'),
    path('auth/password-reset/', SolicitarRestablecimientoAPIView.as_view(), name='password-reset'),
    path('auth/password-reset/confirm/', ConfirmarRestablecimientoAPIView.as_view(), name='password-reset-confirm'),
    path('grupo/perfil/', GrupoPerfilAPIView.as_view(), name='grupo-perfil'),
    path('grupos/', GruposAPIView.as_view(), name='grupos'),
    path('grupos/<int:pk>/', GrupoDetalleAPIView.as_view(), name='grupo-detalle'),
]
