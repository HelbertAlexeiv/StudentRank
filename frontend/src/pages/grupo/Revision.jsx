import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, CircleCheck, CircleX } from 'lucide-react'
import { api } from '@/api/cliente'
import Tarjeta from '@/components/Tarjeta'

function Revision() {
  const { cursoId, retoId } = useParams()
  const [revision, setRevision] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get(`/cursos/${cursoId}/retos/${retoId}/revision/`)
      .then((datos) => { if (activo) setRevision(datos) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
    return () => { activo = false }
  }, [cursoId, retoId])

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to={`/grupo/cursos/${cursoId}`} className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Volver al curso</Link>
      {error && <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error}</p>}
      {revision && <>
        <header><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Revisión publicada</p><h1 className="mt-1 font-headline text-headline-lg">Tus respuestas</h1><p className="mt-2 text-body-md text-on-surface-variant">{revision.intento.puntaje === null ? 'Calificación pendiente.' : `Puntaje obtenido: ${revision.intento.puntaje}`}</p></header>
        {revision.preguntas.map((pregunta, indice) => (
          <Tarjeta key={indice} titulo={`Pregunta ${indice + 1} · ${pregunta.puntaje === null ? 'Calificación pendiente' : `${pregunta.puntaje} / ${pregunta.puntaje_maximo} puntos`}`}>
            <p className="whitespace-pre-line">{pregunta.pregunta}</p>
            <div className="mt-4 space-y-3">
              {pregunta.campos.map((campo) => (
                <div key={campo.id} className="rounded bg-surface-container-low p-3">
                  <p className="text-label-sm text-on-surface-variant">Tu respuesta</p>
                  {campo.tipo === 'NUMERICA' && <p>{campo.respuesta_numerica ?? 'Sin respuesta'}{campo.respuesta_correcta !== null && <span className="ml-2 text-on-surface-variant">· Correcta: {campo.respuesta_correcta}</span>}</p>}
                  {campo.tipo === 'ABIERTA' && <p className="whitespace-pre-wrap">{campo.texto || 'Sin respuesta'}</p>}
                  {campo.tipo.includes('SELECCION') && (
                    <div className="mt-2 space-y-1">
                      {campo.opciones_seleccionadas.map((opcion) => <p key={opcion.id} className="flex items-center gap-2">{campo.es_correcta ? <CircleCheck className="size-4 text-primary" /> : <CircleX className="size-4 text-error" />}{opcion.texto}</p>)}
                      <p className="text-body-md text-on-surface-variant">Respuesta correcta: {campo.opciones_correctas.map((opcion) => opcion.texto).join(', ') || '—'}</p>
                    </div>
                  )}
                  {campo.tipo === 'NUMERICA' && <p className="text-label-sm text-primary">{campo.es_correcta ? 'Correcta' : 'Incorrecta'} · {campo.puntaje} puntos</p>}
                </div>
              ))}
            </div>
            {pregunta.comentario && <div className="mt-4 rounded border-l-4 border-primary bg-secondary-container/50 p-3"><p className="text-label-sm text-on-surface-variant">Comentario del docente</p><p className="mt-1 whitespace-pre-wrap">{pregunta.comentario}</p></div>}
          </Tarjeta>
        ))}
      </>}
    </div>
  )
}

export default Revision
