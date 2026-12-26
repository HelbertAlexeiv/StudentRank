import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '@/api/cliente'
import { useAuth } from '@/auth-context'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'

function Restablecer() {
  const { uid, token } = useParams()
  const navigate = useNavigate()
  const { cerrarSesion } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setCargando(true)
    setError('')
    try {
      await api.post('/auth/password-reset/confirm/', { uid, token, password })
      cerrarSesion()
      navigate('/login', { replace: true, state: { mensaje: 'La contraseña se actualizó. Inicia sesión.' } })
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
      <AvisoAccion error={error} />
      <h1 className="font-headline text-headline-lg">Crear nueva contraseña</h1>
      <form className="mt-6 space-y-4" onSubmit={enviar}>
        <Campo etiqueta="Nueva contraseña" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <Campo etiqueta="Confirmar contraseña" type="password" required value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} />
        <Boton type="submit" cargando={cargando} className="w-full">Actualizar contraseña</Boton>
      </form>
      <Link to="/login" className="mt-5 inline-block text-primary underline">Volver a iniciar sesión</Link>
    </section>
  )
}

export default Restablecer
