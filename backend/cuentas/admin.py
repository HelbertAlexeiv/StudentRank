from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import AdminUserCreationForm, UserChangeForm

from .models import Grupo, Participante, Usuario, normalizar_correo


class CorreoMixin:
    def clean_email(self):
        # Se normaliza antes de validar para detectar repetidos con otras mayúsculas.
        return normalizar_correo(self.cleaned_data['email'])


class CrearUsuarioForm(CorreoMixin, AdminUserCreationForm):
    class Meta:
        model = Usuario
        fields = ['email', 'rol']


class EditarUsuarioForm(CorreoMixin, UserChangeForm):
    class Meta:
        model = Usuario
        fields = '__all__'


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    """El formulario de Django cifra las contraseñas (RNF-03); aquí se entra con correo."""

    add_form = CrearUsuarioForm
    form = EditarUsuarioForm
    list_display = ['email', 'rol', 'is_active']
    list_filter = ['rol', 'is_active']
    search_fields = ['email']
    ordering = ['email']
    fieldsets = [
        (None, {'fields': ['email', 'password', 'rol']}),
        ('Permisos', {'fields': ['is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions']}),
        ('Fechas', {'fields': ['last_login', 'date_joined']}),
    ]
    add_fieldsets = [
        (None, {'fields': ['email', 'rol', 'usable_password', 'password1', 'password2']}),
    ]


admin.site.register(Grupo)
admin.site.register(Participante)
