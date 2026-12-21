from decimal import Decimal
from datetime import timedelta
from io import BytesIO

from django.test import SimpleTestCase
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APITestCase

from cuentas.models import Grupo, Participante, Usuario
from cursos.models import Curso, InscripcionCurso
from retos.models import Reto, RetoCurso
from .services import nota_por_posicion


class NotaPorPosicionTests(SimpleTestCase):
    def test_aplica_la_formula_del_ejemplo_de_negocio(self):
        self.assertEqual(nota_por_posicion(1, 6), Decimal('5.00'))
        self.assertEqual(nota_por_posicion(2, 6), Decimal('4.70'))
        self.assertEqual(nota_por_posicion(5, 6), Decimal('3.80'))
        self.assertEqual(nota_por_posicion(6, 6), Decimal('3.50'))

    def test_unico_grupo_obtiene_nota_maxima(self):
        self.assertEqual(nota_por_posicion(1, 1), Decimal('5.00'))

    def test_posicion_o_curso_sin_grupos_no_genera_nota(self):
        self.assertEqual(nota_por_posicion(0, 6), Decimal('0.00'))
        self.assertEqual(nota_por_posicion(1, 0), Decimal('0.00'))


class ExportarNotasApiTests(APITestCase):
    def test_exporta_una_hoja_por_actividad_e_incluye_grupos_sin_envio(self):
        docente = Usuario.objects.create_superuser(
            email='docente-exportar@example.com',
            password='Strong-teacher-password-93!',
        )
        usuario_grupo = Usuario.objects.create_user(
            email='grupo-exportar@example.com',
            password='Strong-group-password-93!',
        )
        grupo = Grupo.objects.create(usuario=usuario_grupo, nombre='Equipo Exportación')
        Participante.objects.create(grupo=grupo, nombres='Ada', apellidos='Lovelace')
        curso = Curso.objects.create(nombre='Álgebra', semestre='2026-2')
        InscripcionCurso.objects.create(curso=curso, grupo=grupo)
        reto = Reto.objects.create(
            titulo='Actividad exportable',
            fecha_inicio=timezone.now() - timedelta(days=1),
            fecha_fin=timezone.now() - timedelta(hours=1),
            duracion_maxima=timedelta(minutes=30),
            puntaje_total=10,
            publicado=True,
        )
        RetoCurso.objects.create(reto=reto, curso=curso)
        self.client.force_authenticate(docente)

        respuesta = self.client.get(f'/api/cursos/{curso.id}/notas/exportar/')

        self.assertEqual(respuesta.status_code, 200)
        libro = load_workbook(BytesIO(respuesta.content))
        hoja = libro['Actividad exportable']
        self.assertEqual(hoja.max_row, 2)
        self.assertEqual(hoja['A2'].value, 'Ada Lovelace')
        self.assertEqual(hoja['B2'].value, 0)
