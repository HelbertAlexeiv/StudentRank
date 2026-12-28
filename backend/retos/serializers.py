from django.db import transaction
from django.db.models import Q
from rest_framework import serializers

from cursos.models import Curso
from .models import CampoRespuesta, OpcionRespuesta, Pregunta, Reto, RetoCurso


class OpcionSerializer(serializers.ModelSerializer):
    class Meta:
        model = OpcionRespuesta
        fields = ['id', 'orden', 'texto', 'es_correcta']
        read_only_fields = ['id']

    def validate_texto(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('El texto de la opción es obligatorio.')
        return value


class CampoSerializer(serializers.ModelSerializer):
    opciones = OpcionSerializer(many=True, required=False)

    class Meta:
        model = CampoRespuesta
        fields = [
            'id', 'orden', 'tipo', 'peso', 'respuesta_numerica', 'tolerancia',
            'opciones',
        ]
        read_only_fields = ['id']

    def validate(self, attrs):
        tipo = attrs.get('tipo', getattr(self.instance, 'tipo', None))
        opciones = attrs.get('opciones', [])
        ordenes_opciones = [item.get('orden') for item in opciones]
        textos_opciones = [item.get('texto', '').strip().casefold() for item in opciones]
        if len(ordenes_opciones) != len(set(ordenes_opciones)):
            raise serializers.ValidationError({'opciones': 'No repitas el orden de las opciones.'})
        if len(textos_opciones) != len(set(textos_opciones)):
            raise serializers.ValidationError({'opciones': 'No repitas opciones en la misma pregunta.'})
        if tipo in (CampoRespuesta.Tipo.SELECCION_UNICA, CampoRespuesta.Tipo.SELECCION_MULTIPLE):
            if len(opciones) < 2 or not any(item.get('es_correcta') for item in opciones):
                raise serializers.ValidationError(
                    {'opciones': 'Agrega al menos dos opciones y marca la respuesta correcta.'}
                )
            if tipo == CampoRespuesta.Tipo.SELECCION_UNICA and sum(
                item.get('es_correcta', False) for item in opciones
            ) != 1:
                raise serializers.ValidationError(
                    {'opciones': 'La selección única requiere exactamente una opción correcta.'}
                )
        if tipo == CampoRespuesta.Tipo.NUMERICA and attrs.get(
            'respuesta_numerica', getattr(self.instance, 'respuesta_numerica', None)
        ) is None:
            raise serializers.ValidationError({'respuesta_numerica': 'Indica la respuesta correcta.'})
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.es_grupo:
            data.pop('respuesta_numerica', None)
            for opcion in data.get('opciones', []):
                opcion.pop('es_correcta', None)
        return data


class PreguntaSerializer(serializers.ModelSerializer):
    campos = CampoSerializer(many=True)

    class Meta:
        model = Pregunta
        fields = ['id', 'orden', 'enunciado', 'puntaje', 'campos']
        read_only_fields = ['id']

    def validate(self, attrs):
        if not attrs.get('enunciado', getattr(self.instance, 'enunciado', '')).strip():
            raise serializers.ValidationError({'enunciado': 'El enunciado es obligatorio.'})
        campos = attrs.get('campos')
        if campos is not None and not campos:
            raise serializers.ValidationError({'campos': 'Agrega al menos un campo de respuesta.'})
        if campos is not None:
            ordenes_campos = [item.get('orden') for item in campos]
            if len(ordenes_campos) != len(set(ordenes_campos)):
                raise serializers.ValidationError({'campos': 'No repitas el orden de los campos.'})
        return attrs


class RetoSerializer(serializers.ModelSerializer):
    cursos = serializers.PrimaryKeyRelatedField(
        queryset=Curso.objects.filter(archivado=False), many=True, required=False
    )
    preguntas = PreguntaSerializer(many=True, required=False)
    estado = serializers.SerializerMethodField()
    puntaje_preguntas = serializers.SerializerMethodField()
    bloqueado = serializers.SerializerMethodField()
    mi_intento = serializers.SerializerMethodField()
    ranking_publicado = serializers.SerializerMethodField()
    revision_publicada = serializers.SerializerMethodField()
    cursos_con_intentos = serializers.SerializerMethodField()

    class Meta:
        model = Reto
        fields = [
            'id', 'titulo', 'instrucciones', 'fecha_inicio', 'fecha_fin',
            'duracion_maxima', 'puntaje_total', 'publicado', 'reto_origen',
            'cursos', 'preguntas', 'estado', 'puntaje_preguntas', 'bloqueado', 'mi_intento',
            'ranking_publicado', 'revision_publicada', 'cursos_con_intentos',
            'creado_en', 'actualizado_en',
        ]
        read_only_fields = ['reto_origen', 'estado', 'puntaje_preguntas', 'bloqueado', 'creado_en', 'actualizado_en']

    def get_fields(self):
        fields = super().get_fields()
        if isinstance(self.instance, Reto):
            cursos_actuales = self.instance.asignaciones.values_list('curso_id', flat=True)
            fields['cursos'].child_relation.queryset = Curso.objects.filter(
                Q(archivado=False) | Q(id__in=cursos_actuales)
            )
        return fields

    def get_estado(self, reto):
        curso = self.context.get('curso')
        asignaciones = reto.asignaciones.all()
        if curso:
            asignaciones = asignaciones.filter(curso=curso)
        asignaciones = list(asignaciones)
        if asignaciones and all(item.ranking_publicado for item in asignaciones):
            return Reto.Estado.RANKING_PUBLICADO
        if reto.estado_por_fechas == Reto.Estado.CERRADO and asignaciones:
            from intentos.models import Intento

            if all(not Intento.objects.filter(reto_curso=item, enviado_en__isnull=False, puntaje__isnull=True).exists() for item in asignaciones):
                return Reto.Estado.CALIFICADO
        return reto.estado_por_fechas

    def validate_titulo(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('El título es obligatorio.')
        return value

    def get_puntaje_preguntas(self, reto):
        return sum((pregunta.puntaje for pregunta in reto.preguntas.all()), start=0)

    def get_bloqueado(self, reto):
        return reto.asignaciones.filter(intentos__isnull=False).exists()

    def get_mi_intento(self, reto):
        request = self.context.get('request')
        curso = self.context.get('curso')
        if not request or not curso or not request.user.is_authenticated or request.user.es_profesor:
            return None
        intento = reto.asignaciones.filter(curso=curso, intentos__grupo=request.user.grupo).values(
            'intentos__id', 'intentos__enviado_en', 'intentos__puntaje'
        ).first()
        if not intento:
            return None
        publicado = reto.asignaciones.filter(curso=curso, ranking_publicado=True).exists()
        return {
            'id': intento['intentos__id'],
            'enviado': intento['intentos__enviado_en'] is not None,
            'puntaje': intento['intentos__puntaje'] if publicado else None,
        }

    def get_ranking_publicado(self, reto):
        curso = self.context.get('curso')
        if not curso:
            return False
        return reto.asignaciones.filter(curso=curso, ranking_publicado=True).exists()

    def get_revision_publicada(self, reto):
        curso = self.context.get('curso')
        return bool(
            curso
            and reto.asignaciones.filter(curso=curso, revision_publicada=True).exists()
        )

    def get_cursos_con_intentos(self, reto):
        return list(
            reto.asignaciones.filter(intentos__isnull=False)
            .values_list('curso_id', flat=True)
            .distinct()
        )

    def validate(self, attrs):
        fecha_inicio = attrs.get('fecha_inicio', getattr(self.instance, 'fecha_inicio', None))
        fecha_fin = attrs.get('fecha_fin', getattr(self.instance, 'fecha_fin', None))
        duracion = attrs.get('duracion_maxima', getattr(self.instance, 'duracion_maxima', None))
        if fecha_inicio and fecha_fin and fecha_fin <= fecha_inicio:
            raise serializers.ValidationError({'fecha_fin': 'Debe ser posterior a la fecha de inicio.'})
        if duracion is not None and duracion.total_seconds() <= 0:
            raise serializers.ValidationError({'duracion_maxima': 'Debe ser mayor que cero.'})
        preguntas = attrs.get('preguntas')
        cursos = attrs.get('cursos')
        if preguntas is not None:
            ordenes_preguntas = [item.get('orden') for item in preguntas]
            if len(ordenes_preguntas) != len(set(ordenes_preguntas)):
                raise serializers.ValidationError({'preguntas': 'No repitas el orden de las preguntas.'})
        if cursos is not None and len(cursos) != len({curso.id for curso in cursos}):
            raise serializers.ValidationError({'cursos': 'No repitas un curso.'})
        if self.instance and cursos is not None:
            asignaciones_con_intentos = self.instance.asignaciones.filter(
                intentos__isnull=False
            )
            if asignaciones_con_intentos.exclude(curso__in=cursos).exists():
                raise serializers.ValidationError({
                    'cursos': 'No puedes quitar cursos que ya tienen intentos registrados.'
                })
        if (
            self.instance
            and self.instance.publicado
            and attrs.get('publicado') is False
            and self.instance.asignaciones.filter(intentos__isnull=False).exists()
        ):
            raise serializers.ValidationError({
                'publicado': 'No puedes ocultar una actividad que ya tiene intentos registrados.'
            })
        if self.instance and self.instance.asignaciones.filter(intentos__isnull=False).exists():
            cambios_estructurales = any(key in attrs for key in ('preguntas', 'puntaje_total'))
            if cambios_estructurales:
                raise serializers.ValidationError(
                    'Las preguntas y el puntaje no se pueden editar después del primer intento.'
                )
        titulo = attrs.get('titulo', getattr(self.instance, 'titulo', None))
        cursos_destino = cursos if cursos is not None else (
            self.instance.cursos.all() if self.instance else []
        )
        if titulo and cursos_destino:
            duplicado = Reto.objects.filter(
                titulo__iexact=titulo.strip(),
                asignaciones__curso__in=cursos_destino,
            )
            if self.instance:
                duplicado = duplicado.exclude(pk=self.instance.pk)
            if duplicado.exists():
                raise serializers.ValidationError({
                    'titulo': 'Ya existe una actividad con ese título en uno de los cursos seleccionados.'
                })
        if preguntas is not None:
            total = sum((item.get('puntaje', 0) for item in preguntas), start=0)
            puntaje_total = attrs.get('puntaje_total', getattr(self.instance, 'puntaje_total', 0))
            if total != puntaje_total:
                raise serializers.ValidationError({
                    'preguntas': f'La suma de los puntajes ({total}) debe coincidir con el total ({puntaje_total}).'
                })
        if attrs.get('publicado', getattr(self.instance, 'publicado', False)):
            cursos = attrs.get('cursos')
            preguntas_actuales = self.instance.preguntas.exists() if self.instance else False
            asignaciones_actuales = self.instance.asignaciones.exists() if self.instance else False
            hay_cursos = bool(cursos) if cursos is not None else asignaciones_actuales
            if not hay_cursos:
                raise serializers.ValidationError({'cursos': 'Asigna la actividad al menos a un curso.'})
            if not preguntas and not preguntas_actuales:
                raise serializers.ValidationError({'preguntas': 'Agrega preguntas antes de publicar.'})
            total = (
                sum((item.get('puntaje', 0) for item in preguntas), start=0)
                if preguntas is not None
                else sum((item.puntaje for item in self.instance.preguntas.all()), start=0)
            )
            total_configurado = attrs.get('puntaje_total', getattr(self.instance, 'puntaje_total', 0))
            if total != total_configurado:
                raise serializers.ValidationError({'preguntas': 'La suma de las preguntas debe coincidir con el puntaje total.'})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        cursos = validated_data.pop('cursos', [])
        preguntas = validated_data.pop('preguntas', [])
        reto = Reto.objects.create(**validated_data)
        for curso in cursos:
            RetoCurso.objects.create(reto=reto, curso=curso)
        self._guardar_preguntas(reto, preguntas)
        return reto

    @transaction.atomic
    def update(self, instance, validated_data):
        cursos = validated_data.pop('cursos', None)
        preguntas = validated_data.pop('preguntas', None)
        reto = super().update(instance, validated_data)
        if cursos is not None:
            RetoCurso.objects.exclude(reto=reto, curso__in=cursos).filter(reto=reto).delete()
            for curso in cursos:
                RetoCurso.objects.get_or_create(reto=reto, curso=curso)
        if preguntas is not None:
            reto.preguntas.all().delete()
            self._guardar_preguntas(reto, preguntas)
        return reto

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.es_grupo:
            curso = self.context.get('curso')
            data['cursos'] = [curso.id] if curso else []
            data.pop('cursos_con_intentos', None)
        return data

    @staticmethod
    def _guardar_preguntas(reto, preguntas):
        for pregunta_data in preguntas:
            campos = pregunta_data.pop('campos')
            pregunta = Pregunta.objects.create(reto=reto, **pregunta_data)
            for campo_data in campos:
                opciones = campo_data.pop('opciones', [])
                campo = CampoRespuesta.objects.create(pregunta=pregunta, **campo_data)
                OpcionRespuesta.objects.bulk_create([
                    OpcionRespuesta(campo=campo, **opcion) for opcion in opciones
                ])


class RetoCursoSerializer(serializers.ModelSerializer):
    reto = RetoSerializer(read_only=True)
    curso_nombre = serializers.CharField(source='curso.nombre', read_only=True)

    class Meta:
        model = RetoCurso
        fields = [
            'id', 'reto', 'curso', 'curso_nombre', 'ranking_publicado',
            'ranking_publicado_en', 'revision_publicada',
        ]
