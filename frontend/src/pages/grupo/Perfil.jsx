import { useEffect, useState } from 'react'
import { Plus, Trash2, Users } from 'lucide-react'
import { useAuth } from '@/auth-context'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Tarjeta from '@/components/Tarjeta'

function Perfil() {
  const { actualizarUsuario } = useAuth()
  const [grupo, setGrupo] = useState(null)
  const [nombre, setNombre] = useState('')
  const [participantes, setParticipantes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get('/grupo/perfil/')
      .then((datos) => {
        if (!activo) return
        setGrupo(datos)
        setNombre(datos.nombre)
        setParticipantes(datos.participantes)
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [])

  async function guardar(evento) {
    evento.preventDefault()
    setGuardando(true)
    setMensaje('')
    setError('')
    try {
      const actualizado = await api.patch('/grupo/perfil/', { nombre, participantes })
      setGrupo(actualizado)
      const usuario = await api.get('/auth/me/')
      actualizarUsuario(usuario)
      setMensaje('Los datos del grupo se guardaron correctamente.')
    } catch (fallo) {
      setError(Object.values(fallo.campos || {}).flat().join(' ') || fallo.message)
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando perfil…</p>
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Cuenta compartida</p><h1 className="mt-1 font-headline text-headline-lg">Mi grupo</h1><p className="mt-2 text-body-md text-on-surface-variant">Actualiza el nombre y la lista de participantes del equipo.</p></header>
      <AvisoAccion mensaje={mensaje} error={error} />
      {grupo && <Tarjeta titulo="Perfil del grupo" acciones={<Users className="size-5 text-primary" />}>
        <form className="space-y-5" onSubmit={guardar}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre del grupo" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <Campo etiqueta="Correo de acceso" type="email" value={grupo.email} disabled ayuda="Para cambiar el correo, solicita ayuda a tu docente." />
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3"><h2 className="font-headline text-title-lg">Participantes</h2><Boton variante="secundario" onClick={() => setParticipantes([...participantes, { nombres: '', apellidos: '' }])}><Plus className="size-4" /> Agregar</Boton></div>
            {participantes.map((persona, indice) => (
              <div key={persona.id || indice} className="grid gap-3 rounded border border-outline-variant p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Campo etiqueta="Nombres" required value={persona.nombres} onChange={(e) => setParticipantes(participantes.map((item, i) => i === indice ? { ...item, nombres: e.target.value } : item))} />
                <Campo etiqueta="Apellidos" required value={persona.apellidos} onChange={(e) => setParticipantes(participantes.map((item, i) => i === indice ? { ...item, apellidos: e.target.value } : item))} />
                {participantes.length > 1 && <button type="button" className="mt-6 rounded p-2 text-error hover:bg-error-container" aria-label="Quitar participante" onClick={() => setParticipantes(participantes.filter((_, i) => i !== indice))}><Trash2 className="size-5" /></button>}
              </div>
            ))}
          </div>
          <div className="flex justify-end"><Boton type="submit" cargando={guardando}>Guardar cambios</Boton></div>
        </form>
      </Tarjeta>}
    </div>
  )
}

export default Perfil
