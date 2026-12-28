from django.urls import path

from .views import (
    CalificarRespuestaAPIView,
    EnviarIntentoAPIView,
    IniciarIntentoAPIView,
    IntentoDetalleAPIView,
    ReabrirIntentoAPIView,
    ReiniciarIntentoAPIView,
)

urlpatterns = [
    path('cursos/<int:curso_id>/retos/<int:reto_id>/iniciar/', IniciarIntentoAPIView.as_view(), name='intento-iniciar'),
    path('intentos/<int:intento_id>/', IntentoDetalleAPIView.as_view(), name='intento-detalle'),
    path('intentos/<int:intento_id>/enviar/', EnviarIntentoAPIView.as_view(), name='intento-enviar'),
    path('intentos/<int:intento_id>/respuestas/<int:respuesta_id>/calificar/', CalificarRespuestaAPIView.as_view(), name='respuesta-calificar'),
    path('intentos/<int:intento_id>/reiniciar/', ReiniciarIntentoAPIView.as_view(), name='intento-reiniciar'),
    path('intentos/<int:intento_id>/reabrir/', ReabrirIntentoAPIView.as_view(), name='intento-reabrir'),
]
