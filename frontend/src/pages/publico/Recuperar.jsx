import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'

function Recuperar() {
  const [email, setEmail] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setCargando(true)
    setError('')
    try {
      const respuesta = await api.post('/auth/password-reset/', { email })
      setMensaje(respuesta.detail)
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
      <AvisoAccion mensaje={mensaje} error={error} />
      <h1 className="font-headline text-headline-lg">Recuperar contraseña</h1>
      <p className="mt-2 text-body-md text-on-surface-variant">Te enviaremos instrucciones al correo asociado a tu cuenta.</p>
      <form className="mt-6 space-y-4" onSubmit={enviar}>
        <Campo etiqueta="Correo electrónico" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Boton type="submit" cargando={cargando} className="w-full">Enviar instrucciones</Boton>
      </form>
      <Link to="/login" className="mt-5 inline-block text-primary underline">Volver a iniciar sesión</Link>
    </section>
  )
}

export default Recuperar
