import secrets

from django.db import models
from django.db.models.functions import Lower

MAX_GRUPOS_POR_CURSO = 15  # RF-11

COLORES_CURSO = (
    ('verde', 'Verde'),
    ('azul', 'Azul'),
    ('violeta', 'Violeta'),
    ('naranja', 'Naranja'),
    ('rojo', 'Rojo'),
)

_ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'  # sin 0/O ni 1/I


def generar_codigo_invitacion():
    return ''.join(secrets.choice(_ALFABETO_CODIGO) for _ in range(8))


class Curso(models.Model):
    """Espacio de una clase en un semestre (RF-08, RF-09)."""

    nombre = models.CharField(max_length=100)
    semestre = models.CharField(max_length=20, help_text='Ej. 2026-1')
    descripcion = models.TextField(blank=True)
    color = models.CharField(max_length=10, choices=COLORES_CURSO, default='verde')
    codigo_invitacion = models.CharField(
        max_length=8,
        unique=True,
        default=generar_codigo_invitacion,
    )
    codigo_activo = models.BooleanField(default=True)
    archivado = models.BooleanField(default=False)
    grupos = models.ManyToManyField(
        'cuentas.Grupo',
        through='InscripcionCurso',
        related_name='cursos',
    )
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'curso'
        verbose_name_plural = 'cursos'
        ordering = ['-semestre', 'nombre']
        constraints = [
            models.UniqueConstraint(
                Lower('nombre'),
                Lower('semestre'),
                name='curso_nombre_semestre_unico',
            ),
        ]

    def __str__(self):
        return f'{self.nombre} ({self.semestre})'

    def regenerar_codigo(self):
        self.codigo_invitacion = generar_codigo_invitacion()

    @property
    def esta_lleno(self):
        return self.inscripciones.count() >= MAX_GRUPOS_POR_CURSO

    @property
    def acepta_inscripciones(self):
        return self.codigo_activo and not self.archivado and not self.esta_lleno


class InscripcionCurso(models.Model):
    """Pertenencia de un grupo a un curso (RF-10, RF-12)."""

    curso = models.ForeignKey(Curso, on_delete=models.CASCADE, related_name='inscripciones')
    grupo = models.ForeignKey(
        'cuentas.Grupo',
        on_delete=models.CASCADE,
        related_name='inscripciones',
    )
    inscrito_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'inscripción a curso'
        verbose_name_plural = 'inscripciones a cursos'
        constraints = [
            models.UniqueConstraint(fields=['curso', 'grupo'], name='inscripcion_unica'),
        ]

    def __str__(self):
        return f'{self.grupo} en {self.curso}'
