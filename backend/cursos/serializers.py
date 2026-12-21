from rest_framework import serializers

from .models import Curso, InscripcionCurso, MAX_GRUPOS_POR_CURSO


class CursoSerializer(serializers.ModelSerializer):
    total_grupos = serializers.SerializerMethodField()
    acepta_inscripciones = serializers.BooleanField(read_only=True)
    grupos = serializers.SerializerMethodField()

    class Meta:
        model = Curso
        fields = [
            'id', 'nombre', 'semestre', 'descripcion', 'codigo_invitacion',
            'color', 'codigo_activo', 'archivado', 'total_grupos', 'acepta_inscripciones',
            'grupos', 'creado_en',
        ]
        read_only_fields = ['codigo_invitacion', 'total_grupos', 'grupos', 'creado_en']

    def get_total_grupos(self, curso):
        return curso.inscripciones.count()

    def get_grupos(self, curso):
        request = self.context.get('request')
        if not request or not request.user.es_profesor:
            return []
        return [
            {'id': item.grupo_id, 'nombre': item.grupo.nombre}
            for item in curso.inscripciones.select_related('grupo').all()
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.es_grupo:
            data.pop('codigo_invitacion', None)
            data.pop('codigo_activo', None)
        return data

    def validate_nombre(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('El nombre del curso es obligatorio.')
        return value

    def validate_semestre(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('El semestre es obligatorio.')
        return value

    def validate(self, attrs):
        nombre = attrs.get('nombre', getattr(self.instance, 'nombre', None))
        semestre = attrs.get('semestre', getattr(self.instance, 'semestre', None))
        if nombre and semestre:
            duplicado = Curso.objects.filter(
                nombre__iexact=nombre.strip(),
                semestre__iexact=semestre.strip(),
            )
            if self.instance:
                duplicado = duplicado.exclude(pk=self.instance.pk)
            if duplicado.exists():
                raise serializers.ValidationError({
                    'nombre': 'Ya existe un curso con ese nombre y semestre.'
                })
        return attrs


class InscripcionSerializer(serializers.ModelSerializer):
    curso = CursoSerializer(read_only=True)

    class Meta:
        model = InscripcionCurso
        fields = ['id', 'curso', 'inscrito_en']


class UnirseCursoSerializer(serializers.Serializer):
    codigo = serializers.CharField(max_length=8, trim_whitespace=True)

    def validate_codigo(self, value):
        try:
            curso = Curso.objects.get(codigo_invitacion__iexact=value, codigo_activo=True, archivado=False)
        except Curso.DoesNotExist as error:
            raise serializers.ValidationError('El código no existe o ya no está activo.') from error
        if not curso.acepta_inscripciones:
            raise serializers.ValidationError(
                f'El curso ya alcanzó el máximo de {MAX_GRUPOS_POR_CURSO} grupos.'
            )
        self.context['curso'] = curso
        return value
