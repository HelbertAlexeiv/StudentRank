from decimal import Decimal, ROUND_HALF_UP

from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from cursos.models import InscripcionCurso
from intentos.models import Intento
from intentos.services import finalizar_intentos_vencidos
from retos.models import RetoCurso


def nota_por_posicion(posicion, cantidad_grupos):
    if posicion < 1 or cantidad_grupos < 1:
        return Decimal('0.00')
    if cantidad_grupos == 1:
        return Decimal('5.00')
    return (
        Decimal('5') - Decimal('1.5') * Decimal(posicion - 1) / Decimal(cantidad_grupos - 1)
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def obtener_ranking(asignacion, grupo_usuario=None):
    if grupo_usuario is not None and not asignacion.ranking_publicado:
        raise PermissionDenied('El docente aún no ha publicado este ranking.')
    finalizar_intentos_vencidos(asignacion)
    inscripciones = list(
        InscripcionCurso.objects.filter(curso=asignacion.curso)
        .select_related('grupo')
        .order_by('grupo__nombre')
    )
    intentos = {
        intento.grupo_id: intento
        for intento in Intento.objects.filter(reto_curso=asignacion)
    }
    positivos = [
        item for item in inscripciones
        if item.grupo_id in intentos
        and intentos[item.grupo_id].enviado
        and (intentos[item.grupo_id].puntaje or Decimal('0')) > 0
    ]
    positivos.sort(key=lambda item: (
        -intentos[item.grupo_id].puntaje,
        intentos[item.grupo_id].enviado_en,
    ))
    positivos_ids = {item.grupo_id for item in positivos}
    ordenados = positivos + [item for item in inscripciones if item.grupo_id not in positivos_ids]
    cantidad = len(inscripciones)
    filas = []
    for posicion, inscripcion in enumerate(ordenados, start=1):
        intento = intentos.get(inscripcion.grupo_id)
        puntaje = intento.puntaje if intento and intento.puntaje is not None else Decimal('0')
        nota = Decimal('0')
        if intento and intento.enviado and puntaje > 0:
            nota = nota_por_posicion(posicion, cantidad)
        filas.append({
            'posicion': posicion,
            'grupo_id': inscripcion.grupo_id,
            'grupo': inscripcion.grupo.nombre,
            'puntaje': puntaje,
            'enviado_en': intento.enviado_en if intento else None,
            'nota': nota,
            'intento_id': intento.id if intento else None,
            'calificado': bool(intento and intento.enviado and intento.puntaje is not None),
        })
    return filas


def publicar_ranking(asignacion):
    if asignacion.reto.estado_por_fechas != asignacion.reto.Estado.CERRADO:
        raise ValidationError({'detail': 'El ranking solo se publica cuando la actividad está cerrada.'})
    finalizar_intentos_vencidos(asignacion)
    pendientes = Intento.objects.filter(reto_curso=asignacion, enviado_en__isnull=False).filter(
        puntaje__isnull=True
    )
    if pendientes.exists():
        raise ValidationError({'detail': 'Califica todos los envíos antes de publicar el ranking.'})
    asignacion.ranking_publicado = True
    asignacion.ranking_publicado_en = timezone.now()
    asignacion.save(update_fields=['ranking_publicado', 'ranking_publicado_en'])
    return obtener_ranking(asignacion)
