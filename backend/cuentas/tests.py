import re

from unittest.mock import patch

from django.core import mail
from django.db import IntegrityError, connection, transaction
from django.test import override_settings
from rest_framework.test import APITestCase, APITransactionTestCase

from .models import Grupo, Participante, Usuario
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


class RegistroGrupoApiTests(APITestCase):
    """RF-01: registro de la cuenta del grupo."""

    def datos(self, **cambios):
        return {
            'email': 'equipo@example.com',
            'password': 'Strong-team-password-93!',
            'nombre': 'Equipo Verde',
            'participantes': [{'nombres': 'Ana', 'apellidos': 'Pérez'}],
            **cambios,
        }

    def registrar(self, **cambios):
        return self.client.post('/api/auth/registro/', self.datos(**cambios), format='json')

    def assert_rechazado(self, respuesta, campo):
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn(campo, respuesta.data)
        self.assertFalse(Usuario.objects.exists())
        self.assertFalse(Grupo.objects.exists())

    def test_correo_se_guarda_en_minusculas_y_el_login_no_distingue_mayusculas(self):
        respuesta = self.registrar(email='Ana.Perez@Example.COM')

        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(Usuario.objects.get().email, 'ana.perez@example.com')
        for correo in ('ana.perez@example.com', 'ANA.PEREZ@EXAMPLE.COM', 'Ana.Perez@Example.com'):
            login = self.client.post('/api/auth/login/', {
                'email': correo,
                'password': 'Strong-team-password-93!',
            }, format='json')
            self.assertEqual(login.status_code, 200, correo)

    def test_correo_repetido_con_otras_mayusculas_no_crea_nada(self):
        self.registrar()

        respuesta = self.registrar(email='EQUIPO@example.com', nombre='Otro equipo')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('email', respuesta.data)
        self.assertEqual(Usuario.objects.count(), 1)
        self.assertEqual(Grupo.objects.count(), 1)

    def test_rechaza_contrasena_debil(self):
        self.assert_rechazado(self.registrar(password='12345678'), 'password')

    def test_rechaza_campos_faltantes_o_en_blanco(self):
        for campo, en_blanco in (('nombre', '   '), ('email', ''), ('password', ''), ('participantes', [])):
            with self.subTest(campo=campo, caso='en blanco'):
                self.assert_rechazado(self.registrar(**{campo: en_blanco}), campo)
            with self.subTest(campo=campo, caso='faltante'):
                datos = self.datos()
                del datos[campo]
                respuesta = self.client.post('/api/auth/registro/', datos, format='json')
                self.assert_rechazado(respuesta, campo)

    def test_el_registro_siempre_crea_un_grupo(self):
        """RF-07: no hay autorregistro de profesores."""
        respuesta = self.registrar(rol=Usuario.Rol.PROFESOR, is_staff=True, is_superuser=True)

        usuario = Usuario.objects.get()
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(usuario.rol, Usuario.Rol.GRUPO)
        self.assertFalse(usuario.is_staff)
        self.assertFalse(usuario.is_superuser)

    def test_la_contrasena_se_guarda_cifrada(self):
        """RNF-03."""
        respuesta = self.registrar()

        usuario = Usuario.objects.get()
        self.assertNotIn('password', respuesta.data)
        self.assertNotEqual(usuario.password, 'Strong-team-password-93!')
        self.assertTrue(usuario.check_password('Strong-team-password-93!'))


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

    def test_eliminar_grupo_elimina_tambien_su_cuenta(self):
        respuesta = self.client.delete(f'/api/grupos/{self.grupo.id}/')

        self.assertEqual(respuesta.status_code, 204)
        self.assertFalse(Grupo.objects.exists())
        self.assertFalse(Usuario.objects.filter(id=self.usuario_grupo.id).exists())

    def test_patch_con_participante_incompleto_responde_400(self):
        rutas = (
            (self.docente, f'/api/grupos/{self.grupo.id}/'),
            (self.usuario_grupo, '/api/grupo/perfil/'),
        )
        for usuario, ruta in rutas:
            self.client.force_authenticate(usuario)
            for incompleto in ({'nombres': 'Luis'}, {'apellidos': 'Díaz'}):
                with self.subTest(ruta=ruta, participante=incompleto):
                    respuesta = self.client.patch(ruta, {'participantes': [incompleto]}, format='json')

                    self.assertEqual(respuesta.status_code, 400)
                    self.assertIn('participantes', respuesta.data)
                    self.assertEqual(self.grupo.participantes.get().nombres, 'Ana')

    def test_perfil_rechaza_el_nombre_de_otro_grupo(self):
        otro = Usuario.objects.create_user(email='otro@example.com', password='x')
        Grupo.objects.create(usuario=otro, nombre='Ocupado')
        self.client.force_authenticate(self.usuario_grupo)

        respuesta = self.client.patch('/api/grupo/perfil/', {'nombre': ' ocupado '}, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('nombre', respuesta.data)

        # Cambiar solo las mayúsculas del nombre propio sí se permite.
        propio = self.client.patch('/api/grupo/perfil/', {'nombre': 'EQUIPO AZUL'}, format='json')
        self.assertEqual(propio.status_code, 200)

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


class ParticipanteUnicoApiTests(APITestCase):
    """Una persona solo puede estar en un grupo (RF-02, RF-03, RF-04, RF-12)."""

    def setUp(self):
        self.docente = Usuario.objects.create_superuser('docente@example.com', 'x')
        self.azul = self.crear_grupo('Azul', ('José', 'Pérez Ruiz'), ('Ana', 'Díaz'))
        self.verde = self.crear_grupo('Verde', ('Luis', 'Gómez'))

    def crear_grupo(self, nombre, *personas):
        usuario = Usuario.objects.create_user(f'{nombre.lower()}@example.com', 'x')
        grupo = Grupo.objects.create(usuario=usuario, nombre=nombre)
        for nombres, apellidos in personas:
            grupo.participantes.create(nombres=nombres, apellidos=apellidos)
        return grupo

    def lista(self, grupo):
        return list(grupo.participantes.values('id', 'nombres', 'apellidos'))

    def assert_rechazado(self, respuesta):
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('ya hace parte de otro grupo', str(respuesta.data['participantes']))

    def test_registro_y_alta_rechazan_a_quien_ya_esta_en_otro_grupo(self):
        datos = {
            'email': 'rojo@example.com',
            'password': 'Strong-team-password-93!',
            'nombre': 'Rojo',
            'participantes': [{'nombres': '  JOSE ', 'apellidos': 'perez    ruiz'}],
        }
        self.assert_rechazado(self.client.post('/api/auth/registro/', datos, format='json'))
        self.client.force_authenticate(self.docente)
        self.assert_rechazado(self.client.post('/api/grupos/', datos, format='json'))
        self.assertFalse(Grupo.objects.filter(nombre='Rojo').exists())
        self.assertFalse(Usuario.objects.filter(email='rojo@example.com').exists())

    def test_edicion_rechaza_a_quien_ya_esta_en_otro_grupo(self):
        participantes = self.lista(self.verde) + [{'nombres': 'jose', 'apellidos': 'Perez Ruiz'}]
        rutas = (
            (self.verde.usuario, '/api/grupo/perfil/'),
            (self.docente, f'/api/grupos/{self.verde.id}/'),
        )
        for usuario, ruta in rutas:
            with self.subTest(ruta=ruta):
                self.client.force_authenticate(usuario)
                self.assert_rechazado(
                    self.client.patch(ruta, {'participantes': participantes}, format='json')
                )
                self.assertEqual(self.verde.participantes.count(), 1)

    def test_permite_conservar_e_intercambiar_los_nombres_propios(self):
        self.client.force_authenticate(self.azul.usuario)
        primero, segundo = self.lista(self.azul)
        intercambiados = [{**segundo, 'id': primero['id']}, {**primero, 'id': segundo['id']}]

        for participantes in ([primero, segundo], intercambiados):
            respuesta = self.client.patch(
                '/api/grupo/perfil/', {'participantes': participantes}, format='json'
            )
            self.assertEqual(respuesta.status_code, 200)
        connection.check_constraints()

    def test_al_quitar_un_participante_su_nombre_queda_libre(self):
        self.azul.participantes.get(nombres='Ana').delete()

        self.verde.participantes.create(nombres='Ana', apellidos='Díaz')
        connection.check_constraints()

    def test_al_editar_un_nombre_cambia_la_clave(self):
        self.client.force_authenticate(self.verde.usuario)
        participante = self.lista(self.verde)[0]

        self.client.patch(
            '/api/grupo/perfil/',
            {'participantes': [{**participante, 'nombres': 'Mario'}]},
            format='json',
        )

        self.assertEqual(self.verde.participantes.get().clave, 'mario|gomez')

    def test_la_base_de_datos_rechaza_el_repetido(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.verde.participantes.create(nombres='Jose', apellidos='Perez Ruiz')
            connection.check_constraints()


class ParticipanteUnicoSimultaneoTests(APITransactionTestCase):
    def test_si_la_validacion_no_lo_detecta_responde_400(self):
        datos = {
            'email': 'uno@example.com',
            'password': 'Strong-team-password-93!',
            'nombre': 'Uno',
            'participantes': [{'nombres': 'Ana', 'apellidos': 'Pérez'}],
        }
        self.client.post('/api/auth/registro/', datos, format='json')

        # Simula la carrera: la otra cuenta aún no existía al validar.
        with patch('cuentas.serializers.validar_nombres_participantes'):
            respuesta = self.client.post(
                '/api/auth/registro/',
                {**datos, 'email': 'dos@example.com', 'nombre': 'Dos'},
                format='json',
            )

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('participantes', respuesta.data)
        self.assertEqual(Participante.objects.count(), 1)
        self.assertEqual(Usuario.objects.count(), 1)
