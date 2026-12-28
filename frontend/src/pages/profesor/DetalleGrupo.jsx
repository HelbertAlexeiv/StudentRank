import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Tarjeta from '@/components/Tarjeta'

function DetalleGrupo() {
  const { grupoId } = useParams()
  const navigate = useNavigate()
  const [grupo, setGrupo] = useState(null)
  const [form, setForm] = useState({ nombre: '', email: '', password: '', participantes: [] })
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get(`/grupos/${grupoId}/`)
      .then((datos) => {
        if (!activo) return
        setGrupo(datos)
        setForm({ nombre: datos.nombre, email: datos.email, password: '', participantes: datos.participantes })
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [grupoId])

  function cambiarParticipante(indice, campo, valor) {
    setForm((actual) => ({
      ...actual,
      participantes: actual.participantes.map((persona, i) => i === indice ? { ...persona, [campo]: valor } : persona),
    }))
  }

  async function guardar(evento) {
    evento.preventDefault()
    setGuardando(true)
    setMensaje('')
    setError('')
    try {
      const payload = {
        nombre: form.nombre,
        email: form.email,
        participantes: form.participantes,
      }
      if (form.password) payload.password = form.password
      const actualizado = await api.patch(`/grupos/${grupoId}/`, payload)
      setGrupo(actualizado)
      // Los participantes nuevos ya traen id; sin él, el siguiente guardado los crearía de nuevo.
      setForm({ nombre: actualizado.nombre, email: actualizado.email, password: '', participantes: actualizado.participantes })
      setMensaje('Los cambios del grupo se guardaron correctamente.')
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar() {
    if (!window.confirm(`¿Eliminar la cuenta de ${grupo.nombre}?`)) return
    try {
      await api.delete(`/grupos/${grupoId}/`)
      navigate('/profesor/grupos', {
        replace: true,
        state: { mensaje: `Se eliminó la cuenta de ${grupo.nombre}.` },
      })
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando grupo…</p>
  if (!grupo) return <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error || 'No se encontró el grupo.'}</p>

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/profesor/grupos" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Grupos</Link>
      <header><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Administración de grupo</p><h1 className="mt-1 font-headline text-headline-lg">{grupo.nombre}</h1></header>
      <AvisoAccion mensaje={mensaje} error={error} />
      <Tarjeta titulo="Datos de la cuenta">
        <form className="space-y-5" onSubmit={guardar}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre del grupo" maxLength={100} required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            <Campo etiqueta="Correo de acceso" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Campo etiqueta="Cambiar contraseña" type="password" minLength={8} ayuda="Déjalo vacío para conservar la contraseña actual." value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-headline text-title-lg">Participantes</h2><Boton variante="secundario" onClick={() => setForm({ ...form, participantes: [...form.participantes, { nombres: '', apellidos: '' }] })}><Plus className="size-4" /> Agregar</Boton></div>
            {form.participantes.map((persona, indice) => (
              <div key={persona.id ? `id-${persona.id}` : `nuevo-${indice}`} className="grid gap-3 rounded border border-outline-variant p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Campo etiqueta="Nombres" maxLength={100} required value={persona.nombres} onChange={(e) => cambiarParticipante(indice, 'nombres', e.target.value)} />
                <Campo etiqueta="Apellidos" maxLength={100} required value={persona.apellidos} onChange={(e) => cambiarParticipante(indice, 'apellidos', e.target.value)} />
                {form.participantes.length > 1 && <button type="button" className="mt-6 flex size-10 items-center justify-center rounded text-error hover:bg-error-container" aria-label="Quitar participante" onClick={() => setForm({ ...form, participantes: form.participantes.filter((_, i) => i !== indice) })}><Trash2 className="size-5" /></button>}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-between gap-3"><Boton variante="peligro" onClick={eliminar}>Eliminar grupo</Boton><Boton type="submit" cargando={guardando}>Guardar cambios</Boton></div>
        </form>
      </Tarjeta>
    </div>
  )
}

export default DetalleGrupo
