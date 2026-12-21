from datetime import timedelta

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class Reto(models.Model):
    """Formulario con ventana de fechas, duración máxima y puntaje total (RF-14..RF-19)."""

    class Estado(models.TextChoices):
        BORRADOR = 'BORRADOR', 'Borrador'
        PROGRAMADO = 'PROGRAMADO', 'Programado'
        ABIERTO = 'ABIERTO', 'Abierto'
        CERRADO = 'CERRADO', 'Cerrado'
        CALIFICADO = 'CALIFICADO', 'Calificado'
        RANKING_PUBLICADO = 'RANKING_PUBLICADO', 'Ranking publicado'

    titulo = models.CharField(max_length=200)
    instrucciones = models.TextField(blank=True)
    fecha_inicio = models.DateTimeField()
    fecha_fin = models.DateTimeField()
    duracion_maxima = models.DurationField(help_text='Duración máxima del intento (RF-15).')
    puntaje_total = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(100)],
        help_text='Entre 1 y 100 (RF-23).',
    )
    publicado = models.BooleanField(
        default=False,
        help_text='Si es falso, el reto está en borrador y los grupos no lo ven.',
    )
    reto_origen = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='copias',
        help_text='Reto del que se copió este (RF-14, RF-16).',
    )
    cursos = models.ManyToManyField(
        'cursos.Curso',
        through='RetoCurso',
        related_name='retos',
    )
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'reto'
        verbose_name_plural = 'retos'
        ordering = ['-fecha_inicio']
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fecha_fin__gt=models.F('fecha_inicio')),
                name='reto_fin_despues_de_inicio',
            ),
            models.CheckConstraint(
                condition=models.Q(duracion_maxima__gt=timedelta(0)),
                name='reto_duracion_positiva',
            ),
            models.CheckConstraint(
                condition=models.Q(puntaje_total__gte=1, puntaje_total__lte=100),
                name='reto_puntaje_total_1_a_100',
            ),
        ]

    def __str__(self):
        return self.titulo

    @property
    def estado_por_fechas(self):
        """Borrador, programado, abierto o cerrado.

        Calificado y ranking publicado dependen de cada curso (RetoCurso) y de sus
        intentos, así que se calculan fuera del modelo.
        """
        if not self.publicado:
            return self.Estado.BORRADOR
        ahora = timezone.now()
        if ahora < self.fecha_inicio:
            return self.Estado.PROGRAMADO
        if ahora < self.fecha_fin:
            return self.Estado.ABIERTO
        return self.Estado.CERRADO


class RetoCurso(models.Model):
    """Asignación de un reto a un curso; cada una tiene su propio ranking (RF-16, RF-37, RF-38)."""

    reto = models.ForeignKey(Reto, on_delete=models.CASCADE, related_name='asignaciones')
    curso = models.ForeignKey(
        'cursos.Curso',
        on_delete=models.CASCADE,
        related_name='asignaciones_retos',
    )
    ranking_publicado = models.BooleanField(default=False)
    ranking_publicado_en = models.DateTimeField(null=True, blank=True)
    revision_publicada = models.BooleanField(default=False)

    class Meta:
        verbose_name = 'reto asignado a curso'
        verbose_name_plural = 'retos asignados a cursos'
        constraints = [
            models.UniqueConstraint(fields=['reto', 'curso'], name='reto_curso_unico'),
        ]

    def __str__(self):
        return f'{self.reto} — {self.curso}'


class Pregunta(models.Model):
    """Pregunta de un reto, armada de forma visual en el frontend (RF-20..RF-24).

    Tiene un enunciado y uno o varios campos de respuesta, que se muestran en el
    orden indicado por `CampoRespuesta.orden`.
    """

    reto = models.ForeignKey(Reto, on_delete=models.CASCADE, related_name='preguntas')
    orden = models.PositiveSmallIntegerField()
    enunciado = models.TextField()
    puntaje = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        help_text='Parte del puntaje total del reto asignada a esta pregunta (RF-23).',
    )

    class Meta:
        verbose_name = 'pregunta'
        verbose_name_plural = 'preguntas'
        ordering = ['reto', 'orden']
        constraints = [
            models.UniqueConstraint(fields=['reto', 'orden'], name='pregunta_orden_unico'),
            models.CheckConstraint(
                condition=models.Q(puntaje__gte=0),
                name='pregunta_puntaje_no_negativo',
            ),
        ]

    def __str__(self):
        return f'{self.reto} — P{self.orden}'


class CampoRespuesta(models.Model):
    """Campo donde el grupo responde, dentro de una pregunta (RF-21, RF-22).

    El puntaje de la pregunta se reparte entre sus campos según `peso`.
    """

    class Tipo(models.TextChoices):
        NUMERICA = 'NUMERICA', 'Numérica con tolerancia'
        SELECCION_UNICA = 'SELECCION_UNICA', 'Selección única'
        SELECCION_MULTIPLE = 'SELECCION_MULTIPLE', 'Selección múltiple'
        ABIERTA = 'ABIERTA', 'Abierta (calificación manual)'

    pregunta = models.ForeignKey(Pregunta, on_delete=models.CASCADE, related_name='campos')
    orden = models.PositiveSmallIntegerField(help_text='Posición del campo dentro de la pregunta.')
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    peso = models.PositiveSmallIntegerField(default=1)
    respuesta_numerica = models.DecimalField(
        max_digits=20,
        decimal_places=6,
        null=True,
        blank=True,
    )
    tolerancia = models.DecimalField(
        max_digits=20,
        decimal_places=6,
        default=0,
        validators=[MinValueValidator(0)],
        help_text='Margen absoluto aceptado alrededor de la respuesta numérica.',
    )

    class Meta:
        verbose_name = 'campo de respuesta'
        verbose_name_plural = 'campos de respuesta'
        ordering = ['pregunta', 'orden']
        constraints = [
            models.UniqueConstraint(fields=['pregunta', 'orden'], name='campo_orden_unico'),
            models.CheckConstraint(
                condition=~models.Q(tipo='NUMERICA') | models.Q(respuesta_numerica__isnull=False),
                name='campo_numerico_con_respuesta',
            ),
            models.CheckConstraint(
                condition=models.Q(tolerancia__gte=0),
                name='campo_tolerancia_no_negativa',
            ),
            models.CheckConstraint(
                condition=models.Q(peso__gte=1),
                name='campo_peso_positivo',
            ),
        ]

    def __str__(self):
        return f'{self.pregunta} — campo {self.orden} ({self.get_tipo_display()})'

    @property
    def es_automatico(self):
        return self.tipo != self.Tipo.ABIERTA


class OpcionRespuesta(models.Model):
    """Opción de un campo de selección única o múltiple (RF-21)."""

    campo = models.ForeignKey(CampoRespuesta, on_delete=models.CASCADE, related_name='opciones')
    orden = models.PositiveSmallIntegerField()
    texto = models.CharField(max_length=500)
    es_correcta = models.BooleanField(default=False)

    class Meta:
        verbose_name = 'opción de respuesta'
        verbose_name_plural = 'opciones de respuesta'
        ordering = ['campo', 'orden']
        constraints = [
            models.UniqueConstraint(fields=['campo', 'orden'], name='opcion_orden_unico'),
        ]

    def __str__(self):
        return self.texto
