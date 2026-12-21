from django.urls import path

from .views import (
    CodigoCursoAPIView,
    CursoDetalleAPIView,
    CursosAPIView,
    InscripcionesCursoAPIView,
    RetosCursoAPIView,
    UnirseCursoAPIView,
)

urlpatterns = [
    path('cursos/', CursosAPIView.as_view(), name='cursos'),
    path('cursos/<int:pk>/', CursoDetalleAPIView.as_view(), name='curso-detalle'),
    path('cursos/unirse/', UnirseCursoAPIView.as_view(), name='curso-unirse'),
    path('cursos/<int:curso_id>/codigo/', CodigoCursoAPIView.as_view(), name='curso-codigo'),
    path('cursos/<int:curso_id>/grupos/', InscripcionesCursoAPIView.as_view(), name='curso-grupos'),
    path('cursos/<int:curso_id>/grupos/<int:grupo_id>/', InscripcionesCursoAPIView.as_view(), name='curso-grupo-remover'),
    path('cursos/<int:curso_id>/retos/', RetosCursoAPIView.as_view(), name='curso-retos'),
]
