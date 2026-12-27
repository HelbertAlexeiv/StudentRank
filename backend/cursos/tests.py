from rest_framework.test import APITestCase

from cuentas.models import Grupo, Usuario
from .models import Curso, InscripcionCurso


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
