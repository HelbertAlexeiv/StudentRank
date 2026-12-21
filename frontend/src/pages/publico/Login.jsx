import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ArrowRight, LockKeyhole, Sparkles, Trophy, Users } from 'lucide-react'
import isotipo from '@/assets/Isotipo.webp'
import logotipo from '@/assets/Logotipo.webp'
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
    <main className="min-h-dvh bg-surface-container-low lg:grid lg:h-dvh lg:min-h-0 lg:grid-cols-[1.05fr_.95fr] lg:overflow-hidden">
      <aside className="relative hidden min-h-screen overflow-hidden bg-primary text-on-primary lg:flex lg:h-dvh lg:min-h-0">
        <div className="pointer-events-none absolute -right-36 -top-32 size-[30rem] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-12 -top-8 size-[22rem] rounded-full border border-white/10" />
        <div className="relative z-10 flex min-h-0 w-full flex-col justify-between p-8 xl:p-10">
          <div className="flex items-center gap-4">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-white p-2.5">
              <img src={isotipo} alt="" className="size-full object-contain" />
            </span>
            <div>
              <p className="font-headline text-title-lg text-white">StudentRank</p>
              <p className="text-label-sm text-white/75">Aprendizaje en equipo</p>
            </div>
          </div>

          <div className="max-w-xl py-8">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-label-sm text-white">
              <Sparkles className="size-4" aria-hidden="true" />
              Aprende · participa · progresa
            </p>
            <h2 className="mt-6 font-headline text-display-lg text-white xl:text-5xl xl:leading-tight">
              Los logros se construyen en equipo.
            </h2>
            <p className="mt-5 max-w-lg text-body-lg text-white/80">
              Organiza tus cursos, resuelve actividades y sigue el progreso de cada grupo en un solo lugar.
            </p>

            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                <Trophy className="size-5 text-lime-200" aria-hidden="true" />
                <p className="mt-3 text-label-lg text-white">Retos y rankings</p>
                <p className="mt-1 text-body-md text-white/70">Avances claros por actividad.</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                <Users className="size-5 text-lime-200" aria-hidden="true" />
                <p className="mt-3 text-label-lg text-white">Trabajo en grupo</p>
                <p className="mt-1 text-body-md text-white/70">Un espacio para aprender juntos.</p>
              </div>
            </div>
          </div>

          <p className="text-label-sm text-white/60">Tu espacio para aprender y avanzar.</p>
        </div>
      </aside>

      <section className="relative flex min-h-screen flex-col justify-center px-5 py-24 sm:px-8 lg:h-full lg:min-h-0 lg:px-8 lg:py-3 xl:px-12">
        <div className="absolute left-6 top-7 lg:hidden">
          <img src={logotipo} alt="StudentRank" className="h-6 w-auto" />
        </div>
        <AvisoAccion mensaje={location.state?.mensaje} error={error} />

        <div className="mx-auto w-full max-w-md rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-6 shadow-xl shadow-on-surface/5 sm:p-9 lg:p-6 xl:p-8">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary-container text-primary">
            <LockKeyhole className="size-6" aria-hidden="true" />
          </div>
          <p className="mt-6 text-label-sm font-semibold uppercase tracking-wide text-primary lg:mt-4">Qué bueno tenerte de vuelta</p>
          <h1 className="mt-2 font-headline text-headline-lg">Inicia sesión</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">Ingresa para continuar con tus cursos y actividades.</p>

          <form className="mt-7 space-y-5 lg:mt-5 lg:space-y-4" onSubmit={enviar}>
            <Campo
              etiqueta="Correo electrónico"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nombre@correo.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="space-y-2">
              <Campo
                etiqueta="Contraseña"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Escribe tu contraseña"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="flex justify-end">
                <Link className="text-label-lg text-primary hover:underline" to="/recuperar">¿Olvidaste tu contraseña?</Link>
              </div>
            </div>
            <Boton type="submit" cargando={cargando} className="min-h-12 w-full justify-between px-5">
              <span>Entrar a mi cuenta</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Boton>
          </form>

          <div className="mt-6 rounded-2xl bg-surface-container-low p-4 text-center lg:mt-4">
            <p className="text-body-md text-on-surface-variant">¿Tu grupo todavía no tiene cuenta?</p>
            <Link className="mt-1 inline-flex items-center gap-1 text-label-lg text-primary hover:underline" to="/registro">
              Crear cuenta de grupo <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 text-center lg:mt-4">
            <Link className="text-label-lg text-on-surface-variant underline decoration-outline-variant underline-offset-4 hover:text-primary" to="/demo">
              Explorar la demostración
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-label-sm text-on-surface-variant/80 lg:mt-3">Acceso para docentes y grupos inscritos</p>
      </section>
    </main>
  )
}

export default Login
