from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.permissions import EsGrupo, EsProfesor
from cursos.models import InscripcionCurso
from retos.models import CampoRespuesta, RetoCurso
from .models import Intento, Respuesta
from .serializers import (
    CalificarRespuestaSerializer,
    GuardarRespuestaSerializer,
    IntentoSerializer,
    RespuestaSerializer,
)
from .services import actualizar_puntaje_intento, guardar_respuesta, verificar_vencimiento


class IniciarIntentoAPIView(APIView):
    permission_classes = [EsGrupo]

    @transaction.atomic
    def post(self, request, curso_id, reto_id):
        asignacion = get_object_or_404(
            RetoCurso.objects.select_for_update(of=('self',)).select_related('reto', 'curso'),
            curso_id=curso_id,
            reto_id=reto_id,
        )
        asignacion.reto.refresh_from_db(fields=['publicado', 'fecha_inicio', 'fecha_fin'])
        if not asignacion.reto.publicado:
            raise Http404
        grupo = request.user.grupo
        if not InscripcionCurso.objects.filter(curso_id=curso_id, grupo=grupo).exists():
            raise PermissionDenied('Tu grupo no está inscrito en este curso.')
        ahora = timezone.now()
        if not (asignacion.reto.fecha_inicio <= ahora < asignacion.reto.fecha_fin):
            raise ValidationError({'detail': 'La actividad no está abierta para responder.'})
        intento = Intento.objects.filter(reto_curso=asignacion, grupo=grupo).first()
        if intento:
            intento = verificar_vencimiento(intento)
            return Response(IntentoSerializer(intento, context={'request': request}).data)
        intento, creado = Intento.objects.get_or_create(
            reto_curso=asignacion, grupo=grupo
        )
        if not creado:
            intento = verificar_vencimiento(intento)
        return Response(IntentoSerializer(intento, context={'request': request}).data, status=status.HTTP_201_CREATED)


class IntentoDetalleAPIView(APIView):
    permission_classes = [EsGrupo]

    def get_object(self, request, intento_id, lock=False):
        queryset = Intento.objects.select_related('reto_curso__reto', 'grupo')
        if lock:
            queryset = queryset.select_for_update()
        intento = get_object_or_404(queryset, id=intento_id)
        if intento.grupo_id != request.user.grupo.id:
            raise PermissionDenied()
        return intento

    def get(self, request, intento_id):
        intento = self.get_object(request, intento_id)
        intento = verificar_vencimiento(intento)
        from retos.serializers import RetoSerializer

        curso = intento.reto_curso.curso
        return Response({
            'intento': IntentoSerializer(intento, context={'request': request}).data,
            'reto': RetoSerializer(
                intento.reto_curso.reto,
                context={'request': request, 'curso': curso},
            ).data,
        })

    @transaction.atomic
    def post(self, request, intento_id):
        intento = self.get_object(request, intento_id, lock=True)
        serializer = GuardarRespuestaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        respuesta = guardar_respuesta(
            intento,
            serializer.validated_data['pregunta'],
            serializer.validated_data['elementos'],
        )
        return Response(RespuestaSerializer(respuesta, context={'request': request}).data)


class EnviarIntentoAPIView(APIView):
    permission_classes = [EsGrupo]

    @transaction.atomic
    def post(self, request, intento_id):
        intento = get_object_or_404(
            Intento.objects.select_for_update().select_related('reto_curso__reto', 'grupo'),
            id=intento_id,
        )
        if intento.grupo_id != request.user.grupo.id:
            raise PermissionDenied()
        if not intento.enviado:
            from .services import enviar_intento

            vencido = timezone.now() >= intento.fecha_limite
            enviar_intento(intento, automatico=vencido)
        return Response(IntentoSerializer(intento, context={'request': request}).data)


class CalificarRespuestaAPIView(APIView):
    permission_classes = [EsProfesor]

    @transaction.atomic
    def patch(self, request, intento_id, respuesta_id):
        intento = get_object_or_404(Intento, id=intento_id, enviado_en__isnull=False)
        respuesta = get_object_or_404(
            Respuesta.objects.select_related('pregunta'),
            id=respuesta_id,
            intento=intento,
        )
        serializer = CalificarRespuestaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        puntaje = serializer.validated_data['puntaje']
        if puntaje < 0 or puntaje > respuesta.pregunta.puntaje:
            raise ValidationError({
                'puntaje': f'El puntaje debe estar entre 0 y {respuesta.pregunta.puntaje}.'
            })
        comentario = serializer.validated_data.get('comentario', '')
        tiene_abierta = respuesta.pregunta.campos.filter(tipo=CampoRespuesta.Tipo.ABIERTA).exists()
        if comentario and not tiene_abierta:
            raise ValidationError({'comentario': 'Solo las preguntas abiertas admiten comentario docente.'})
        respuesta.puntaje = puntaje
        respuesta.puntaje_manual = True
        respuesta.comentario = comentario if tiene_abierta else ''
        respuesta.save(update_fields=['puntaje', 'puntaje_manual', 'comentario', 'actualizado_en'])
        actualizar_puntaje_intento(intento)
        return Response(RespuestaSerializer(respuesta).data)


class ReiniciarIntentoAPIView(APIView):
    permission_classes = [EsProfesor]

    @transaction.atomic
    def post(self, request, intento_id):
        intento = get_object_or_404(
            Intento.objects.select_for_update(),
            id=intento_id,
        )
        if intento.enviado:
            raise ValidationError('Solo se pueden reiniciar intentos que aún no se han enviado.')
        if timezone.now() >= intento.fecha_limite:
            raise ValidationError('El tiempo del intento ya venció; no se puede reiniciar.')
        intento.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReabrirIntentoAPIView(APIView):
    permission_classes = [EsProfesor]

    @transaction.atomic
    def post(self, request, intento_id):
        intento = get_object_or_404(
            Intento.objects.select_for_update().select_related('reto_curso__reto'),
            id=intento_id,
        )
        if not intento.enviado:
            raise ValidationError('Solo se pueden reabrir intentos que ya se enviaron.')
        ahora = timezone.now()
        reto_curso = intento.reto_curso
        reto = reto_curso.reto
        if not reto.publicado or not (reto.fecha_inicio <= ahora < reto.fecha_fin):
            raise ValidationError('Solo se pueden reabrir intentos mientras la actividad está abierta.')
        if reto_curso.ranking_publicado or reto_curso.revision_publicada:
            raise ValidationError(
                'No se puede reabrir un intento después de publicar el ranking o la revisión.'
            )

        intento.respuestas.update(puntaje=None, puntaje_manual=False, comentario='')
        for respuesta in intento.respuestas.all():
            respuesta.elementos.update(es_correcta=None, puntaje=None)

        intento.reabierto_en = ahora
        intento.enviado_en = None
        intento.envio_automatico = False
        intento.puntaje = None
        intento.save(update_fields=[
            'reabierto_en', 'enviado_en', 'envio_automatico', 'puntaje',
        ])
        return Response(IntentoSerializer(intento).data)
