import re

from datetime import timedelta
from unittest.mock import patch

from django.core import mail
from django.db import IntegrityError, connection, transaction
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase, APITransactionTestCase

from .models import Grupo, Participante, Usuario
from cursos.models import Curso, InscripcionCurso
from intentos.models import Intento
from retos.models import Reto, RetoCurso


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


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class SesionApiTests(APITestCase):
    """RF-05: inicio y cierre de sesión y recuperación de contraseña."""

    PASSWORD = 'Strong-team-password-93!'
    NUEVA = 'New-strong-password-94!'

    def setUp(self):
        self.usuario = Usuario.objects.create_user('equipo@example.com', self.PASSWORD)
        Grupo.objects.create(usuario=self.usuario, nombre='Equipo Verde')

    def entrar(self, email='equipo@example.com', password=PASSWORD):
        return self.client.post('/api/auth/login/', {'email': email, 'password': password}, format='json')

    def renovar(self, refresh):
        return self.client.post('/api/auth/refresh/', {'refresh': refresh}, format='json')

    def consultar_sesion(self, access):
        return self.client.get('/api/auth/me/', HTTP_AUTHORIZATION=f'Bearer {access}')

    def pedir_enlace(self, email='equipo@example.com'):
        return self.client.post('/api/auth/password-reset/', {'email': email}, format='json')

    def restablecer(self):
        uid, token = re.search(r'/reset-password/([^/\s]+)/([^/\s]+)', mail.outbox[-1].body).groups()
        return self.client.post('/api/auth/password-reset/confirm/', {
            'uid': uid, 'token': token, 'password': self.NUEVA,
        }, format='json')

    def test_cerrar_sesion_revoca_el_token_de_renovacion(self):
        tokens = self.entrar().data

        respuesta = self.client.post('/api/auth/logout/', {'refresh': tokens['refresh']}, format='json')

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(self.renovar(tokens['refresh']).status_code, 401)

    def test_restablecer_cierra_las_sesiones_y_gasta_el_enlace(self):
        tokens = self.entrar().data
        self.assertEqual(self.consultar_sesion(tokens['access']).status_code, 200)
        self.pedir_enlace()

        self.assertEqual(self.restablecer().status_code, 200)

        self.assertEqual(self.consultar_sesion(tokens['access']).status_code, 401)
        renovado = self.renovar(tokens['refresh'])
        # Según la versión, se rechaza al renovar o al usar el token renovado.
        if renovado.status_code == 200:
            self.assertEqual(self.consultar_sesion(renovado.data['access']).status_code, 401)
        else:
            self.assertEqual(renovado.status_code, 401)
        self.assertEqual(self.restablecer().status_code, 400)
        self.assertEqual(self.entrar(password=self.NUEVA).status_code, 200)

    def test_el_profesor_inicia_sesion_y_recupera_su_contrasena(self):
        Usuario.objects.create_superuser('docente@example.com', self.PASSWORD)
        self.assertEqual(self.entrar('docente@example.com').status_code, 200)

        self.pedir_enlace('docente@example.com')

        self.assertEqual(self.restablecer().status_code, 200)
        self.assertEqual(self.entrar('docente@example.com', self.NUEVA).status_code, 200)

    def test_credenciales_incorrectas_responden_en_espanol(self):
        respuesta = self.entrar(password='otra')

        self.assertEqual(respuesta.status_code, 401)
        self.assertIn('credenciales', str(respuesta.data['detail']).lower())

    def test_la_recuperacion_no_revela_si_el_correo_existe(self):
        desconocido = self.pedir_enlace('nadie@example.com')
        self.assertEqual(len(mail.outbox), 0)

        with patch('cuentas.views.send_mail', side_effect=OSError), self.assertLogs('cuentas.views', 'ERROR'):
            fallido = self.pedir_enlace()

        self.assertEqual((desconocido.status_code, fallido.status_code), (200, 200))
        self.assertEqual(desconocido.data, fallido.data)


class UsuarioAdminTests(APITestCase):
    """El /admin/ guarda las contraseñas cifradas (RNF-03) y respeta RF-07."""

    def setUp(self):
        self.client.force_login(
            Usuario.objects.create_superuser('docente@example.com', 'Strong-teacher-password-93!')
        )

    def crear(self, **cambios):
        return self.client.post('/admin/cuentas/usuario/add/', {
            'email': 'nuevo@example.com',
            'rol': Usuario.Rol.GRUPO,
            'usable_password': 'true',
            'password1': 'Strong-team-password-93!',
            'password2': 'Strong-team-password-93!',
            **cambios,
        })

    def test_crear_y_cambiar_contrasena_la_guardan_cifrada(self):
        self.assertEqual(self.crear().status_code, 302)
        usuario = Usuario.objects.get(email='nuevo@example.com')
        self.assertTrue(usuario.check_password('Strong-team-password-93!'))

        cambio = self.client.post(f'/admin/cuentas/usuario/{usuario.id}/password/', {
            'usable_password': 'true',
            'password1': 'New-strong-password-94!',
            'password2': 'New-strong-password-94!',
        })

        self.assertEqual(cambio.status_code, 302)
        usuario.refresh_from_db()
        self.assertTrue(usuario.check_password('New-strong-password-94!'))

    def test_el_formulario_de_edicion_no_permite_escribir_la_contrasena(self):
        usuario = Usuario.objects.get()

        respuesta = self.client.get(f'/admin/cuentas/usuario/{usuario.id}/change/')

        self.assertEqual(respuesta.status_code, 200)
        self.assertNotContains(respuesta, 'name="password"')

    def test_rechaza_un_segundo_profesor_y_un_correo_repetido(self):
        for cambios in ({'rol': Usuario.Rol.PROFESOR}, {'email': 'DOCENTE@example.com'}):
            with self.subTest(cambios=cambios):
                self.assertEqual(self.crear(**cambios).status_code, 200)
                self.assertEqual(Usuario.objects.count(), 1)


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


class GruposGestionApiTests(APITestCase):
    """RF-12: el profesor consulta, edita, elimina y retira grupos."""

    def setUp(self):
        self.docente = Usuario.objects.create_superuser(
            email='docente-gestion-grupos@example.com',
            password='Strong-teacher-password-93!',
        )
        self.usuario_grupo = Usuario.objects.create_user(
            email='grupo-gestion@example.com',
            password='Strong-group-password-93!',
        )
        self.grupo = Grupo.objects.create(usuario=self.usuario_grupo, nombre='Equipo Azul')
        self.ana = self.grupo.participantes.create(nombres='Ana', apellidos='Pérez')
        self.luis = self.grupo.participantes.create(nombres='Luis', apellidos='Díaz')
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        InscripcionCurso.objects.create(curso=self.curso, grupo=self.grupo)
        self.url = f'/api/grupos/{self.grupo.id}/'
        self.url_retirar = f'/api/cursos/{self.curso.id}/grupos/{self.grupo.id}/'
        self.client.force_authenticate(self.docente)

    def registrar_intento(self):
        ahora = timezone.now()
        reto = Reto.objects.create(
            titulo='Reto',
            fecha_inicio=ahora,
            fecha_fin=ahora + timedelta(hours=1),
            duracion_maxima=timedelta(minutes=30),
            puntaje_total=10,
        )
        asignacion = RetoCurso.objects.create(reto=reto, curso=self.curso)
        Intento.objects.create(reto_curso=asignacion, grupo=self.grupo)

    def entrar(self, email, password):
        self.client.force_authenticate(None)
        return self.client.post('/api/auth/login/', {'email': email, 'password': password}, format='json')

    def test_consulta_un_grupo(self):
        respuesta = self.client.get(self.url)

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['nombre'], 'Equipo Azul')
        self.assertEqual(respuesta.data['email'], 'grupo-gestion@example.com')
        self.assertEqual(len(respuesta.data['participantes']), 2)

    def test_edita_el_nombre_y_los_participantes(self):
        respuesta = self.client.patch(self.url, {
            'nombre': 'Equipo Rojo',
            'participantes': [
                {'id': self.ana.id, 'nombres': 'Ana María', 'apellidos': 'Pérez'},
                {'nombres': 'Marta', 'apellidos': 'Ruiz'},
            ],
        }, format='json')

        self.assertEqual(respuesta.status_code, 200)
        self.grupo.refresh_from_db()
        self.assertEqual(self.grupo.nombre, 'Equipo Rojo')
        self.assertEqual(
            sorted(p.nombre_completo for p in self.grupo.participantes.all()),
            ['Ana María Pérez', 'Marta Ruiz'],
        )
        self.assertTrue(self.grupo.participantes.filter(id=self.ana.id).exists())
        self.assertTrue(all(p['id'] for p in respuesta.data['participantes']))

    def test_cambia_el_correo_y_la_contrasena_de_la_cuenta(self):
        respuesta = self.client.patch(self.url, {
            'email': 'nuevo-correo@example.com',
            'password': 'Brand-new-password-94!',
        }, format='json')

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(self.entrar('nuevo-correo@example.com', 'Brand-new-password-94!').status_code, 200)

    def test_la_contrasena_del_grupo_nuevo_es_obligatoria_y_le_sirve_para_entrar(self):
        datos = {
            'nombre': 'Equipo Verde',
            'email': 'verde@example.com',
            'participantes': [{'nombres': 'Marta', 'apellidos': 'Ruiz'}],
        }

        sin_contrasena = self.client.post('/api/grupos/', datos, format='json')
        creado = self.client.post(
            '/api/grupos/', {**datos, 'password': 'Strong-new-group-password-93!'}, format='json'
        )

        self.assertEqual(sin_contrasena.status_code, 400)
        self.assertIn('password', sin_contrasena.data)
        self.assertEqual(creado.status_code, 201)
        self.assertEqual(self.entrar('verde@example.com', 'Strong-new-group-password-93!').status_code, 200)

    def test_retira_un_grupo_del_curso_sin_borrar_su_cuenta(self):
        respuesta = self.client.delete(self.url_retirar)

        self.assertEqual(respuesta.status_code, 204)
        self.assertFalse(self.curso.inscripciones.exists())
        self.assertTrue(Grupo.objects.filter(id=self.grupo.id).exists())

    def test_con_intentos_no_se_puede_retirar_ni_eliminar(self):
        self.registrar_intento()

        for url in (self.url_retirar, self.url):
            with self.subTest(url=url):
                self.assertEqual(self.client.delete(url).status_code, 400)

        self.assertTrue(self.curso.inscripciones.exists())
        self.assertTrue(Usuario.objects.filter(id=self.usuario_grupo.id).exists())

    def test_un_grupo_no_puede_administrar_grupos(self):
        self.client.force_authenticate(self.usuario_grupo)

        respuestas = [
            self.client.get('/api/grupos/'),
            self.client.post('/api/grupos/', {}, format='json'),
            self.client.get(self.url),
            self.client.patch(self.url, {'nombre': 'Otro'}, format='json'),
            self.client.delete(self.url),
            self.client.delete(self.url_retirar),
        ]

        self.assertEqual({respuesta.status_code for respuesta in respuestas}, {403})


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
