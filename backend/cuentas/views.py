import logging

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.conf import settings
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.permissions import EsGrupo, EsProfesor
from .models import Grupo
from .serializers import (
    GrupoAdminSerializer,
    GrupoSerializer,
    RegistroGrupoSerializer,
    UsuarioSerializer,
)

Usuario = get_user_model()
logger = logging.getLogger(__name__)


class RegistroAPIView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegistroGrupoSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = serializer.save()
        return Response(UsuarioSerializer(usuario).data, status=status.HTTP_201_CREATED)


class UsuarioActualAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UsuarioSerializer(request.user).data)


class GrupoPerfilAPIView(generics.RetrieveUpdateAPIView):
    permission_classes = [EsGrupo]
    serializer_class = GrupoSerializer

    def get_object(self):
        return self.request.user.grupo


class GruposAPIView(generics.ListCreateAPIView):
    permission_classes = [EsProfesor]
    queryset = Grupo.objects.select_related('usuario').prefetch_related('participantes')

    def get_serializer_class(self):
        return GrupoAdminSerializer


class GrupoDetalleAPIView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [EsProfesor]
    queryset = Grupo.objects.select_related('usuario').prefetch_related('participantes')
    serializer_class = GrupoAdminSerializer

    def perform_destroy(self, instance):
        if instance.intentos.exists():
            from rest_framework.exceptions import ValidationError

            raise ValidationError('No puedes eliminar un grupo con intentos registrados.')
        # Borrar el usuario arrastra el grupo; al revés, la cuenta quedaría huérfana.
        instance.usuario.delete()


class SolicitarRestablecimientoAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '')
        if not isinstance(email, str):
            return Response({'email': ['Ingresa un correo válido.']}, status=400)
        email = email.strip()
        usuario = Usuario.objects.filter(email__iexact=email, is_active=True).first()
        if usuario:
            uid = urlsafe_base64_encode(force_bytes(usuario.pk))
            token = default_token_generator.make_token(usuario)
            frontend_url = settings.FRONTEND_URL.rstrip('/')
            url = f'{frontend_url}/reset-password/{uid}/{token}'
            try:
                send_mail(
                    'Restablece tu contraseña de StudentRank',
                    f'Para crear una nueva contraseña, visita este enlace: {url}',
                    None,
                    [usuario.email],
                    fail_silently=False,
                )
            except Exception:
                # Un 500 solo para correos registrados revelaría cuáles existen.
                logger.exception('No se pudo enviar el correo de recuperación.')
        return Response({
            'detail': 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.'
        })


class ConfirmarRestablecimientoAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        uid = request.data.get('uid', '')
        token = request.data.get('token', '')
        password = request.data.get('password', '')
        if not all(isinstance(valor, str) for valor in (uid, token, password)):
            return Response({'detail': 'El enlace o la contraseña no son válidos.'}, status=400)
        try:
            usuario_id = force_str(urlsafe_base64_decode(uid))
            usuario = Usuario.objects.get(pk=usuario_id, is_active=True)
        except (ValueError, TypeError, OverflowError, Usuario.DoesNotExist):
            usuario = None
        if not usuario or not default_token_generator.check_token(usuario, token):
            return Response({'detail': 'El enlace no es válido o ya venció.'}, status=400)
        try:
            from django.contrib.auth.password_validation import validate_password

            validate_password(password, usuario)
        except DjangoValidationError as error:
            from rest_framework import serializers

            raise serializers.ValidationError({'password': error.messages}) from error
        usuario.set_password(password)
        usuario.save(update_fields=['password'])
        return Response({'detail': 'La contraseña se actualizó correctamente.'})
