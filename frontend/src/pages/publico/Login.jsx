import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ArrowRight, LockKeyhole } from 'lucide-react'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import { useAuth } from '@/auth-context'

function Login() {
  const { usuario, iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  if (usuario) return <Navigate to={usuario.rol === 'PROFESOR' ? '/profesor/cursos' : '/grupo/cursos'} replace />

  async function enviar(evento) {
    evento.preventDefault()
    setCargando(true)
    setError('')
    try {
      const usuario = await iniciarSesion(email, password)
      navigate(location.state?.desde || (usuario.rol === 'PROFESOR' ? '/profesor/cursos' : '/grupo/cursos'), { replace: true })
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
      <AvisoAccion mensaje={location.state?.mensaje} error={error} />
      <div className="mb-6 flex size-12 items-center justify-center rounded-full bg-secondary-container text-primary">
        <LockKeyhole className="size-6" aria-hidden="true" />
      </div>
      <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">UIS Académico</p>
      <h1 className="mt-2 font-headline text-headline-lg">Iniciar sesión</h1>
      <p className="mt-2 text-body-md text-on-surface-variant">Ingresa a tus cursos, actividades y rankings.</p>
      <form className="mt-6 space-y-4" onSubmit={enviar}>
        <Campo etiqueta="Correo electrónico" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo etiqueta="Contraseña" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <Boton type="submit" cargando={cargando} className="w-full">Ingresar a la plataforma <ArrowRight className="size-4" /></Boton>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-body-md">
        <Link className="text-primary underline" to="/recuperar">Olvidé mi contraseña</Link>
        <Link className="text-primary underline" to="/registro">Crear cuenta de grupo</Link>
      </div>
      <div className="mt-6 border-t border-outline-variant pt-4 text-center text-body-md">
        <Link to="/demo" className="text-primary underline">Explorar la demostración</Link>
      </div>
    </section>
  )
}

export default Login
