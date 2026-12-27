from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.permissions import EsGrupo, EsProfesor
from cuentas.models import Grupo
from retos.models import RetoCurso
from .models import Curso, InscripcionCurso, MAX_GRUPOS_POR_CURSO
from .serializers import CursoSerializer, UnirseCursoSerializer


class CursosAPIView(generics.ListCreateAPIView):
    serializer_class = CursoSerializer

    def get_queryset(self):
        if self.request.user.es_profesor:
            return Curso.objects.all()
        return Curso.objects.filter(grupos=self.request.user.grupo).distinct()

    def get_permissions(self):
        if self.request.method == 'POST':
            return [EsProfesor()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save()


class CursoDetalleAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CursoSerializer

    def get_queryset(self):
        if self.request.user.es_profesor:
            return Curso.objects.all()
        return Curso.objects.filter(grupos=self.request.user.grupo)

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [EsProfesor()]
        return [IsAuthenticated()]

    def perform_destroy(self, instance):
        instance.archivado = True
        instance.save(update_fields=['archivado'])


class UnirseCursoAPIView(APIView):
    permission_classes = [EsGrupo]

    @transaction.atomic
    def post(self, request):
        serializer = UnirseCursoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # El bloqueo evita que dos grupos ocupen a la vez el último cupo.
        curso = Curso.objects.select_for_update().filter(
            codigo_invitacion__iexact=serializer.validated_data['codigo'],
            codigo_activo=True,
            archivado=False,
        ).first()
        if curso is None:
            raise ValidationError({'codigo': 'El código no existe o ya no está activo.'})
        if curso.inscripciones.filter(grupo=request.user.grupo).exists():
            raise ValidationError({'codigo': 'Tu grupo ya está inscrito en este curso.'})
        if curso.esta_lleno:
            raise ValidationError({
                'codigo': f'El curso ya alcanzó el máximo de {MAX_GRUPOS_POR_CURSO} grupos.'
            })
        InscripcionCurso.objects.create(curso=curso, grupo=request.user.grupo)
        return Response(CursoSerializer(curso, context={'request': request}).data, status=201)


class CodigoCursoAPIView(APIView):
    permission_classes = [EsProfesor]

    def post(self, request, curso_id):
        curso = get_object_or_404(Curso, id=curso_id)
        accion = request.data.get('accion')
        if accion == 'regenerar':
            curso.regenerar_codigo()
            curso.codigo_activo = True
        elif accion == 'activar':
            curso.codigo_activo = True
        elif accion == 'desactivar':
            curso.codigo_activo = False
        else:
            raise ValidationError({'accion': 'Usa regenerar, activar o desactivar.'})
        curso.save(update_fields=['codigo_invitacion', 'codigo_activo'])
        return Response(CursoSerializer(curso, context={'request': request}).data)


class InscripcionesCursoAPIView(APIView):
    permission_classes = [EsProfesor]

    @transaction.atomic
    def post(self, request, curso_id):
        curso = get_object_or_404(Curso.objects.select_for_update(), id=curso_id)
        if curso.archivado:
            raise ValidationError({'detail': 'No puedes inscribir grupos en un curso archivado.'})
        if curso.inscripciones.count() >= MAX_GRUPOS_POR_CURSO:
            raise ValidationError({'detail': f'Un curso admite máximo {MAX_GRUPOS_POR_CURSO} grupos.'})
        grupo = get_object_or_404(Grupo, id=request.data.get('grupo'))
        try:
            with transaction.atomic():
                InscripcionCurso.objects.create(curso=curso, grupo=grupo)
        except IntegrityError as error:
            raise ValidationError({'grupo': 'El grupo ya está inscrito en este curso.'}) from error
        return Response({'grupo': {'id': grupo.id, 'nombre': grupo.nombre}}, status=201)

    def delete(self, request, curso_id, grupo_id):
        curso = get_object_or_404(Curso, id=curso_id)
        inscripcion = get_object_or_404(InscripcionCurso, curso=curso, grupo_id=grupo_id)
        if inscripcion.grupo.intentos.filter(reto_curso__curso=curso).exists():
            raise ValidationError('No se puede retirar un grupo con intentos registrados en este curso.')
        inscripcion.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class RetosCursoAPIView(generics.ListAPIView):
    serializer_class = None
    permission_classes = [IsAuthenticated]

    def get(self, request, curso_id):
        from retos.serializers import RetoSerializer

        curso = get_object_or_404(Curso, id=curso_id)
        if request.user.es_grupo and not curso.inscripciones.filter(grupo=request.user.grupo).exists():
            raise PermissionDenied()
        asignaciones = RetoCurso.objects.filter(curso=curso).select_related('reto')
        if request.user.es_grupo:
            asignaciones = asignaciones.filter(reto__publicado=True)
        retos = [asignacion.reto for asignacion in asignaciones]
        return Response(RetoSerializer(
            retos, many=True, context={'request': request, 'curso': curso}
        ).data)
