from io import BytesIO

from django.http import HttpResponse
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.permissions import EsProfesor
from cursos.models import Curso
from intentos.models import Intento
from retos.models import RetoCurso
from .services import obtener_ranking, publicar_ranking


class RankingCursoAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, curso_id, reto_id=None):
        curso = get_object_or_404(Curso, id=curso_id)
        if request.user.es_grupo and not curso.inscripciones.filter(grupo=request.user.grupo).exists():
            raise PermissionDenied()
        asignaciones = RetoCurso.objects.filter(curso=curso).select_related('reto')
        if reto_id is not None:
            asignaciones = asignaciones.filter(reto_id=reto_id)
        if request.user.es_grupo:
            asignaciones = asignaciones.filter(ranking_publicado=True)
        resultados = []
        for asignacion in asignaciones:
            filas = obtener_ranking(
                asignacion,
                grupo_usuario=request.user.grupo if request.user.es_grupo else None,
            )
            resultados.append({
                'curso_id': curso.id,
                'curso': curso.nombre,
                'reto_id': asignacion.reto_id,
                'reto': asignacion.reto.titulo,
                'publicado': asignacion.ranking_publicado,
                'puede_publicar': (
                    request.user.es_profesor
                    and asignacion.reto.estado_por_fechas == asignacion.reto.Estado.CERRADO
                    and not Intento.objects.filter(
                        reto_curso=asignacion,
                        enviado_en__isnull=False,
                        puntaje__isnull=True,
                    ).exists()
                ),
                'grupo_id': request.user.grupo.id if request.user.es_grupo else None,
                'filas': filas,
            })
        if reto_id is not None:
            if not resultados:
                raise PermissionDenied('Este ranking aún no está publicado o no existe.')
            return Response(resultados[0])
        return Response(resultados)


class PublicarRankingAPIView(APIView):
    permission_classes = [EsProfesor]

    def post(self, request, curso_id, reto_id):
        asignacion = get_object_or_404(RetoCurso, curso_id=curso_id, reto_id=reto_id)
        filas = publicar_ranking(asignacion)
        return Response({
            'publicado': asignacion.ranking_publicado,
            'publicado_en': asignacion.ranking_publicado_en,
            'filas': filas,
        }, status=status.HTTP_200_OK)


class PublicarRevisionAPIView(APIView):
    permission_classes = [EsProfesor]

    @transaction.atomic
    def patch(self, request, curso_id, reto_id):
        publicada = request.data.get('publicada')
        if not isinstance(publicada, bool):
            raise ValidationError({'publicada': 'Indica true o false.'})
        asignacion = get_object_or_404(
            RetoCurso.objects.select_for_update(),
            curso_id=curso_id,
            reto_id=reto_id,
        )
        asignacion.revision_publicada = publicada
        asignacion.save(update_fields=['revision_publicada'])
        return Response({'revision_publicada': asignacion.revision_publicada})


class ExportarNotasAPIView(APIView):
    permission_classes = [EsProfesor]

    def get(self, request, curso_id):
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill

        curso = get_object_or_404(Curso, id=curso_id)
        workbook = Workbook()
        workbook.remove(workbook.active)
        asignaciones = RetoCurso.objects.filter(curso=curso).select_related('reto').order_by('reto__titulo')
        nombres_hojas = set()
        for asignacion in asignaciones:
            title_base = ''.join(
                caracter for caracter in asignacion.reto.titulo
                if caracter not in '[]:*?/\\'
            )[:31] or 'Actividad'
            title = title_base
            contador = 2
            while title.casefold() in nombres_hojas:
                sufijo = f' ({contador})'
                title = f'{title_base[:31 - len(sufijo)]}{sufijo}'
                contador += 1
            nombres_hojas.add(title.casefold())
            sheet = workbook.create_sheet(title=title)
            sheet.append(['Nombre completo', 'Nota'])
            for cell in sheet[1]:
                cell.font = Font(bold=True, color='FFFFFF')
                cell.fill = PatternFill('solid', fgColor='3E6A00')
            ranking = obtener_ranking(asignacion)
            notas = {fila['grupo_id']: fila['nota'] for fila in ranking}
            for fila in ranking:
                grupo = curso.inscripciones.filter(grupo_id=fila['grupo_id']).select_related('grupo').first().grupo
                for participante in grupo.participantes.all():
                    sheet.append([
                        participante.nombre_completo,
                        float(notas[grupo.id]),
                    ])
            sheet.column_dimensions['A'].width = 36
            sheet.column_dimensions['B'].width = 12
            for cell in sheet['B'][1:]:
                cell.number_format = '0.00'
        if not workbook.sheetnames:
            workbook.create_sheet('Sin actividades')
        archivo = BytesIO()
        workbook.save(archivo)
        response = HttpResponse(
            archivo.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        response['Content-Disposition'] = f'attachment; filename="notas-curso-{curso.id}.xlsx"'
        return response
