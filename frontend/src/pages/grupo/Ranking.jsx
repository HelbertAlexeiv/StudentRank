import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Trophy } from 'lucide-react'
import { api } from '@/api/cliente'
import Tarjeta from '@/components/Tarjeta'

function Ranking() {
  const { cursoId, retoId } = useParams()
  const [ranking, setRanking] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get(`/cursos/${cursoId}/rankings/${retoId}/`)
      .then((datos) => { if (activo) setRanking(datos) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
    return () => { activo = false }
  }, [cursoId, retoId])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to={`/grupo/cursos/${cursoId}`} className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Volver al curso</Link>
      {error && <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error}</p>}
      {ranking && <>
        <header><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">{ranking.curso}</p><h1 className="mt-1 font-headline text-headline-lg">{ranking.reto}</h1><p className="mt-2 text-body-md text-on-surface-variant">Tabla de posiciones de los grupos de tu curso.</p></header>
        <Tarjeta titulo="Tabla de posiciones" acciones={<Trophy className="size-5 text-primary" />}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead><tr className="border-b border-outline-variant text-label-sm text-on-surface-variant"><th className="px-3 py-3">Posición</th><th className="px-3 py-3">Grupo</th><th className="px-3 py-3">Puntaje</th><th className="px-3 py-3">Enviado</th><th className="px-3 py-3">Nota</th></tr></thead>
              <tbody>{ranking.filas.map((fila) => (
                <tr key={fila.grupo_id} className={`border-b border-outline-variant last:border-0 ${fila.grupo_id === ranking.grupo_id ? 'bg-secondary-container/40' : ''}`}>
                  <td className="px-3 py-3 font-mono">{fila.posicion}</td><td className="px-3 py-3 font-semibold">{fila.grupo}</td><td className="px-3 py-3">{fila.puntaje}</td><td className="px-3 py-3 text-body-md">{fila.enviado_en ? new Date(fila.enviado_en).toLocaleString('es-CO') : 'Sin envío'}</td><td className="px-3 py-3 font-mono">{Number(fila.nota).toFixed(2)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="mt-4 text-body-md text-on-surface-variant">Las posiciones incluyen grupos sin envío. Los nombres de participantes son privados.</p>
        </Tarjeta>
      </>}
    </div>
  )
}

export default Ranking
