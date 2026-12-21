import re

from django.core import mail
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Grupo, Usuario
from cursos.models import Curso, InscripcionCurso


class AutenticacionApiTests(APITestCase):
    def test_registra_grupo_y_permite_iniciar_sesion_con_correo(self):
        respuesta = self.client.post('/api/auth/registro/', {
            'email': 'equipo@example.com',
            'password': 'Strong-team-password-93!',
            'nombre': 'Equipo Verde',
            'participantes': [{'nombres': 'Ana María', 'apellidos': 'Pérez Ruiz'}],
        }, format='json')

        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.data['rol'], Usuario.Rol.GRUPO)
        self.assertEqual(respuesta.data['grupo']['nombre'], 'Equipo Verde')
        self.assertEqual(Grupo.objects.get().participantes.count(), 1)

        login = self.client.post('/api/auth/login/', {
            'email': 'equipo@example.com',
            'password': 'Strong-team-password-93!',
        }, format='json')

        self.assertEqual(login.status_code, 200)
        self.assertIn('access', login.data)
        self.assertIn('refresh', login.data)

    def test_nombre_de_grupo_duplicado_no_crea_una_cuenta(self):
        self.client.post('/api/auth/registro/', {
            'email': 'primero@example.com',
            'password': 'Strong-team-password-93!',
            'nombre': 'Equipo Verde',
            'participantes': [{'nombres': 'Ana', 'apellidos': 'Pérez'}],
        }, format='json')

        respuesta = self.client.post('/api/auth/registro/', {
            'email': 'segundo@example.com',
            'password': 'Strong-team-password-94!',
            'nombre': 'equipo verde',
            'participantes': [{'nombres': 'Luis', 'apellidos': 'Díaz'}],
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(Usuario.objects.count(), 1)

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        FRONTEND_URL='http://localhost:5173',
    )
    def test_recuperacion_envia_enlace_y_actualiza_contrasena(self):
        usuario = Usuario.objects.create_user(
            email='recuperar@example.com',
            password='Old-strong-password-93!',
        )
        Grupo.objects.create(usuario=usuario, nombre='Grupo Recuperación')

        respuesta = self.client.post('/api/auth/password-reset/', {
            'email': usuario.email,
        }, format='json')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        enlace = re.search(r'/reset-password/([^/\s]+)/([^/\s]+)', mail.outbox[0].body)
        self.assertIsNotNone(enlace)

        confirmado = self.client.post('/api/auth/password-reset/confirm/', {
            'uid': enlace.group(1),
            'token': enlace.group(2),
            'password': 'New-strong-password-94!',
        }, format='json')

        self.assertEqual(confirmado.status_code, 200)
        usuario.refresh_from_db()
        self.assertTrue(usuario.check_password('New-strong-password-94!'))


class GruposAdminApiTests(APITestCase):
    def setUp(self):
        self.docente = Usuario.objects.create_superuser(
            email='docente-grupos@example.com',
            password='Strong-teacher-password-93!',
        )
        self.usuario_grupo = Usuario.objects.create_user(
            email='grupo-admin@example.com',
            password='Strong-group-password-93!',
        )
        self.grupo = Grupo.objects.create(usuario=self.usuario_grupo, nombre='Equipo Azul')
        self.grupo.participantes.create(nombres='Ana', apellidos='Pérez')
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        self.client.force_authenticate(self.docente)

    def test_lista_grupos_devuelve_id_correo_y_participantes(self):
        respuesta = self.client.get('/api/grupos/')

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data[0]['id'], self.grupo.id)
        self.assertEqual(respuesta.data[0]['email'], self.usuario_grupo.email)
        self.assertEqual(respuesta.data[0]['participantes'][0]['nombres'], 'Ana')

    def test_creacion_devuelve_la_misma_estructura_que_la_lista(self):
        respuesta = self.client.post('/api/grupos/', {
            'nombre': 'Equipo Verde',
            'email': 'grupo-nuevo@example.com',
            'password': 'Strong-new-group-password-93!',
            'participantes': [{'nombres': 'Luis', 'apellidos': 'Díaz'}],
        }, format='json')

        self.assertEqual(respuesta.status_code, 201)
        self.assertIsNotNone(respuesta.data['id'])
        self.assertEqual(respuesta.data['email'], 'grupo-nuevo@example.com')
        self.assertEqual(respuesta.data['participantes'][0]['nombres'], 'Luis')

    def test_crear_grupo_lo_inscribe_en_el_curso_seleccionado(self):
        respuesta = self.client.post('/api/grupos/', {
            'nombre': 'Equipo Verde',
            'email': 'grupo-curso@example.com',
            'password': 'Strong-new-group-password-93!',
            'curso': self.curso.id,
            'participantes': [{'nombres': 'Luis', 'apellidos': 'Díaz'}],
        }, format='json')

        self.assertEqual(respuesta.status_code, 201)
        self.assertTrue(InscripcionCurso.objects.filter(
            curso=self.curso,
            grupo_id=respuesta.data['id'],
        ).exists())

    def test_no_permite_repetir_un_participante_en_el_grupo(self):
        respuesta = self.client.post('/api/grupos/', {
            'nombre': 'Equipo Repetido',
            'email': 'grupo-repetido@example.com',
            'password': 'Strong-new-group-password-93!',
            'participantes': [
                {'nombres': 'Ana', 'apellidos': 'Pérez'},
                {'nombres': 'ana', 'apellidos': 'pÉrez'},
            ],
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('No repitas participantes', str(respuesta.data))
