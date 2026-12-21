import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, CalendarDays, Clock3, Trophy } from 'lucide-react'
import { api } from '@/api/cliente'
import Boton from '@/components/Boton'
import Tarjeta from '@/components/Tarjeta'
import EtiquetaEstado from '@/components/EtiquetaEstado'

function DetalleCurso() {
  const { cursoId } = useParams()
  const [curso, setCurso] = useState(null)
  const [retos, setRetos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get(`/cursos/${cursoId}/`), api.get(`/cursos/${cursoId}/retos/`)])
      .then(([cursoData, retosData]) => {
        setCurso(cursoData)
        setRetos(retosData)
      })
      .catch((fallo) => setError(fallo.message))
      .finally(() => setCargando(false))
  }, [cursoId])

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando curso…</p>
  if (error) return <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error}</p>

  return (
    <div className="space-y-7">
      <Link to="/grupo/cursos" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Mis cursos</Link>
      <header>
        <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">{curso.semestre}</p>
        <h1 className="mt-1 font-headline text-headline-lg">{curso.nombre}</h1>
        {curso.descripcion && <p className="mt-2 text-body-md text-on-surface-variant">{curso.descripcion}</p>}
      </header>
      <section>
        <h2 className="mb-4 font-headline text-title-lg">Actividades · {curso.nombre}</h2>
        {retos.length ? (
          <div className="space-y-4">
            {retos.map((reto) => {
              const miIntento = reto.mi_intento
              return (
                <Tarjeta key={reto.id}>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-headline text-title-lg">{reto.titulo}</h3>
                        <EtiquetaEstado estado={reto.estado} />
                      </div>
                      <p className="mt-2 text-body-md text-on-surface-variant">{reto.instrucciones || 'Lee las instrucciones antes de comenzar.'}</p>
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-label-sm text-on-surface-variant">
                        <span className="inline-flex items-center gap-1"><CalendarDays className="size-4" /> Cierra {new Date(reto.fecha_fin).toLocaleString('es-CO')}</span>
                        <span className="inline-flex items-center gap-1"><Clock3 className="size-4" /> Duración {reto.duracion_maxima}</span>
                        <span>{reto.puntaje_total} puntos</span>
                      </div>
                      {miIntento?.enviado && <p className="mt-2 text-label-sm text-primary">{miIntento.puntaje !== null
                        ? `Puntaje: ${miIntento.puntaje}`
                        : reto.revision_publicada
                          ? 'El docente habilitó la revisión de tu intento.'
                          : 'Envío recibido · el docente aún no ha habilitado la revisión.'}</p>}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {reto.estado === 'ABIERTO' && (
                        <Boton como={Link} to={`/grupo/cursos/${curso.id}/retos/${reto.id}`}>{miIntento?.enviado ? 'Ver intento' : miIntento ? 'Continuar intento' : 'Responder actividad'}</Boton>
                      )}
                      {reto.estado === 'CERRADO' && !miIntento?.enviado && <span className="rounded bg-surface-container px-3 py-2 text-label-sm text-on-surface-variant">Actividad cerrada</span>}
                      {reto.ranking_publicado && (
                        <Boton como={Link} variante="secundario" to={`/grupo/cursos/${curso.id}/retos/${reto.id}/ranking`}><Trophy className="size-4" /> Ranking</Boton>
                      )}
                      {miIntento?.enviado && reto.revision_publicada && <Boton como={Link} variante="secundario" to={`/grupo/cursos/${curso.id}/retos/${reto.id}/revision`}>Revisar respuestas</Boton>}
                    </div>
                  </div>
                </Tarjeta>
              )
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
            <h3 className="font-headline text-title-lg">No hay actividades asignadas</h3>
            <p className="mt-1 text-body-md text-on-surface-variant">Cuando tu docente publique un reto, aparecerá aquí.</p>
          </div>
        )}
      </section>
    </div>
  )
}

export default DetalleCurso
