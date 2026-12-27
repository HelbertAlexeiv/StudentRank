from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, BrokenBarrierError
from unittest.mock import patch

from django.db import connection
from rest_framework.test import APIClient, APITestCase, APITransactionTestCase

from cuentas.models import Grupo, Usuario
from .models import Curso, InscripcionCurso, MAX_GRUPOS_POR_CURSO


def crear_grupo(nombre):
    usuario = Usuario.objects.create_user(
        email=f'{nombre.replace(" ", "").lower()}@example.com',
        password='Strong-team-password-93!',
        rol=Usuario.Rol.GRUPO,
    )
    return Grupo.objects.create(usuario=usuario, nombre=nombre)


def inscribir_grupos(curso, cantidad):
    for numero in range(cantidad):
        InscripcionCurso.objects.create(curso=curso, grupo=crear_grupo(f'Equipo {numero}'))


class CursoGestionApiTests(APITestCase):
    """RF-08: el profesor crea, edita y archiva cursos."""

    def setUp(self):
        self.docente = Usuario.objects.create_superuser(
            email='docente-gestion@example.com',
            password='Strong-teacher-password-93!',
        )
        usuario = Usuario.objects.create_user(
            email='grupo-gestion@example.com',
            password='Strong-team-password-93!',
            rol=Usuario.Rol.GRUPO,
        )
        self.grupo = Grupo.objects.create(usuario=usuario, nombre='Los Límites')
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        self.url = f'/api/cursos/{self.curso.id}/'
        self.client.force_authenticate(self.docente)

    def test_crea_un_curso_activo_con_codigo_de_invitacion(self):
        respuesta = self.client.post('/api/cursos/', {
            'nombre': '  Álgebra  ',
            'semestre': ' 2027-1 ',
            'descripcion': 'Grupo J2',
        }, format='json')

        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(
            (respuesta.data['nombre'], respuesta.data['semestre'], respuesta.data['descripcion']),
            ('Álgebra', '2027-1', 'Grupo J2'),
        )
        self.assertFalse(respuesta.data['archivado'])
        self.assertEqual(len(respuesta.data['codigo_invitacion']), 8)

    def test_exige_nombre_y_semestre(self):
        respuesta = self.client.post('/api/cursos/', {'nombre': '  ', 'semestre': ''}, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('nombre', respuesta.data)
        self.assertIn('semestre', respuesta.data)

    def test_edita_los_datos_del_curso(self):
        respuesta = self.client.patch(self.url, {
            'nombre': 'Cálculo integral',
            'semestre': '2027-1',
            'descripcion': 'Nueva descripción',
        }, format='json')

        self.assertEqual(respuesta.status_code, 200)
        self.curso.refresh_from_db()
        self.assertEqual(
            (self.curso.nombre, self.curso.semestre, self.curso.descripcion),
            ('Cálculo integral', '2027-1', 'Nueva descripción'),
        )

    def test_archivar_conserva_el_curso_y_sus_grupos_y_se_puede_reactivar(self):
        InscripcionCurso.objects.create(curso=self.curso, grupo=self.grupo)

        self.assertEqual(self.client.delete(self.url).status_code, 204)
        self.curso.refresh_from_db()
        self.assertTrue(self.curso.archivado)
        self.assertFalse(self.curso.acepta_inscripciones)
        self.assertEqual(self.curso.inscripciones.count(), 1)

        respuesta = self.client.patch(self.url, {'archivado': False}, format='json')

        self.assertEqual(respuesta.status_code, 200)
        self.assertFalse(respuesta.data['archivado'])
        self.assertTrue(respuesta.data['acepta_inscripciones'])

    def test_un_curso_archivado_no_admite_grupos(self):
        self.client.delete(self.url)

        inscribir = self.client.post(f'{self.url}grupos/', {'grupo': self.grupo.id}, format='json')
        self.client.force_authenticate(self.grupo.usuario)
        unirse = self.client.post(
            '/api/cursos/unirse/', {'codigo': self.curso.codigo_invitacion}, format='json'
        )

        self.assertEqual(inscribir.status_code, 400)
        self.assertEqual(unirse.status_code, 400)
        self.assertEqual(self.curso.inscripciones.count(), 0)

    def test_un_grupo_no_puede_crear_editar_ni_archivar(self):
        InscripcionCurso.objects.create(curso=self.curso, grupo=self.grupo)
        self.client.force_authenticate(self.grupo.usuario)

        respuestas = [
            self.client.post('/api/cursos/', {'nombre': 'Física', 'semestre': '2027-1'}, format='json'),
            self.client.patch(self.url, {'nombre': 'Otro'}, format='json'),
            self.client.delete(self.url),
        ]

        self.assertEqual([respuesta.status_code for respuesta in respuestas], [403, 403, 403])
        self.curso.refresh_from_db()
        self.assertEqual((self.curso.nombre, self.curso.archivado), ('Cálculo', False))
        self.assertEqual(Curso.objects.count(), 1)


class CodigoInvitacionApiTests(APITestCase):
    """RF-09: el profesor regenera o desactiva el código de invitación."""

    def setUp(self):
        self.docente = Usuario.objects.create_superuser(
            email='docente-codigo@example.com',
            password='Strong-teacher-password-93!',
        )
        usuario = Usuario.objects.create_user(
            email='grupo-codigo@example.com',
            password='Strong-team-password-93!',
            rol=Usuario.Rol.GRUPO,
        )
        self.grupo = Grupo.objects.create(usuario=usuario, nombre='Las Derivadas')
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')

    def gestionar(self, accion, usuario=None):
        self.client.force_authenticate(usuario or self.docente)
        return self.client.post(f'/api/cursos/{self.curso.id}/codigo/', {'accion': accion}, format='json')

    def unirse(self, codigo):
        self.client.force_authenticate(self.grupo.usuario)
        return self.client.post('/api/cursos/unirse/', {'codigo': codigo}, format='json')

    def test_regenerar_invalida_el_codigo_anterior(self):
        anterior = self.curso.codigo_invitacion

        respuesta = self.gestionar('regenerar')

        self.assertEqual(respuesta.status_code, 200)
        nuevo = respuesta.data['codigo_invitacion']
        self.assertNotEqual(nuevo, anterior)
        self.assertEqual(self.unirse(anterior).status_code, 400)
        self.assertEqual(self.unirse(nuevo).status_code, 201)

    def test_regenerar_no_retira_a_los_grupos_inscritos(self):
        InscripcionCurso.objects.create(curso=self.curso, grupo=self.grupo)

        self.gestionar('regenerar')

        self.assertEqual(self.curso.inscripciones.count(), 1)

    def test_desactivar_cierra_las_inscripciones_hasta_volver_a_activar(self):
        codigo = self.curso.codigo_invitacion

        respuesta = self.gestionar('desactivar')

        self.assertFalse(respuesta.data['codigo_activo'])
        self.assertEqual(self.unirse(codigo).status_code, 400)

        respuesta = self.gestionar('activar')

        self.assertEqual(respuesta.data['codigo_invitacion'], codigo)
        self.assertEqual(self.unirse(codigo).status_code, 201)

    def test_regenerar_un_codigo_desactivado_lo_activa(self):
        self.gestionar('desactivar')

        respuesta = self.gestionar('regenerar')

        self.assertTrue(respuesta.data['codigo_activo'])

    def test_rechaza_una_accion_desconocida(self):
        respuesta = self.gestionar('borrar')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('accion', respuesta.data)

    def test_el_codigo_no_se_puede_elegir_a_mano(self):
        anterior = self.curso.codigo_invitacion
        self.client.force_authenticate(self.docente)

        self.client.patch(f'/api/cursos/{self.curso.id}/', {'codigo_invitacion': 'AAAAAAAA'}, format='json')

        self.curso.refresh_from_db()
        self.assertEqual(self.curso.codigo_invitacion, anterior)

    def test_un_grupo_no_puede_gestionar_ni_ver_el_codigo(self):
        unido = self.unirse(self.curso.codigo_invitacion)
        lista = self.client.get('/api/cursos/')
        detalle = self.client.get(f'/api/cursos/{self.curso.id}/')

        for datos in (unido.data, lista.data[0], detalle.data):
            self.assertNotIn('codigo_invitacion', datos)
            self.assertNotIn('codigo_activo', datos)
        self.assertEqual(self.gestionar('regenerar', self.grupo.usuario).status_code, 403)


class UnirseCursoApiTests(APITestCase):
    """RF-10: un grupo se une a un curso ingresando el código."""

    def setUp(self):
        self.grupo = crear_grupo('Los Vectores')
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        self.client.force_authenticate(self.grupo.usuario)

    def unirse(self, codigo):
        return self.client.post('/api/cursos/unirse/', {'codigo': codigo}, format='json')

    def test_se_une_con_el_codigo_y_el_curso_aparece_en_su_lista(self):
        respuesta = self.unirse(f'  {self.curso.codigo_invitacion.lower()} ')

        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.data['id'], self.curso.id)
        self.assertEqual([curso['id'] for curso in self.client.get('/api/cursos/').data], [self.curso.id])

    def test_rechaza_un_codigo_vacio_o_que_no_existe(self):
        # Los códigos generados nunca llevan ceros.
        for codigo in ('', '00000000'):
            with self.subTest(codigo=codigo):
                respuesta = self.unirse(codigo)

                self.assertEqual(respuesta.status_code, 400)
                self.assertIn('codigo', respuesta.data)

    def test_no_se_inscribe_dos_veces_y_lo_explica_aunque_el_curso_este_lleno(self):
        self.unirse(self.curso.codigo_invitacion)
        inscribir_grupos(self.curso, MAX_GRUPOS_POR_CURSO - 1)

        respuesta = self.unirse(self.curso.codigo_invitacion)

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('ya está inscrito', str(respuesta.data))
        self.assertEqual(self.curso.inscripciones.count(), MAX_GRUPOS_POR_CURSO)

    def test_solo_un_grupo_con_sesion_puede_unirse(self):
        docente = Usuario.objects.create_superuser(
            email='docente-unirse@example.com',
            password='Strong-teacher-password-93!',
        )
        self.client.force_authenticate(docente)
        self.assertEqual(self.unirse(self.curso.codigo_invitacion).status_code, 403)

        self.client.force_authenticate(None)
        self.assertEqual(self.unirse(self.curso.codigo_invitacion).status_code, 401)

        self.assertEqual(self.curso.inscripciones.count(), 0)


class CupoCursoApiTests(APITestCase):
    """RF-11: un curso admite máximo 15 grupos, sin importar cómo se inscriban."""

    def setUp(self):
        self.docente = Usuario.objects.create_superuser(
            email='docente-cupo@example.com',
            password='Strong-teacher-password-93!',
        )
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        inscribir_grupos(self.curso, MAX_GRUPOS_POR_CURSO - 1)
        self.grupo = crear_grupo('Los Últimos')

    def unirse(self, grupo):
        self.client.force_authenticate(grupo.usuario)
        return self.client.post(
            '/api/cursos/unirse/', {'codigo': self.curso.codigo_invitacion}, format='json'
        )

    def inscribir(self, grupo):
        self.client.force_authenticate(self.docente)
        return self.client.post(f'/api/cursos/{self.curso.id}/grupos/', {'grupo': grupo.id}, format='json')

    def test_el_codigo_deja_de_aceptar_al_llegar_a_quince(self):
        self.assertEqual(self.unirse(self.grupo).status_code, 201)

        respuesta = self.unirse(crear_grupo('Los Tardíos'))

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('máximo', str(respuesta.data))
        self.assertEqual(self.curso.inscripciones.count(), MAX_GRUPOS_POR_CURSO)
        self.assertFalse(self.curso.acepta_inscripciones)

    def test_el_profesor_tampoco_puede_inscribir_el_grupo_dieciseis(self):
        self.assertEqual(self.inscribir(self.grupo).status_code, 201)

        respuesta = self.inscribir(crear_grupo('Los Tardíos'))

        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(self.curso.inscripciones.count(), MAX_GRUPOS_POR_CURSO)

    def test_no_crea_la_cuenta_si_el_curso_elegido_esta_lleno(self):
        self.inscribir(self.grupo)
        cuentas = Usuario.objects.count()

        respuesta = self.client.post('/api/grupos/', {
            'nombre': 'Los Tardíos',
            'email': 'tardios@example.com',
            'password': 'Strong-team-password-93!',
            'participantes': [{'nombres': 'Ana', 'apellidos': 'Ruiz'}],
            'curso': self.curso.id,
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('curso', respuesta.data)
        self.assertEqual(Usuario.objects.count(), cuentas)

    def test_retirar_un_grupo_libera_el_cupo(self):
        self.inscribir(self.grupo)
        self.client.delete(f'/api/cursos/{self.curso.id}/grupos/{self.grupo.id}/')

        self.assertEqual(self.unirse(crear_grupo('Los Tardíos')).status_code, 201)

    def test_desactivar_el_codigo_no_le_impide_al_profesor_inscribir(self):
        self.curso.codigo_activo = False
        self.curso.save()

        self.assertEqual(self.inscribir(self.grupo).status_code, 201)


class CupoSimultaneoTests(APITransactionTestCase):
    """RF-11 con dos grupos que piden el último cupo al mismo tiempo."""

    def test_solo_uno_ocupa_el_ultimo_cupo(self):
        curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        inscribir_grupos(curso, MAX_GRUPOS_POR_CURSO - 1)
        aspirantes = [crear_grupo('Aspirante A'), crear_grupo('Aspirante B')]
        # Si las dos peticiones revisan el cupo a la vez, se encuentran en la barrera.
        # Con el bloqueo del curso, la primera espera sola y la segunda ya lo ve lleno.
        barrera = Barrier(2)
        esta_lleno = Curso.esta_lleno.fget

        def revisar_cupo(curso_revisado):
            lleno = esta_lleno(curso_revisado)
            try:
                barrera.wait(timeout=2)
            except BrokenBarrierError:
                pass
            return lleno

        def unirse(grupo):
            cliente = APIClient()
            cliente.force_authenticate(grupo.usuario)
            try:
                return cliente.post(
                    '/api/cursos/unirse/', {'codigo': curso.codigo_invitacion}, format='json'
                ).status_code
            finally:
                connection.close()

        with patch.object(Curso, 'esta_lleno', property(revisar_cupo)), ThreadPoolExecutor(2) as hilos:
            estados = sorted(hilos.map(unirse, aspirantes))

        self.assertEqual(estados, [201, 400])
        self.assertEqual(curso.inscripciones.count(), MAX_GRUPOS_POR_CURSO)


class CursoUnicidadApiTests(APITestCase):
    def setUp(self):
        docente = Usuario.objects.create_superuser(
            email='docente-cursos@example.com',
            password='Strong-teacher-password-93!',
        )
        self.client.force_authenticate(docente)
        Curso.objects.create(nombre='Cálculo', semestre='2026-2')

    def test_no_permite_repetir_nombre_y_semestre_sin_importar_mayusculas(self):
        respuesta = self.client.post('/api/cursos/', {
            'nombre': 'cÁlculo',
            'semestre': '2026-2',
            'descripcion': '',
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('Ya existe un curso', str(respuesta.data))

    def test_permite_el_mismo_nombre_en_otro_semestre(self):
        respuesta = self.client.post('/api/cursos/', {
            'nombre': 'Cálculo',
            'semestre': '2027-1',
            'descripcion': '',
        }, format='json')

        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(Curso.objects.count(), 2)
