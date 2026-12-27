from rest_framework.permissions import BasePermission

from cuentas.models import Usuario


class EsProfesor(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.rol == Usuario.Rol.PROFESOR
        )


class EsGrupo(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.rol == Usuario.Rol.GRUPO
        )
