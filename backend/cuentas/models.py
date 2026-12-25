import unicodedata

from django.conf import settings
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models.functions import Lower


def normalizar_correo(correo):
    return correo.strip().lower()


def normalizar_nombre(nombres, apellidos):
    """Clave para saber si dos participantes son la misma persona.

    Ignora mayúsculas, tildes (la ñ se iguala a n) y espacios sobrantes.
    """
    def limpiar(texto):
        descompuesto = unicodedata.normalize('NFKD', texto)
        sin_tildes = ''.join(c for c in descompuesto if not unicodedata.combining(c))
        return ' '.join(sin_tildes.casefold().split())

    return f'{limpiar(nombres)}|{limpiar(apellidos)}'


class UsuarioManager(BaseUserManager):
    """Manager para un usuario que inicia sesión con correo en vez de username."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError('El correo es obligatorio.')
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def get_by_natural_key(self, username):
        """El inicio de sesión no distingue mayúsculas en el correo."""
        return super().get_by_natural_key(normalizar_correo(username))

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault('rol', Usuario.Rol.GRUPO)
        extra_fields.setdefault('is_staff', False)
        extra_fields.setdefault('is_superuser', False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        """La cuenta única del profesor (RF-07) se crea con createsuperuser."""
        extra_fields.setdefault('rol', Usuario.Rol.PROFESOR)
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        if extra_fields.get('rol') != Usuario.Rol.PROFESOR:
            raise ValueError('El superusuario debe tener rol PROFESOR.')
        return self._create_user(email, password, **extra_fields)


class Usuario(AbstractUser):
    """Cuenta de acceso. Solo hay dos roles: Profesor (uno solo) y Grupo (RF-06, RF-07)."""

    class Rol(models.TextChoices):
        PROFESOR = 'PROFESOR', 'Profesor'
        GRUPO = 'GRUPO', 'Grupo'

    username = None
    email = models.EmailField('correo', unique=True)
    rol = models.CharField(max_length=10, choices=Rol.choices, default=Rol.GRUPO)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    objects = UsuarioManager()

    class Meta:
        verbose_name = 'usuario'
        verbose_name_plural = 'usuarios'
        constraints = [
            models.UniqueConstraint(
                fields=['rol'],
                condition=models.Q(rol='PROFESOR'),
                name='un_solo_profesor',
            ),
        ]

    def __str__(self):
        return self.email

    def save(self, *args, **kwargs):
        self.email = normalizar_correo(self.email)
        super().save(*args, **kwargs)

    @property
    def es_profesor(self):
        return self.rol == self.Rol.PROFESOR

    @property
    def es_grupo(self):
        return self.rol == self.Rol.GRUPO


class Grupo(models.Model):
    """Equipo de estudiantes; su cuenta de acceso es un Usuario con rol GRUPO (RF-01, RF-02)."""

    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='grupo',
    )
    nombre = models.CharField(max_length=100)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'grupo'
        verbose_name_plural = 'grupos'
        ordering = ['nombre']
        constraints = [
            # RF-03: nombre único en toda la plataforma, sin distinguir mayúsculas.
            models.UniqueConstraint(Lower('nombre'), name='grupo_nombre_unico'),
        ]

    def __str__(self):
        return self.nombre


class Participante(models.Model):
    """Estudiante de un grupo; no tiene usuario propio (RF-02, RF-04)."""

    grupo = models.ForeignKey(Grupo, on_delete=models.CASCADE, related_name='participantes')
    nombres = models.CharField(max_length=100)
    apellidos = models.CharField(max_length=100)
    # La calcula save(); bulk_create y QuerySet.update la dejarían vacía o vieja.
    clave = models.TextField(editable=False)

    class Meta:
        verbose_name = 'participante'
        verbose_name_plural = 'participantes'
        ordering = ['apellidos', 'nombres']
        constraints = [
            # Una persona solo puede estar en un grupo (RF-03). Se comprueba al cerrar
            # la transacción para poder intercambiar nombres en una misma edición.
            models.UniqueConstraint(
                fields=['clave'],
                name='participante_unico',
                deferrable=models.Deferrable.DEFERRED,
            ),
        ]

    def __str__(self):
        return self.nombre_completo

    def clean(self):
        clave = normalizar_nombre(self.nombres, self.apellidos)
        if Participante.objects.filter(clave=clave).exclude(pk=self.pk).exists():
            raise ValidationError('Este participante ya está registrado en un grupo.')

    def save(self, *args, **kwargs):
        self.clave = normalizar_nombre(self.nombres, self.apellidos)
        if kwargs.get('update_fields') is not None:
            kwargs['update_fields'] = {*kwargs['update_fields'], 'clave'}
        super().save(*args, **kwargs)

    @property
    def nombre_completo(self):
        return f'{self.nombres} {self.apellidos}'
