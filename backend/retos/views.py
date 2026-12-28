from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.permissions import EsGrupo, EsProfesor
from cursos.models import Curso, InscripcionCurso
from intentos.models import Intento, Respuesta
from intentos.serializers import IntentoSerializer
from intentos.services import finalizar_intentos_vencidos
from .models import CampoRespuesta, OpcionRespuesta, Pregunta, Reto, RetoCurso
from .serializers import RetoSerializer


class RetoViewSet(viewsets.ModelViewSet):
    serializer_class = RetoSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [IsAuthenticated()]
        return [EsProfesor()]

    def get_queryset(self):
        queryset = Reto.objects.prefetch_related(
            'preguntas__campos__opciones', 'asignaciones__curso'
        ).distinct()
        if self.request.user.es_grupo:
            return queryset.filter(
                publicado=True, asignaciones__curso__grupos=self.request.user.grupo
            )
        return queryset

    def perform_destroy(self, instance):
        if instance.asignaciones.filter(intentos__isnull=False).exists():
            raise ValidationError('No puedes eliminar una actividad que ya tiene intentos.')
        instance.delete()

    @transaction.atomic
    def perform_update(self, serializer):
        reto = serializer.instance
        ocultar = reto.publicado and serializer.validated_data.get('publicado') is False
        if ocultar:
            asignaciones = list(reto.asignaciones.select_for_update().order_by('pk'))
            if Intento.objects.filter(reto_curso__in=asignaciones).exists():
                raise ValidationError({
                    'publicado': 'No puedes ocultar una actividad que ya tiene intentos registrados.'
                })
        serializer.save()

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def duplicar(self, request, pk=None):
        origen = self.get_object()
        cursos = serializers.ListField(
            child=serializers.IntegerField(), allow_empty=True
        ).run_validation(request.data.get('cursos', []))
        if len(cursos) != len(set(cursos)):
            raise ValidationError({'cursos': 'No repitas un curso.'})
        titulo = request.data.get('titulo', f'{origen.titulo} (copia)')
        if not isinstance(titulo, str) or not titulo.strip():
            raise ValidationError({'titulo': 'El título de la copia es obligatorio.'})
        copia = Reto.objects.create(
            titulo=titulo.strip(),
            instrucciones=origen.instrucciones,
            fecha_inicio=origen.fecha_inicio,
            fecha_fin=origen.fecha_fin,
            duracion_maxima=origen.duracion_maxima,
            puntaje_total=origen.puntaje_total,
            publicado=False,
            reto_origen=origen,
        )
        for pregunta in origen.preguntas.all():
            nueva_pregunta = Pregunta.objects.create(
                reto=copia,
                orden=pregunta.orden,
                enunciado=pregunta.enunciado,
                puntaje=pregunta.puntaje,
            )
            for campo in pregunta.campos.all():
                nuevo_campo = CampoRespuesta.objects.create(
                    pregunta=nueva_pregunta,
                    orden=campo.orden,
                    tipo=campo.tipo,
                    peso=campo.peso,
                    respuesta_numerica=campo.respuesta_numerica,
                    tolerancia=campo.tolerancia,
                )
                OpcionRespuesta.objects.bulk_create([
                    OpcionRespuesta(
                        campo=nuevo_campo,
                        orden=opcion.orden,
                        texto=opcion.texto,
                        es_correcta=opcion.es_correcta,
                    )
                    for opcion in campo.opciones.all()
                ])
        for curso_id in cursos:
            curso = get_object_or_404(Curso, id=curso_id, archivado=False)
            RetoCurso.objects.create(reto=copia, curso=curso)
        return Response(self.get_serializer(copia).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def envios(self, request, pk=None):
        reto = self.get_object()
        curso_id = request.query_params.get('curso')
        if not curso_id:
            raise ValidationError({'curso': 'Indica el curso para consultar sus envíos.'})
        asignacion = get_object_or_404(RetoCurso, reto=reto, curso_id=curso_id)
        finalizar_intentos_vencidos(asignacion)
        intentos = Intento.objects.filter(
            reto_curso=asignacion,
        ).select_related(
            'grupo'
        ).prefetch_related('respuestas__elementos__opciones')
        return Response({
            'total_grupos': asignacion.curso.inscripciones.count(),
            'calificados': intentos.filter(puntaje__isnull=False).count(),
            'revision_publicada': asignacion.revision_publicada,
            'ranking_publicado': asignacion.ranking_publicado,
            'intentos': [
                {
                    **IntentoSerializer(intento).data,
                    'grupo_nombre': intento.grupo.nombre,
                }
                for intento in intentos.order_by('grupo__nombre')
            ],
        })


class RevisionAPIView(viewsets.ViewSet):
    permission_classes = [EsGrupo]

    def retrieve(self, request, curso_id=None, reto_id=None):
        asignacion = get_object_or_404(
            RetoCurso.objects.select_related('reto', 'curso'),
            curso_id=curso_id,
            reto_id=reto_id,
        )
        if not asignacion.curso.inscripciones.filter(grupo=request.user.grupo).exists():
            raise PermissionDenied()
        if not asignacion.revision_publicada:
            raise PermissionDenied('El docente aún no ha publicado la revisión de esta actividad.')
        intento = Intento.objects.filter(
            reto_curso=asignacion, grupo=request.user.grupo, enviado_en__isnull=False
        ).first()
        if not intento:
            return Response({'detail': 'Tu grupo no tiene un envío para esta actividad.'}, status=404)
        datos = []
        respuestas = {
            respuesta.pregunta_id: respuesta
            for respuesta in intento.respuestas.select_related('pregunta').prefetch_related(
                'elementos__campo__opciones', 'elementos__opciones'
            )
        }
        for pregunta in asignacion.reto.preguntas.prefetch_related('campos__opciones'):
            respuesta = respuestas.get(pregunta.id)
            campos = []
            for campo in pregunta.campos.all():
                elemento = next(
                    (item for item in respuesta.elementos.all() if item.campo_id == campo.id),
                    None,
                ) if respuesta else None
                campos.append({
                    'id': campo.id,
                    'tipo': campo.tipo,
                    'respuesta_numerica': str(elemento.valor_numerico) if elemento and elemento.valor_numerico is not None else None,
                    'respuesta_correcta': str(campo.respuesta_numerica) if campo.respuesta_numerica is not None else None,
                    'texto': elemento.texto if elemento else '',
                    'opciones_seleccionadas': list(elemento.opciones.values('id', 'texto')) if elemento else [],
                    'opciones_correctas': list(campo.opciones.filter(es_correcta=True).values('id', 'texto')),
                    'es_correcta': elemento.es_correcta if elemento else False,
                    'puntaje': elemento.puntaje if elemento else 0,
                })
            datos.append({
                'pregunta': pregunta.enunciado,
                'puntaje_maximo': pregunta.puntaje,
                'puntaje': respuesta.puntaje if respuesta else 0,
                'comentario': respuesta.comentario if respuesta else '',
                'campos': campos,
            })
        return Response({'intento': IntentoSerializer(intento).data, 'preguntas': datos})
