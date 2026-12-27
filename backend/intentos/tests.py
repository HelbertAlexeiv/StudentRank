from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from cuentas.models import Grupo, Participante, Usuario
from cursos.models import Curso, InscripcionCurso
from retos.models import CampoRespuesta, Pregunta, Reto, RetoCurso
from .models import Intento


class IntentoApiTests(APITestCase):
    def setUp(self):
        ahora = timezone.now()
        self.docente = Usuario.objects.create_superuser(
            email='docente@example.com',
            password='Strong-teacher-password-93!',
        )
        self.curso = Curso.objects.create(nombre='Cálculo', semestre='2026-2')
        self.usuario_grupo = Usuario.objects.create_user(
            email='grupo@example.com',
            password='Strong-group-password-93!',
        )
        self.grupo = Grupo.objects.create(usuario=self.usuario_grupo, nombre='Equipo Delta')
        Participante.objects.create(grupo=self.grupo, nombres='Sara', apellidos='Pérez')
        InscripcionCurso.objects.create(curso=self.curso, grupo=self.grupo)
        self.reto = Reto.objects.create(
            titulo='Derivadas',
            fecha_inicio=ahora - timedelta(minutes=5),
            fecha_fin=ahora + timedelta(hours=1),
            duracion_maxima=timedelta(minutes=20),
            puntaje_total=10,
            publicado=True,
        )
        self.asignacion = RetoCurso.objects.create(reto=self.reto, curso=self.curso)
        self.pregunta = Pregunta.objects.create(
            reto=self.reto,
            orden=1,
            enunciado='¿Cuánto es 6 × 7?',
            puntaje=10,
        )
        self.campo = CampoRespuesta.objects.create(
            pregunta=self.pregunta,
            orden=1,
            tipo=CampoRespuesta.Tipo.NUMERICA,
            respuesta_numerica=42,
            tolerancia=0,
        )

    def test_un_intento_guarda_respuesta_califica_y_oculta_ranking_hasta_publicacion(self):
        self.client.force_authenticate(self.usuario_grupo)
        inicio = self.client.post(
            f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/iniciar/',
            {},
            format='json',
        )
        self.assertEqual(inicio.status_code, 201)
        intento_id = inicio.data['id']

        detalle = self.client.get(f'/api/intentos/{intento_id}/')
        campo_visible = detalle.data['reto']['preguntas'][0]['campos'][0]
        self.assertNotIn('respuesta_numerica', campo_visible)

        respuesta = self.client.post(f'/api/intentos/{intento_id}/', {
            'pregunta': self.pregunta.id,
            'elementos': [{'campo': self.campo.id, 'valor_numerico': '42'}],
        }, format='json')
        self.assertEqual(respuesta.status_code, 200)
        envio = self.client.post(f'/api/intentos/{intento_id}/enviar/', {}, format='json')
        self.assertEqual(envio.status_code, 200)
        self.assertNotIn('puntaje', envio.data)
        intento_guardado = Intento.objects.get(id=intento_id)
        self.assertEqual(str(intento_guardado.puntaje), '10.00')
        detalle_enviado = self.client.get(f'/api/intentos/{intento_id}/')
        respuesta_enviada = detalle_enviado.data['intento']['respuestas'][0]
        self.assertNotIn('puntaje', respuesta_enviada)
        self.assertNotIn('es_correcta', respuesta_enviada['elementos'][0])

        segundo_inicio = self.client.post(
            f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/iniciar/',
            {},
            format='json',
        )
        self.assertEqual(segundo_inicio.status_code, 200)
        self.assertEqual(segundo_inicio.data['id'], intento_id)

        oculto = self.client.get(f'/api/cursos/{self.curso.id}/rankings/{self.reto.id}/')
        self.assertEqual(oculto.status_code, 403)

        self.reto.fecha_fin = timezone.now() - timedelta(seconds=1)
        self.reto.save(update_fields=['fecha_fin'])
        self.client.force_authenticate(self.docente)
        publicado = self.client.post(
            f'/api/cursos/{self.curso.id}/rankings/{self.reto.id}/publicar/',
            {},
            format='json',
        )
        self.assertEqual(publicado.status_code, 200)
        self.assertEqual(str(publicado.data['filas'][0]['nota']), '5.00')

        self.client.force_authenticate(self.usuario_grupo)
        visible = self.client.get(f'/api/cursos/{self.curso.id}/rankings/{self.reto.id}/')
        self.assertEqual(visible.status_code, 200)
        self.assertEqual(visible.data['filas'][0]['grupo'], self.grupo.nombre)
        self.assertNotIn('participantes', visible.data['filas'][0])
        detalle_publicado = self.client.get(f'/api/intentos/{intento_id}/')
        self.assertTrue(detalle_publicado.data['reto']['ranking_publicado'])
        self.assertEqual(detalle_publicado.data['reto']['mi_intento']['id'], intento_id)

    def test_otro_rol_no_puede_iniciar_intento_de_un_grupo(self):
        self.client.force_authenticate(self.docente)
        respuesta = self.client.post(
            f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/iniciar/',
            {},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 403)

    def test_publicar_finaliza_intentos_vencidos_con_envio_automatico(self):
        self.client.force_authenticate(self.usuario_grupo)
        inicio = self.client.post(
            f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/iniciar/',
            {},
            format='json',
        )
        self.assertEqual(inicio.status_code, 201)

        self.reto.fecha_fin = timezone.now() - timedelta(seconds=1)
        self.reto.save(update_fields=['fecha_fin'])
        self.client.force_authenticate(self.docente)
        respuesta = self.client.post(
            f'/api/cursos/{self.curso.id}/rankings/{self.reto.id}/publicar/',
            {},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 200)
        intento = respuesta.data['filas'][0]['intento_id']
        from .models import Intento

        intento = Intento.objects.get(id=intento)
        self.assertTrue(intento.envio_automatico)
        self.assertIsNotNone(intento.enviado_en)
        self.assertEqual(str(intento.puntaje), '0.00')

    def test_respuesta_abierta_requiere_calificacion_y_comentario_se_publica_al_final(self):
        self.campo.tipo = CampoRespuesta.Tipo.ABIERTA
        self.campo.respuesta_numerica = None
        self.campo.save()
        self.client.force_authenticate(self.usuario_grupo)
        inicio = self.client.post(
            f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/iniciar/',
            {},
            format='json',
        )
        intento_id = inicio.data['id']
        self.client.post(f'/api/intentos/{intento_id}/', {
            'pregunta': self.pregunta.id,
            'elementos': [{'campo': self.campo.id, 'texto': 'Desarrollo del razonamiento'}],
        }, format='json')
        self.client.post(f'/api/intentos/{intento_id}/enviar/', {}, format='json')
        intento = Intento.objects.get(id=intento_id)
        self.assertIsNone(intento.puntaje)

        revision_url = f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/revision/'
        self.client.force_authenticate(self.usuario_grupo)
        no_publicada = self.client.get(revision_url)
        self.assertEqual(no_publicada.status_code, 403)

        self.client.force_authenticate(self.docente)
        publicacion_revision = self.client.patch(
            f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/revision/publicar/',
            {'publicada': True},
            format='json',
        )
        self.assertEqual(publicacion_revision.status_code, 200)
        self.client.force_authenticate(self.usuario_grupo)
        detalle_intento = self.client.get(f'/api/intentos/{intento_id}/')
        self.assertTrue(detalle_intento.data['reto']['revision_publicada'])
        revision_pendiente = self.client.get(revision_url)
        self.assertEqual(revision_pendiente.status_code, 200)
        self.assertIsNone(revision_pendiente.data['preguntas'][0]['puntaje'])
        ranking_oculto = self.client.get(
            f'/api/cursos/{self.curso.id}/rankings/{self.reto.id}/'
        )
        self.assertEqual(ranking_oculto.status_code, 403)

        respuesta = intento.respuestas.get()
        self.client.force_authenticate(self.docente)
        calificada = self.client.patch(
            f'/api/intentos/{intento_id}/respuestas/{respuesta.id}/calificar/',
            {'puntaje': '8.5', 'comentario': 'Buen desarrollo.'},
            format='json',
        )
        self.assertEqual(calificada.status_code, 200)
        intento.refresh_from_db()
        self.assertEqual(str(intento.puntaje), '8.50')

        self.reto.fecha_fin = timezone.now() - timedelta(seconds=1)
        self.reto.save(update_fields=['fecha_fin'])
        self.client.post(
            f'/api/cursos/{self.curso.id}/rankings/{self.reto.id}/publicar/',
            {},
            format='json',
        )
        self.client.force_authenticate(self.usuario_grupo)
        revision = self.client.get(f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/revision/')
        self.assertEqual(revision.status_code, 200)
        self.assertEqual(revision.data['preguntas'][0]['comentario'], 'Buen desarrollo.')

    def test_docente_puede_reiniciar_un_intento_no_enviado(self):
        intento = Intento.objects.create(reto_curso=self.asignacion, grupo=self.grupo)
        self.client.force_authenticate(self.docente)

        respuesta = self.client.post(f'/api/intentos/{intento.id}/reiniciar/', {}, format='json')

        self.assertEqual(respuesta.status_code, 204)
        self.assertFalse(Intento.objects.filter(id=intento.id).exists())

    def test_docente_no_puede_reiniciar_un_intento_enviado(self):
        intento = Intento.objects.create(
            reto_curso=self.asignacion,
            grupo=self.grupo,
            enviado_en=timezone.now(),
            puntaje=10,
        )
        self.client.force_authenticate(self.docente)

        respuesta = self.client.post(f'/api/intentos/{intento.id}/reiniciar/', {}, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertTrue(Intento.objects.filter(id=intento.id).exists())
