import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Trophy } from 'lucide-react'
import { api } from '@/api/cliente'
import Tarjeta from '@/components/Tarjeta'

function Rankings() {
  const [rankings, setRankings] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get('/cursos/')
      .then((cursos) => Promise.all(cursos.map((curso) =>
        api.get(`/cursos/${curso.id}/rankings/`).then((datos) => datos),
      )))
      .then((listas) => { if (activo) setRankings(listas.flat()) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [])

  return (
    <div className="space-y-6">
      <header><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Resultados</p><h1 className="mt-1 font-headline text-headline-lg">Rankings y notas</h1><p className="mt-2 text-body-md text-on-surface-variant">Abre una actividad para revisar las notas y publicarlas. Los grupos no las verán hasta que las publiques.</p></header>
      {error && <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error}</p>}
      {cargando ? <p className="py-10 text-on-surface-variant">Cargando rankings…</p> : rankings.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {rankings.map((ranking) => (
            <Tarjeta key={`${ranking.curso_id}-${ranking.reto_id}`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-label-sm text-primary">{ranking.curso}</p><h2 className="mt-1 font-headline text-title-lg">{ranking.reto}</h2></div>
                <Trophy className="size-6 text-primary" />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className={`rounded-full px-3 py-1 text-label-sm ${
                  ranking.publicado
                    ? 'bg-tertiary text-on-tertiary'
                    : ranking.puede_publicar
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-surface-container text-on-surface-variant'
                }`}>
                  {ranking.publicado ? 'Notas publicadas' : ranking.puede_publicar ? 'Lista para publicar' : 'Pendiente de cierre o calificación'}
                </span>
                <Link to={`/profesor/rankings/${ranking.curso_id}/${ranking.reto_id}`} className="text-label-lg text-primary hover:underline">{ranking.publicado ? 'Ver notas' : 'Revisar y publicar'}</Link>
              </div>
            </Tarjeta>
          ))}
        </div>
      ) : <Tarjeta><p className="text-body-md text-on-surface-variant">No hay actividades asignadas a tus cursos.</p></Tarjeta>}
    </div>
  )
}

export default Rankings
