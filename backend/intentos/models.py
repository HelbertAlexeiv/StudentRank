from django.db import models
from django.utils import timezone


class Intento(models.Model):
    """Única resolución de un reto por parte de un grupo en un curso (RF-26..RF-32)."""

    reto_curso = models.ForeignKey(
        'retos.RetoCurso',
        on_delete=models.CASCADE,
        related_name='intentos',
    )
    grupo = models.ForeignKey(
        'cuentas.Grupo',
        on_delete=models.CASCADE,
        related_name='intentos',
    )
    iniciado_en = models.DateTimeField(default=timezone.now, editable=False)
    reabierto_en = models.DateTimeField(
        null=True,
        blank=True,
        help_text='Hora del servidor en que el docente reabrió el intento.',
    )
    enviado_en = models.DateTimeField(
        null=True,
        blank=True,
        help_text='Hora del servidor; criterio de desempate del ranking (RF-32).',
    )
    envio_automatico = models.BooleanField(
        default=False,
        help_text='Se envió solo al agotarse el tiempo (RF-31).',
    )
    puntaje = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text='Suma de los puntajes de sus respuestas.',
    )

    class Meta:
        verbose_name = 'intento'
        verbose_name_plural = 'intentos'
        constraints = [
            # RF-27: un único intento por grupo y reto en cada curso.
            models.UniqueConstraint(fields=['reto_curso', 'grupo'], name='intento_unico'),
            models.CheckConstraint(
                condition=models.Q(enviado_en__isnull=True)
                | models.Q(enviado_en__gte=models.F('iniciado_en')),
                name='intento_envio_despues_de_inicio',
            ),
        ]

    def __str__(self):
        return f'{self.grupo} — {self.reto_curso}'

    @property
    def enviado(self):
        return self.enviado_en is not None

    @property
    def fecha_limite(self):
        """Lo que ocurra primero: fin de la duración máxima o cierre del reto (RF-29)."""
        reto = self.reto_curso.reto
        inicio_vigente = self.reabierto_en or self.iniciado_en
        return min(inicio_vigente + reto.duracion_maxima, reto.fecha_fin)


class Respuesta(models.Model):
    """Respuesta de un intento a una pregunta, con su puntaje y comentario (RF-33..RF-35, RF-43)."""

    intento = models.ForeignKey(Intento, on_delete=models.CASCADE, related_name='respuestas')
    pregunta = models.ForeignKey(
        'retos.Pregunta',
        on_delete=models.RESTRICT,
        related_name='respuestas',
    )
    puntaje = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text='Nulo mientras falte calificar algún campo abierto.',
    )
    puntaje_manual = models.BooleanField(
        default=False,
        help_text='El profesor corrigió o asignó el puntaje a mano (RF-34, RF-35).',
    )
    comentario = models.TextField(
        blank=True,
        help_text='Solo para preguntas abiertas (RF-43).',
    )
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'respuesta'
        verbose_name_plural = 'respuestas'
        constraints = [
            models.UniqueConstraint(fields=['intento', 'pregunta'], name='respuesta_unica'),
        ]

    def __str__(self):
        return f'{self.intento} — {self.pregunta}'

    @property
    def calificada(self):
        return self.puntaje is not None


class RespuestaElemento(models.Model):
    """Valor que el grupo dio a un CampoRespuesta; se guarda automáticamente (RF-28)."""

    respuesta = models.ForeignKey(Respuesta, on_delete=models.CASCADE, related_name='elementos')
    campo = models.ForeignKey(
        'retos.CampoRespuesta',
        on_delete=models.RESTRICT,
        related_name='respuestas',
    )
    valor_numerico = models.DecimalField(max_digits=20, decimal_places=6, null=True, blank=True)
    texto = models.TextField(blank=True)
    opciones = models.ManyToManyField(
        'retos.OpcionRespuesta',
        blank=True,
        related_name='seleccionada_en',
    )
    es_correcta = models.BooleanField(null=True, blank=True)
    puntaje = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)

    class Meta:
        verbose_name = 'elemento de respuesta'
        verbose_name_plural = 'elementos de respuesta'
        constraints = [
            models.UniqueConstraint(fields=['respuesta', 'campo'], name='respuesta_elemento_unico'),
        ]

    def __str__(self):
        return f'{self.respuesta} — campo {self.campo.orden}'
