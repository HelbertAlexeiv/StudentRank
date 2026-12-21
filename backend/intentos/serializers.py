from rest_framework import serializers

from .models import Intento, Respuesta, RespuestaElemento


class RespuestaElementoSerializer(serializers.ModelSerializer):
    opciones = serializers.PrimaryKeyRelatedField(many=True, read_only=True)
    opciones_texto = serializers.SerializerMethodField()
    campo_tipo = serializers.CharField(source='campo.tipo', read_only=True)

    class Meta:
        model = RespuestaElemento
        fields = [
            'id', 'campo', 'campo_tipo', 'valor_numerico', 'texto', 'opciones',
            'opciones_texto',
            'es_correcta', 'puntaje',
        ]

    def get_opciones_texto(self, instance):
        return list(instance.opciones.values_list('texto', flat=True))

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.es_grupo:
            data.pop('es_correcta', None)
            data.pop('puntaje', None)
        return data


class RespuestaSerializer(serializers.ModelSerializer):
    elementos = RespuestaElementoSerializer(many=True, read_only=True)
    enunciado = serializers.CharField(source='pregunta.enunciado', read_only=True)
    puntaje_maximo = serializers.DecimalField(
        source='pregunta.puntaje', max_digits=5, decimal_places=2, read_only=True
    )

    class Meta:
        model = Respuesta
        fields = [
            'id', 'pregunta', 'enunciado', 'puntaje_maximo', 'puntaje',
            'puntaje_manual', 'comentario', 'elementos',
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        publicado = instance.intento.reto_curso.ranking_publicado
        if request and request.user.is_authenticated and request.user.es_grupo and not publicado:
            data.pop('puntaje', None)
            data.pop('puntaje_manual', None)
            data.pop('comentario', None)
        return data


class IntentoSerializer(serializers.ModelSerializer):
    respuestas = RespuestaSerializer(many=True, read_only=True)
    fecha_limite = serializers.DateTimeField(read_only=True)
    titulo_reto = serializers.CharField(source='reto_curso.reto.titulo', read_only=True)

    class Meta:
        model = Intento
        fields = [
            'id', 'reto_curso', 'grupo', 'titulo_reto', 'iniciado_en',
            'enviado_en', 'envio_automatico', 'puntaje', 'fecha_limite',
            'respuestas',
        ]
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if (
            request
            and request.user.is_authenticated
            and request.user.es_grupo
            and not instance.reto_curso.ranking_publicado
        ):
            data.pop('puntaje', None)
        return data


class GuardarRespuestaSerializer(serializers.Serializer):
    pregunta = serializers.IntegerField()
    elementos = serializers.ListField(child=serializers.DictField(), allow_empty=True)
