from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from cuentas.models import Grupo, Usuario
from cursos.models import Curso
from intentos.models import Intento
from .models import CampoRespuesta, Pregunta, Reto, RetoCurso


class RetoEdicionApiTests(APITestCase):
    def setUp(self):
        ahora = timezone.now()
        self.docente = Usuario.objects.create_superuser(
            email='docente-retos@example.com',
            password='Strong-teacher-password-93!',
        )
        self.curso = Curso.objects.create(nombre='Álgebra', semestre='2026-2')
        self.reto = Reto.objects.create(
            titulo='Ecuaciones',
            fecha_inicio=ahora - timedelta(hours=1),
            fecha_fin=ahora + timedelta(days=7),
            duracion_maxima=timedelta(minutes=30),
            puntaje_total=10,
        )
        asignacion = RetoCurso.objects.create(reto=self.reto, curso=self.curso)
        usuario_grupo = Usuario.objects.create_user(
            email='grupo-retos@example.com',
            password='Strong-group-password-93!',
        )
        grupo = Grupo.objects.create(usuario=usuario_grupo, nombre='Equipo Azul')
        Intento.objects.create(reto_curso=asignacion, grupo=grupo)
        self.client.force_authenticate(self.docente)

    def test_fecha_de_cierre_se_puede_actualizar_con_intentos_existentes(self):
        nuevo_cierre = timezone.now() + timedelta(minutes=5)

        respuesta = self.client.patch(
            f'/api/retos/{self.reto.id}/',
            {'fecha_fin': nuevo_cierre.isoformat()},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 200)
        self.reto.refresh_from_db()
        self.assertEqual(self.reto.fecha_fin, nuevo_cierre)

    def test_no_permite_retirar_un_curso_con_intentos(self):
        respuesta = self.client.patch(
            f'/api/retos/{self.reto.id}/',
            {'cursos': []},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 400)
        self.assertTrue(RetoCurso.objects.filter(reto=self.reto, curso=self.curso).exists())

    def test_no_permite_repetir_el_titulo_en_el_mismo_curso(self):
        ahora = timezone.now()
        respuesta = self.client.post('/api/retos/', {
            'titulo': self.reto.titulo,
            'fecha_inicio': (ahora - timedelta(minutes=5)).isoformat(),
            'fecha_fin': (ahora + timedelta(hours=1)).isoformat(),
            'duracion_maxima': '00:20:00',
            'puntaje_total': 10,
            'cursos': [self.curso.id],
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('Ya existe una actividad', str(respuesta.data))

    def test_no_permite_opciones_repetidas_en_una_pregunta(self):
        ahora = timezone.now()
        respuesta = self.client.post('/api/retos/', {
            'titulo': 'Opciones repetidas',
            'fecha_inicio': (ahora - timedelta(minutes=5)).isoformat(),
            'fecha_fin': (ahora + timedelta(hours=1)).isoformat(),
            'duracion_maxima': '00:20:00',
            'puntaje_total': 10,
            'cursos': [self.curso.id],
            'preguntas': [{
                'orden': 1,
                'enunciado': 'Elige una respuesta',
                'puntaje': 10,
                'campos': [{
                    'orden': 1,
                    'tipo': 'SELECCION_UNICA',
                    'peso': 1,
                    'opciones': [
                        {'orden': 1, 'texto': 'Respuesta A', 'es_correcta': True},
                        {'orden': 2, 'texto': ' respuesta a ', 'es_correcta': False},
                    ],
                }],
            }],
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('No repitas opciones', str(respuesta.data))

    def test_no_permite_ordenes_de_preguntas_repetidos(self):
        ahora = timezone.now()
        respuesta = self.client.post('/api/retos/', {
            'titulo': 'Orden de preguntas repetido',
            'fecha_inicio': (ahora - timedelta(minutes=5)).isoformat(),
            'fecha_fin': (ahora + timedelta(hours=1)).isoformat(),
            'duracion_maxima': '00:20:00',
            'puntaje_total': 10,
            'cursos': [self.curso.id],
            'preguntas': [
                {'orden': 1, 'enunciado': 'Pregunta 1', 'puntaje': 5, 'campos': [
                    {'orden': 1, 'tipo': 'ABIERTA', 'peso': 1},
                ]},
                {'orden': 1, 'enunciado': 'Pregunta 2', 'puntaje': 5, 'campos': [
                    {'orden': 1, 'tipo': 'ABIERTA', 'peso': 1},
                ]},
            ],
        }, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('No repitas el orden de las preguntas', str(respuesta.data))

    def test_lista_de_envios_incluye_intentos_aun_no_enviados(self):
        respuesta = self.client.get(
            f'/api/retos/{self.reto.id}/envios/?curso={self.curso.id}'
        )

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.data['intentos']), 1)
        self.assertIsNone(respuesta.data['intentos'][0]['enviado_en'])

    def test_puede_publicar_y_ocultar_desde_la_lista_si_no_hay_intentos(self):
        ahora = timezone.now()
        reto = Reto.objects.create(
            titulo='Actividad visible',
            fecha_inicio=ahora - timedelta(minutes=5),
            fecha_fin=ahora + timedelta(hours=1),
            duracion_maxima=timedelta(minutes=20),
            puntaje_total=10,
        )
        RetoCurso.objects.create(reto=reto, curso=self.curso)
        pregunta = Pregunta.objects.create(
            reto=reto,
            orden=1,
            enunciado='Responde la pregunta',
            puntaje=10,
        )
        CampoRespuesta.objects.create(
            pregunta=pregunta,
            orden=1,
            tipo=CampoRespuesta.Tipo.ABIERTA,
        )

        visible = self.client.patch(
            f'/api/retos/{reto.id}/',
            {'publicado': True},
            format='json',
        )
        self.assertEqual(visible.status_code, 200)
        self.assertTrue(visible.data['publicado'])

        oculta = self.client.patch(
            f'/api/retos/{reto.id}/',
            {'publicado': False},
            format='json',
        )
        self.assertEqual(oculta.status_code, 200)
        self.assertFalse(oculta.data['publicado'])

    def test_no_puede_ocultar_actividad_con_intentos(self):
        self.reto.publicado = True
        self.reto.save(update_fields=['publicado'])

        respuesta = self.client.patch(
            f'/api/retos/{self.reto.id}/',
            {'publicado': False},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 400)
        self.assertTrue(respuesta.data['publicado'])
        self.reto.refresh_from_db()
        self.assertTrue(self.reto.publicado)
