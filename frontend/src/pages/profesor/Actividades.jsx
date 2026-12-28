import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Copy, FilePenLine, Plus, Trash2 } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Tarjeta from '@/components/Tarjeta'
import EtiquetaEstado from '@/components/EtiquetaEstado'

function Actividades() {
  const location = useLocation()
  const [retos, setRetos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [cambiandoVisibilidad, setCambiandoVisibilidad] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState(location.state?.mensaje || '')

  useEffect(() => {
    let activo = true
    api.get('/retos/')
      .then((datos) => { if (activo) setRetos(datos) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [])

  async function duplicar(reto) {
    setMensaje('')
    setError('')
    try {
      const copia = await api.post(`/retos/${reto.id}/duplicar/`, {})
      setRetos((actuales) => [copia, ...actuales])
      setMensaje(`Se duplicó la actividad ${copia.titulo}.`)
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function eliminar(reto) {
    if (!window.confirm(`¿Eliminar la actividad “${reto.titulo}”?`)) return
    setMensaje('')
    setError('')
    try {
      await api.delete(`/retos/${reto.id}/`)
      setRetos((actuales) => actuales.filter((item) => item.id !== reto.id))
      setMensaje(`Se eliminó la actividad ${reto.titulo}.`)
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function cambiarVisibilidad(reto) {
    const publicado = !reto.publicado
    const confirmacion = publicado
      ? `La actividad “${reto.titulo}” será visible para los grupos inscritos. ¿Continuar?`
      : `La actividad “${reto.titulo}” dejará de aparecer a los estudiantes. ¿Continuar?`
    if (!window.confirm(confirmacion)) return
    setCambiandoVisibilidad(reto.id)
    setMensaje('')
    setError('')
    try {
      const actualizada = await api.patch(`/retos/${reto.id}/`, { publicado })
      setRetos((actuales) => actuales.map((item) => item.id === reto.id ? actualizada : item))
      setMensaje(publicado
        ? `La actividad ${reto.titulo} ya es visible para los estudiantes.`
        : `La actividad ${reto.titulo} quedó oculta para los estudiantes.`)
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setCambiandoVisibilidad(null)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Panel docente</p>
          <h1 className="mt-1 font-headline text-headline-lg">Actividades</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">Crea retos, revisa sus envíos y administra su publicación.</p>
        </div>
        <Boton como={Link} to="/profesor/actividades/nueva"><Plus className="size-4" /> Crear actividad</Boton>
      </header>
      <AvisoAccion mensaje={mensaje} error={error} />
      {cargando ? <p className="py-10 text-on-surface-variant">Cargando actividades…</p> : retos.length ? (
        <div className="space-y-3">
          {retos.map((reto) => (
            <Tarjeta key={reto.id}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-title-lg">{reto.titulo}</h2>
                    <EtiquetaEstado estado={reto.estado} />
                  </div>
                  <p className="mt-2 text-body-md text-on-surface-variant">
                    {reto.cursos.length} cursos · {reto.preguntas.length} preguntas · {reto.puntaje_total} puntos · finaliza {new Date(reto.fecha_fin).toLocaleString('es-CO')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!reto.publicado ? (
                    <Boton variante="secundario" cargando={cambiandoVisibilidad === reto.id} onClick={() => cambiarVisibilidad(reto)}>Hacer visible</Boton>
                  ) : reto.bloqueado ? (
                    <span className="self-center text-label-sm text-on-surface-variant" role="status">Visible · no se puede ocultar con intentos registrados</span>
                  ) : (
                    <Boton variante="secundario" cargando={cambiandoVisibilidad === reto.id} onClick={() => cambiarVisibilidad(reto)}>Ocultar</Boton>
                  )}
                  <Boton como={Link} variante="secundario" to={`/profesor/actividades/${reto.id}`}><FilePenLine className="size-4" /> Editar</Boton>
                  <Boton variante="secundario" aria-label="Duplicar actividad" onClick={() => duplicar(reto)}><Copy className="size-4" /> Duplicar</Boton>
                  {reto.cursos.length > 0 && <Boton como={Link} variante="secundario" to={`/profesor/actividades/${reto.id}/envios?curso=${reto.cursos[0]}`}><span>Envíos</span></Boton>}
                  {!reto.bloqueado && <Boton variante="texto" className="text-error" aria-label="Eliminar actividad" onClick={() => eliminar(reto)}><Trash2 className="size-4" /></Boton>}
                </div>
              </div>
            </Tarjeta>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-10 text-center">
          <h2 className="font-headline text-title-lg">Aún no hay actividades</h2>
          <p className="mt-2 text-body-md text-on-surface-variant">Crea una actividad y asígnala a tus cursos.</p>
          <Boton como={Link} className="mt-5" to="/profesor/actividades/nueva"><Plus className="size-4" /> Crear actividad</Boton>
        </div>
      )}
    </div>
  )
}

export default Actividades
