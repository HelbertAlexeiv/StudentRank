from rest_framework.test import APITestCase

from cuentas.models import Usuario
from .models import Curso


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
