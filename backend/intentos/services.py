from decimal import Decimal

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import DecimalValidator
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Intento, Respuesta, RespuestaElemento
from retos.models import CampoRespuesta, OpcionRespuesta


def puntaje_campo(campo, pregunta, cantidad_pesos):
    return pregunta.puntaje * Decimal(campo.peso) / Decimal(cantidad_pesos)


def calificar_campo(elemento):
    campo = elemento.campo
    correcta = False
    if campo.tipo == CampoRespuesta.Tipo.NUMERICA:
        if elemento.valor_numerico is not None:
            correcta = abs(elemento.valor_numerico - campo.respuesta_numerica) <= campo.tolerancia
    elif campo.tipo == CampoRespuesta.Tipo.SELECCION_UNICA:
        correctas = set(campo.opciones.filter(es_correcta=True).values_list('id', flat=True))
        elegidas = set(elemento.opciones.values_list('id', flat=True))
        correcta = elegidas == correctas
    elif campo.tipo == CampoRespuesta.Tipo.SELECCION_MULTIPLE:
        correctas = set(campo.opciones.filter(es_correcta=True).values_list('id', flat=True))
        elegidas = set(elemento.opciones.values_list('id', flat=True))
        correcta = elegidas == correctas
    elemento.es_correcta = correcta
    elemento.puntaje = (
        puntaje_campo(campo, elemento.respuesta.pregunta, sum(
            item.peso for item in elemento.respuesta.pregunta.campos.all()
        ))
        if correcta else Decimal('0')
    )
    elemento.save(update_fields=['es_correcta', 'puntaje'])


def actualizar_puntaje_respuesta(respuesta):
    elementos = list(respuesta.elementos.select_related('campo').prefetch_related('opciones'))
    hay_abiertas = any(item.campo.tipo == CampoRespuesta.Tipo.ABIERTA for item in elementos)
    if hay_abiertas and not respuesta.puntaje_manual:
        respuesta.puntaje = None
    elif not respuesta.puntaje_manual:
        respuesta.puntaje = sum(
            (item.puntaje or Decimal('0') for item in elementos),
            Decimal('0'),
        )
    respuesta.save(update_fields=['puntaje', 'actualizado_en'])


def actualizar_puntaje_intento(intento):
    respuestas = list(intento.respuestas.all())
    if any(respuesta.puntaje is None for respuesta in respuestas):
        intento.puntaje = None
    else:
        intento.puntaje = sum((respuesta.puntaje for respuesta in respuestas), Decimal('0'))
    intento.save(update_fields=['puntaje'])


@transaction.atomic
def enviar_intento(intento, automatico=False, ahora=None):
    if intento.enviado:
        return intento
    ahora = ahora or timezone.now()
    intento.enviado_en = max(intento.iniciado_en, min(ahora, intento.fecha_limite))
    intento.envio_automatico = automatico
    intento.save(update_fields=['enviado_en', 'envio_automatico'])
    preguntas = intento.reto_curso.reto.preguntas.prefetch_related('campos__opciones')
    for pregunta in preguntas:
        respuesta, _ = Respuesta.objects.get_or_create(intento=intento, pregunta=pregunta)
        for campo in pregunta.campos.all():
            RespuestaElemento.objects.get_or_create(respuesta=respuesta, campo=campo)
        elementos = respuesta.elementos.select_related('campo').prefetch_related('opciones')
        for elemento in elementos:
            if elemento.campo.tipo != CampoRespuesta.Tipo.ABIERTA:
                calificar_campo(elemento)
        actualizar_puntaje_respuesta(respuesta)
    actualizar_puntaje_intento(intento)
    return intento


def guardar_respuesta(intento, pregunta_id, datos_elementos):
    ahora = timezone.now()
    if not intento.enviado and ahora >= intento.fecha_limite:
        enviar_intento(intento, automatico=True, ahora=ahora)
    if intento.enviado:
        raise ValidationError({'detail': 'El intento ya fue enviado y no admite cambios.'})

    pregunta = intento.reto_curso.reto.preguntas.filter(id=pregunta_id).first()
    if pregunta is None:
        raise ValidationError({'pregunta': 'La pregunta no pertenece a esta actividad.'})
    campos = {campo.id: campo for campo in pregunta.campos.prefetch_related('opciones')}
    recibidos = set()
    for datos in datos_elementos:
        campo_id = datos.get('campo')
        if campo_id not in campos or campo_id in recibidos:
            raise ValidationError({'elementos': 'Hay campos repetidos o que no pertenecen a la pregunta.'})
        recibidos.add(campo_id)
        campo = campos[campo_id]
        if campo.tipo == CampoRespuesta.Tipo.NUMERICA:
            valor = datos.get('valor_numerico')
            if valor not in (None, ''):
                try:
                    numero = Decimal(str(valor))
                except (ArithmeticError, TypeError, ValueError) as error:
                    raise ValidationError({'valor_numerico': 'Ingresa un número válido.'}) from error
                if not numero.is_finite():
                    raise ValidationError({'valor_numerico': 'Ingresa un número válido.'})
                try:
                    DecimalValidator(max_digits=20, decimal_places=6)(numero)
                except DjangoValidationError as error:
                    raise ValidationError({
                        'valor_numerico': 'Usa hasta 14 dígitos enteros y 6 decimales.'
                    }) from error
        if campo.tipo == CampoRespuesta.Tipo.ABIERTA and not isinstance(datos.get('texto', ''), str):
            raise ValidationError({'texto': 'La respuesta abierta debe ser texto.'})
        opciones_ids = datos.get('opciones', [])
        if campo.tipo in (CampoRespuesta.Tipo.SELECCION_UNICA, CampoRespuesta.Tipo.SELECCION_MULTIPLE):
            validas = set(campo.opciones.values_list('id', flat=True))
            if not set(opciones_ids).issubset(validas):
                raise ValidationError({'opciones': 'Selecciona opciones válidas para esta pregunta.'})
            if campo.tipo == CampoRespuesta.Tipo.SELECCION_UNICA and len(opciones_ids) > 1:
                raise ValidationError({'opciones': 'Solo puedes elegir una opción.'})

    respuesta, _ = Respuesta.objects.get_or_create(intento=intento, pregunta=pregunta)
    for campo_id, campo in campos.items():
        datos = next((item for item in datos_elementos if item.get('campo') == campo_id), {})
        elemento, _ = RespuestaElemento.objects.get_or_create(respuesta=respuesta, campo=campo)
        if campo.tipo == CampoRespuesta.Tipo.NUMERICA:
            valor_numerico = datos.get('valor_numerico')
            elemento.valor_numerico = None if valor_numerico in (None, '') else Decimal(str(valor_numerico))
        elif campo.tipo == CampoRespuesta.Tipo.ABIERTA:
            elemento.texto = datos.get('texto', '')
        else:
            elemento.opciones.set(OpcionRespuesta.objects.filter(
                campo=campo, id__in=datos.get('opciones', [])
            ))
        elemento.es_correcta = None
        elemento.puntaje = None
        elemento.save()
    return respuesta


def verificar_vencimiento(intento):
    if not intento.enviado and timezone.now() >= intento.fecha_limite:
        return enviar_intento(intento, automatico=True)
    return intento


def finalizar_intentos_vencidos(reto_curso):
    ahora = timezone.now()
    intentos = Intento.objects.filter(
        reto_curso=reto_curso,
        enviado_en__isnull=True,
    ).select_related('reto_curso__reto')
    for intento in intentos:
        if ahora >= intento.fecha_limite:
            enviar_intento(intento, automatico=True, ahora=ahora)
