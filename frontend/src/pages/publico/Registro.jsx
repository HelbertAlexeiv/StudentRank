import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus, Trash2 } from 'lucide-react'
import { useAuth } from '@/auth-context'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'

function Registro() {
  const { registrar } = useAuth()
  const navigate = useNavigate()
  const [datos, setDatos] = useState({ email: '', password: '', nombre: '' })
  const [participantes, setParticipantes] = useState([{ nombres: '', apellidos: '' }])
  const [error, setError] = useState(null)
  const [cargando, setCargando] = useState(false)
  const errores = error?.campos ?? {}
  const erroresFila = (indice) => error?.datos?.participantes?.[indice]
  const cambiar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value })
  const cambiarParticipante = (indice, campo, valor) => setParticipantes((actuales) =>
    actuales.map((item, i) => i === indice ? { ...item, [campo]: valor } : item),
  )

  async function enviar(evento) {
    evento.preventDefault()
    setCargando(true)
    setError(null)
    try {
      await registrar({ ...datos, participantes })
      navigate('/grupo/cursos', {
        replace: true,
        state: { mensaje: `La cuenta del grupo ${datos.nombre.trim()} se creó correctamente.` },
      })
    } catch (fallo) {
      setError(fallo)
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
      <AvisoAccion error={error?.message} />
      <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">StudentRank · Registro de grupos</p>
      <h1 className="mt-2 font-headline text-headline-lg">Crear cuenta de grupo</h1>
      <p className="mt-2 text-body-md text-on-surface-variant">Registra una cuenta compartida para tu equipo. Los participantes no necesitan crear cuentas individuales.</p>
      <form className="mt-6 space-y-5" onSubmit={enviar}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre del grupo" maxLength={100} error={errores.nombre} required value={datos.nombre} onChange={cambiar('nombre')} />
          <Campo etiqueta="Correo electrónico" type="email" error={errores.email} required autoComplete="email" value={datos.email} onChange={cambiar('email')} />
        </div>
        <Campo etiqueta="Contraseña" type="password" error={errores.password} required minLength={8} autoComplete="new-password" value={datos.password} onChange={cambiar('password')} />
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-headline text-title-lg">Participantes</h2>
            <Boton variante="secundario" onClick={() => setParticipantes([...participantes, { nombres: '', apellidos: '' }])}><Plus className="size-4" /> Agregar</Boton>
          </div>
          {errores.participantes && <p role="alert" className="text-body-md text-error">{errores.participantes}</p>}
          {participantes.map((participante, indice) => (
            <div className="grid gap-3 rounded border border-outline-variant p-3 sm:grid-cols-[1fr_1fr_auto]" key={indice}>
              <Campo etiqueta={`Nombres · integrante ${indice + 1}`} maxLength={100} error={erroresFila(indice)?.nombres?.[0]} required value={participante.nombres} onChange={(e) => cambiarParticipante(indice, 'nombres', e.target.value)} />
              <Campo etiqueta="Apellidos" maxLength={100} error={erroresFila(indice)?.apellidos?.[0]} required value={participante.apellidos} onChange={(e) => cambiarParticipante(indice, 'apellidos', e.target.value)} />
              {participantes.length > 1 && <button type="button" className="mt-6 rounded p-2 text-error hover:bg-error-container" aria-label="Quitar participante" onClick={() => { setError(null); setParticipantes(participantes.filter((_, i) => i !== indice)) }}><Trash2 className="size-5" /></button>}
            </div>
          ))}
        </div>
        <Boton type="submit" cargando={cargando} className="w-full">Crear cuenta</Boton>
      </form>
      <p className="mt-5 text-body-md">¿Ya tienes una cuenta? <Link to="/login" className="text-primary underline">Inicia sesión</Link></p>
    </section>
  )
}

export default Registro
