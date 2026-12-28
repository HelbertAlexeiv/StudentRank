from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import close_old_connections
from django.utils import timezone
from django.test import TransactionTestCase
from rest_framework.test import APIClient, APITestCase

from cuentas.models import Grupo, Participante, Usuario
from cursos.models import Curso, InscripcionCurso
from retos.models import CampoRespuesta, Pregunta, Reto, RetoCurso
from .models import Intento, Respuesta, RespuestaElemento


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

        precision_invalida = self.client.post(f'/api/intentos/{intento_id}/', {
            'pregunta': self.pregunta.id,
            'elementos': [{
                'campo': self.campo.id,
                'valor_numerico': '123456789012345.1234567',
            }],
        }, format='json')
        self.assertEqual(precision_invalida.status_code, 400)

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
        puntaje_con_precision_excesiva = self.client.patch(
            f'/api/intentos/{intento_id}/respuestas/{respuesta.id}/calificar/',
            {'puntaje': '8.555', 'comentario': 'Buen desarrollo.'},
            format='json',
        )
        self.assertEqual(puntaje_con_precision_excesiva.status_code, 400)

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
            iniciado_en=timezone.now() - timedelta(minutes=20),
            enviado_en=timezone.now(),
            puntaje=10,
        )
        self.client.force_authenticate(self.docente)

        respuesta = self.client.post(f'/api/intentos/{intento.id}/reiniciar/', {}, format='json')

        self.assertEqual(respuesta.status_code, 400)
        self.assertTrue(Intento.objects.filter(id=intento.id).exists())

    def test_docente_reabre_un_solo_intento_y_conserva_las_respuestas(self):
        enviado_en = timezone.now() - timedelta(minutes=1)
        intento = Intento.objects.create(
            reto_curso=self.asignacion,
            grupo=self.grupo,
            iniciado_en=enviado_en - timedelta(minutes=20),
            enviado_en=enviado_en,
            puntaje=10,
        )
        respuesta = Respuesta.objects.create(
            intento=intento,
            pregunta=self.pregunta,
            puntaje=10,
            puntaje_manual=True,
            comentario='Revisado',
        )
        elemento = RespuestaElemento.objects.create(
            respuesta=respuesta,
            campo=self.campo,
            valor_numerico=42,
            es_correcta=True,
            puntaje=10,
        )

        otro_usuario = Usuario.objects.create_user(
            email='otro-grupo@example.com',
            password='Strong-group-password-94!',
        )
        otro_grupo = Grupo.objects.create(usuario=otro_usuario, nombre='Equipo Gamma')
        InscripcionCurso.objects.create(curso=self.curso, grupo=otro_grupo)
        otro_intento = Intento.objects.create(
            reto_curso=self.asignacion,
            grupo=otro_grupo,
            iniciado_en=enviado_en - timedelta(minutes=20),
            enviado_en=enviado_en,
            puntaje=8,
        )
        self.client.force_authenticate(self.docente)

        respuesta_api = self.client.post(
            f'/api/intentos/{intento.id}/reabrir/',
            {},
            format='json',
        )

        self.assertEqual(respuesta_api.status_code, 200)
        intento.refresh_from_db()
        otro_intento.refresh_from_db()
        respuesta.refresh_from_db()
        elemento.refresh_from_db()
        self.assertIsNone(intento.enviado_en)
        self.assertFalse(intento.envio_automatico)
        self.assertIsNone(intento.puntaje)
        self.assertIsNotNone(intento.reabierto_en)
        self.assertGreater(intento.fecha_limite, timezone.now())
        self.assertIsNotNone(respuesta_api.data['reabierto_en'])
        self.assertEqual(otro_intento.enviado_en, enviado_en)
        self.assertEqual(str(otro_intento.puntaje), '8.00')
        self.assertEqual(elemento.valor_numerico, 42)
        self.assertIsNone(elemento.es_correcta)
        self.assertIsNone(elemento.puntaje)
        self.assertIsNone(respuesta.puntaje)
        self.assertFalse(respuesta.puntaje_manual)
        self.assertEqual(respuesta.comentario, '')

    def test_docente_no_puede_reabrir_intento_despues_del_cierre(self):
        intento = Intento.objects.create(
            reto_curso=self.asignacion,
            grupo=self.grupo,
            iniciado_en=timezone.now() - timedelta(minutes=20),
            enviado_en=timezone.now(),
            puntaje=10,
        )
        self.reto.fecha_fin = timezone.now() - timedelta(seconds=1)
        self.reto.save(update_fields=['fecha_fin'])
        self.client.force_authenticate(self.docente)

        respuesta = self.client.post(
            f'/api/intentos/{intento.id}/reabrir/',
            {},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 400)
        intento.refresh_from_db()
        self.assertIsNotNone(intento.enviado_en)
        self.assertIsNone(intento.reabierto_en)

    def test_docente_no_puede_reabrir_intento_con_revision_publicada(self):
        intento = Intento.objects.create(
            reto_curso=self.asignacion,
            grupo=self.grupo,
            iniciado_en=timezone.now() - timedelta(minutes=20),
            enviado_en=timezone.now(),
            puntaje=10,
        )
        self.asignacion.revision_publicada = True
        self.asignacion.save(update_fields=['revision_publicada'])
        self.client.force_authenticate(self.docente)

        respuesta = self.client.post(
            f'/api/intentos/{intento.id}/reabrir/',
            {},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 400)
        intento.refresh_from_db()
        self.assertIsNotNone(intento.enviado_en)

    def test_docente_no_puede_reabrir_intento_con_ranking_publicado(self):
        intento = Intento.objects.create(
            reto_curso=self.asignacion,
            grupo=self.grupo,
            iniciado_en=timezone.now() - timedelta(minutes=20),
            enviado_en=timezone.now(),
            puntaje=10,
        )
        self.asignacion.ranking_publicado = True
        self.asignacion.save(update_fields=['ranking_publicado'])
        self.client.force_authenticate(self.docente)

        respuesta = self.client.post(
            f'/api/intentos/{intento.id}/reabrir/',
            {},
            format='json',
        )

        self.assertEqual(respuesta.status_code, 400)
        intento.refresh_from_db()
        self.assertIsNotNone(intento.enviado_en)


class IntentoConcurrenteApiTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        ahora = timezone.now()
        self.curso = Curso.objects.create(nombre='Ciencias', semestre='2026-2')
        self.reto = Reto.objects.create(
            titulo='Reto concurrente',
            fecha_inicio=ahora - timedelta(minutes=5),
            fecha_fin=ahora + timedelta(hours=1),
            duracion_maxima=timedelta(minutes=30),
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
        self.usuarios = []
        for numero in range(15):
            usuario = Usuario.objects.create_user(
                email=f'grupo-{numero}@example.com',
                password='Strong-group-password-93!',
            )
            grupo = Grupo.objects.create(usuario=usuario, nombre=f'Equipo {numero:02}')
            InscripcionCurso.objects.create(curso=self.curso, grupo=grupo)
            self.usuarios.append(usuario)

    def test_quince_grupos_pueden_iniciar_y_responder_en_paralelo(self):
        barrera = Barrier(len(self.usuarios))

        def resolver(usuario):
            close_old_connections()
            try:
                cliente = APIClient()
                cliente.force_authenticate(usuario)
                barrera.wait(timeout=30)
                inicio = cliente.post(
                    f'/api/cursos/{self.curso.id}/retos/{self.reto.id}/iniciar/',
                    {},
                    format='json',
                )
                if inicio.status_code not in (200, 201):
                    return inicio.status_code, None
                intento_id = inicio.data['id']
                guardado = cliente.post(f'/api/intentos/{intento_id}/', {
                    'pregunta': self.pregunta.id,
                    'elementos': [{'campo': self.campo.id, 'valor_numerico': '42'}],
                }, format='json')
                return guardado.status_code, intento_id
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=len(self.usuarios)) as ejecutor:
            resultados = list(ejecutor.map(resolver, self.usuarios))

        self.assertTrue(all(codigo == 200 for codigo, _ in resultados))
        ids_intentos = [intento_id for _, intento_id in resultados]
        self.assertEqual(len(set(ids_intentos)), 15)
        self.assertEqual(Intento.objects.filter(reto_curso=self.asignacion).count(), 15)
        self.assertEqual(
            Intento.objects.filter(
                reto_curso=self.asignacion,
                respuestas__elementos__valor_numerico=42,
            ).count(),
            15,
        )
