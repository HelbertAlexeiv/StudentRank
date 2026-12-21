import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Eye, Trophy } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Tarjeta from '@/components/Tarjeta'

function DetalleRanking() {
  const { cursoId, retoId } = useParams()
  const [ranking, setRanking] = useState(null)
  const [gruposSeleccionados, setGruposSeleccionados] = useState([])
  const [cargando, setCargando] = useState(true)
  const [publicando, setPublicando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  async function cargar() {
    try {
      setRanking(await api.get(`/cursos/${cursoId}/rankings/${retoId}/`))
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    let activo = true
    api.get(`/cursos/${cursoId}/rankings/${retoId}/`)
      .then((data) => {
        if (!activo) return
        setRanking(data)
        setGruposSeleccionados(data.filas.map((fila) => fila.grupo_id))
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [cursoId, retoId])

  const filasVisibles = ranking?.filas.filter((fila) => gruposSeleccionados.includes(fila.grupo_id)) || []

  async function publicar() {
    if (!window.confirm('Las notas quedarán visibles para los grupos inscritos en este curso. ¿Deseas publicarlas ahora?')) return
    setPublicando(true)
    setMensaje('')
    setError('')
    try {
      await api.post(`/cursos/${cursoId}/rankings/${retoId}/publicar/`, {})
      setMensaje('Las notas y el ranking se publicaron para los grupos de este curso.')
      await cargar()
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setPublicando(false)
    }
  }

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando ranking…</p>
  return (
    <div className="space-y-6">
      <Link to="/profesor/rankings" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Rankings</Link>
      <AvisoAccion mensaje={mensaje} error={error} />
      {ranking && (
        <>
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">{ranking.curso}</p>
              <h1 className="mt-1 font-headline text-headline-lg">{ranking.reto}</h1>
              <p className="mt-2 text-body-md text-on-surface-variant">
                {ranking.publicado
                  ? 'Las notas ya están visibles para los grupos.'
                  : ranking.puede_publicar
                    ? 'Revisa la vista previa y publica las notas cuando estén listas.'
                    : 'La vista previa solo la puede ver el docente. Para publicar, espera el cierre y califica todos los envíos.'}
              </p>
            </div>
            {!ranking.publicado && <Boton cargando={publicando} disabled={!ranking.puede_publicar} onClick={publicar} title={ranking.puede_publicar ? '' : 'Disponible al cerrar la actividad y calificar todos los envíos.'}><Eye className="size-4" /> Publicar notas al curso</Boton>}
          </header>
          <Tarjeta titulo={`Grupos incluidos en esta vista (${gruposSeleccionados.length}/${ranking.filas.length})`}>
            <p className="text-body-md text-on-surface-variant">
              Selecciona los grupos que quieres ver en la tabla. Esto solo filtra tu vista: las posiciones y notas se calculan con todos los grupos inscritos y no cambian.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Boton
                variante="secundario"
                disabled={gruposSeleccionados.length === ranking.filas.length}
                onClick={() => setGruposSeleccionados(ranking.filas.map((fila) => fila.grupo_id))}
              >
                Seleccionar todos
              </Boton>
              <Boton
                variante="secundario"
                disabled={gruposSeleccionados.length === 0}
                onClick={() => setGruposSeleccionados([])}
              >
                Limpiar selección
              </Boton>
            </div>
            {ranking.filas.length > 0 && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ranking.filas.map((fila) => (
                  <label key={fila.grupo_id} className="flex cursor-pointer items-center gap-3 rounded border border-outline-variant p-3 hover:bg-surface-container-low">
                    <input
                      type="checkbox"
                      checked={gruposSeleccionados.includes(fila.grupo_id)}
                      onChange={(evento) => setGruposSeleccionados((actuales) => (
                        evento.target.checked
                          ? [...actuales, fila.grupo_id]
                          : actuales.filter((grupoId) => grupoId !== fila.grupo_id)
                      ))}
                    />
                    <span className="min-w-0 truncate text-label-lg">{fila.grupo}</span>
                  </label>
                ))}
              </div>
            )}
          </Tarjeta>
          <Tarjeta titulo="Posiciones de equipos" acciones={<Trophy className="size-5 text-primary" />}>
            {filasVisibles.length === 0 ? (
              <p className="text-body-md text-on-surface-variant">Selecciona al menos un grupo para mostrar sus posiciones.</p>
            ) : <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead><tr className="border-b border-outline-variant text-label-sm text-on-surface-variant"><th className="px-3 py-3">Posición</th><th className="px-3 py-3">Grupo</th><th className="px-3 py-3">Puntaje</th><th className="px-3 py-3">Enviado</th><th className="px-3 py-3">Nota</th></tr></thead>
                <tbody>{filasVisibles.map((fila) => (
                  <tr key={fila.grupo_id} className="border-b border-outline-variant last:border-0">
                    <td className="px-3 py-3 font-mono">{fila.posicion}</td><td className="px-3 py-3 font-semibold">{fila.grupo}</td><td className="px-3 py-3">{fila.puntaje}</td><td className="px-3 py-3 text-body-md">{fila.enviado_en ? new Date(fila.enviado_en).toLocaleString('es-CO') : 'Sin envío'}</td><td className="px-3 py-3 font-mono">{Number(fila.nota).toFixed(2)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>}
          </Tarjeta>
        </>
      )}
    </div>
  )
}

export default DetalleRanking
