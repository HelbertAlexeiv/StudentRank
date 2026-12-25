from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers

from cursos.models import Curso, InscripcionCurso, MAX_GRUPOS_POR_CURSO
from .models import Grupo, Participante, Usuario, normalizar_nombre


class ParticipanteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Participante
        fields = ['id', 'nombres', 'apellidos']

    def validate_nombres(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Los nombres son obligatorios.')
        return value

    def validate_apellidos(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Los apellidos son obligatorios.')
        return value


class ParticipanteEditableSerializer(ParticipanteSerializer):
    id = serializers.IntegerField(required=False)

    def validate(self, attrs):
        # En un PATCH, `partial` alcanza a la lista anidada y DRF deja de exigir estos campos.
        faltantes = {
            campo: ['Este campo es requerido.']
            for campo in ('nombres', 'apellidos') if campo not in attrs
        }
        if faltantes:
            raise serializers.ValidationError(faltantes)
        return attrs


class ParticipanteUnicoMixin:
    """Responde 400 si otra petición registró a la misma persona tras la validación."""

    def save(self, **kwargs):
        try:
            return super().save(**kwargs)
        except IntegrityError as error:
            if 'participante_unico' not in str(error):
                raise
            raise serializers.ValidationError(
                {'participantes': ['Un participante ya hace parte de otro grupo.']}
            ) from error


class RegistroGrupoSerializer(ParticipanteUnicoMixin, serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    nombre = serializers.CharField(max_length=100)
    participantes = ParticipanteSerializer(many=True, allow_empty=False)

    def validate_email(self, value):
        if Usuario.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Ya existe una cuenta con este correo.')
        return value

    def validate_nombre(self, value):
        if Grupo.objects.filter(nombre__iexact=value.strip()).exists():
            raise serializers.ValidationError('Ya existe un grupo con este nombre.')
        return value.strip()

    def validate_password(self, value):
        try:
            password_validation.validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    def validate_participantes(self, value):
        if any(not item['nombres'].strip() or not item['apellidos'].strip() for item in value):
            raise serializers.ValidationError('Cada integrante requiere nombres y apellidos.')
        validar_nombres_participantes(value)
        return [
            {'nombres': item['nombres'].strip(), 'apellidos': item['apellidos'].strip()}
            for item in value
        ]

    @transaction.atomic
    def create(self, validated_data):
        participantes = validated_data.pop('participantes')
        password = validated_data.pop('password')
        user = Usuario.objects.create_user(password=password, **{
            'email': validated_data.pop('email'),
        })
        grupo = Grupo.objects.create(usuario=user, **validated_data)
        for item in participantes:
            Participante.objects.create(grupo=grupo, **item)
        return user


class UsuarioSerializer(serializers.ModelSerializer):
    grupo = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = ['id', 'email', 'rol', 'grupo']

    def get_grupo(self, user):
        if not user.es_grupo:
            return None
        return {
            'id': user.grupo.id,
            'nombre': user.grupo.nombre,
            'participantes': ParticipanteSerializer(user.grupo.participantes.all(), many=True).data,
        }


class GrupoSerializer(ParticipanteUnicoMixin, serializers.ModelSerializer):
    participantes = ParticipanteEditableSerializer(many=True)
    email = serializers.EmailField(source='usuario.email', read_only=True)

    class Meta:
        model = Grupo
        fields = ['id', 'nombre', 'email', 'participantes']

    def validate_nombre(self, value):
        # RF-03: la restricción de la base no la valida DRF por su cuenta.
        if Grupo.objects.filter(nombre__iexact=value).exclude(id=self.instance.id).exists():
            raise serializers.ValidationError('Ya existe un grupo con este nombre.')
        return value

    def validate_participantes(self, value):
        if not value:
            raise serializers.ValidationError('El grupo debe tener al menos un participante.')
        validar_nombres_participantes(value, self.instance)
        return value

    @transaction.atomic
    def update(self, instance, validated_data):
        integrantes = validated_data.pop('participantes', None)
        if integrantes is not None:
            ids = [item['id'] for item in integrantes if item.get('id')]
            if len(ids) != len(set(ids)) or len(ids) != instance.participantes.filter(id__in=ids).count():
                raise serializers.ValidationError({'participantes': 'La lista contiene integrantes inválidos o repetidos.'})
            if any(not item.get('nombres', '').strip() or not item.get('apellidos', '').strip() for item in integrantes):
                raise serializers.ValidationError({'participantes': 'Cada participante requiere nombres y apellidos.'})
            if not integrantes:
                raise serializers.ValidationError({'participantes': 'El grupo debe tener al menos un participante.'})
        instance = super().update(instance, validated_data)
        if integrantes is not None:
            ids = {item.get('id') for item in integrantes if item.get('id')}
            instance.participantes.exclude(id__in=ids).delete()
            for item in integrantes:
                participante_id = item.pop('id', None)
                if participante_id:
                    Participante(id=participante_id, grupo=instance, **item).save()
                else:
                    Participante.objects.create(grupo=instance, **item)
        return instance


class GrupoAdminSerializer(ParticipanteUnicoMixin, serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False, required=False)
    nombre = serializers.CharField(max_length=100)
    participantes = ParticipanteEditableSerializer(many=True)
    curso = serializers.PrimaryKeyRelatedField(
        queryset=Curso.objects.filter(archivado=False),
        required=False,
        write_only=True,
    )

    def to_representation(self, instance):
        return {
            'id': instance.id,
            'email': instance.usuario.email,
            'nombre': instance.nombre,
            'participantes': ParticipanteEditableSerializer(
                instance.participantes.all(),
                many=True,
                context=self.context,
            ).data,
        }

    def validate_email(self, value):
        query = Usuario.objects.filter(email__iexact=value)
        if self.instance:
            query = query.exclude(id=self.instance.usuario_id)
        if query.exists():
            raise serializers.ValidationError('Ya existe una cuenta con este correo.')
        return value

    def validate_nombre(self, value):
        query = Grupo.objects.filter(nombre__iexact=value.strip())
        if self.instance:
            query = query.exclude(id=self.instance.id)
        if query.exists():
            raise serializers.ValidationError('Ya existe un grupo con este nombre.')
        return value.strip()

    def validate_password(self, value):
        if value:
            try:
                password_validation.validate_password(value, getattr(self.instance, 'usuario', None))
            except DjangoValidationError as error:
                raise serializers.ValidationError(error.messages) from error
        return value

    def validate_participantes(self, value):
        if not value:
            raise serializers.ValidationError('El grupo debe tener al menos un participante.')
        validar_nombres_participantes(value, self.instance)
        return value

    @transaction.atomic
    def create(self, validated_data):
        participantes = validated_data.pop('participantes')
        curso = validated_data.pop('curso', None)
        if any(item.get('id') for item in participantes):
            raise serializers.ValidationError({'participantes': 'No puedes asignar integrantes ya existentes.'})
        password = validated_data.pop('password', None)
        if not password:
            raise serializers.ValidationError({'password': 'La contraseña es obligatoria.'})
        if curso:
            curso = Curso.objects.select_for_update().get(pk=curso.pk)
            if curso.archivado:
                raise serializers.ValidationError({'curso': 'No puedes inscribir grupos en un curso archivado.'})
            if curso.inscripciones.count() >= MAX_GRUPOS_POR_CURSO:
                raise serializers.ValidationError({
                    'curso': f'Un curso admite máximo {MAX_GRUPOS_POR_CURSO} grupos.'
                })
        user = Usuario.objects.create_user(email=validated_data.pop('email'), password=password)
        grupo = Grupo.objects.create(usuario=user, **validated_data)
        for item in participantes:
            Participante.objects.create(grupo=grupo, **item)
        if curso:
            InscripcionCurso.objects.create(curso=curso, grupo=grupo)
        return grupo

    @transaction.atomic
    def update(self, instance, validated_data):
        participantes = validated_data.pop('participantes', None)
        email = validated_data.pop('email', None)
        password = validated_data.pop('password', None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if email:
            instance.usuario.email = email
        if password:
            instance.usuario.set_password(password)
        if email or password:
            instance.usuario.save()
        if participantes is not None:
            ids = {item.get('id') for item in participantes if item.get('id')}
            if len(ids) != sum(bool(item.get('id')) for item in participantes):
                raise serializers.ValidationError({'participantes': 'Hay integrantes repetidos.'})
            if len(ids) != instance.participantes.filter(id__in=ids).count():
                raise serializers.ValidationError({'participantes': 'Un integrante no pertenece a este grupo.'})
            if not participantes:
                raise serializers.ValidationError({'participantes': 'El grupo debe tener al menos un participante.'})
            instance.participantes.exclude(id__in=ids).delete()
            for item in participantes:
                participante_id = item.pop('id', None)
                if participante_id:
                    Participante(id=participante_id, grupo=instance, **item).save()
                else:
                    Participante.objects.create(grupo=instance, **item)
        return instance


def validar_nombres_participantes(participantes, grupo=None):
    """Rechaza repetidos en la lista y personas de otro grupo (`grupo` es el que se edita)."""
    nombres = {
        normalizar_nombre(item['nombres'], item['apellidos']):
            f"{item['nombres'].strip()} {item['apellidos'].strip()}"
        for item in participantes
    }
    if len(nombres) != len(participantes):
        raise serializers.ValidationError('No repitas participantes dentro del mismo grupo.')

    otros = Participante.objects.filter(clave__in=nombres)
    if grupo:
        otros = otros.exclude(grupo=grupo)
    repetidos = [nombres[clave] for clave in otros.values_list('clave', flat=True)]
    if repetidos:
        verbo = 'hace' if len(repetidos) == 1 else 'hacen'
        raise serializers.ValidationError(f"{', '.join(sorted(repetidos))} ya {verbo} parte de otro grupo.")
