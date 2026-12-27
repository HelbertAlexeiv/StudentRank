from django.urls import path

from retos.views import RevisionAPIView
from .views import (
    ExportarNotasAPIView,
    PublicarRankingAPIView,
    PublicarRevisionAPIView,
    RankingCursoAPIView,
)

urlpatterns = [
    path('cursos/<int:curso_id>/rankings/', RankingCursoAPIView.as_view(), name='rankings-curso'),
    path('cursos/<int:curso_id>/rankings/<int:reto_id>/', RankingCursoAPIView.as_view(), name='ranking-reto'),
    path('cursos/<int:curso_id>/rankings/<int:reto_id>/publicar/', PublicarRankingAPIView.as_view(), name='ranking-publicar'),
    path('cursos/<int:curso_id>/retos/<int:reto_id>/revision/publicar/', PublicarRevisionAPIView.as_view(), name='revision-publicar'),
    path('cursos/<int:curso_id>/notas/exportar/', ExportarNotasAPIView.as_view(), name='exportar-notas'),
    path('cursos/<int:curso_id>/retos/<int:reto_id>/revision/', RevisionAPIView.as_view({'get': 'retrieve'}), name='revision-reto'),
]
