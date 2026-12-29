import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ArrowRight, ClipboardCheck, Eye, EyeOff, Play, Trophy, Users } from 'lucide-react'
import AcercaProyecto from '@/components/AcercaProyecto'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import LogoAnimado from '@/components/LogoAnimado'
import { useAuth } from '@/auth-context'

const ESTILO_CAMPO = '[&_input]:min-h-11 [&_input]:rounded-md [&_input]:border-outline-variant sm:[&_input]:text-body-md'

const PASOS = [
  { icono: Users, texto: 'Resuelve retos en grupo' },
  { icono: Trophy, texto: 'Compite en el ranking' },
  { icono: ClipboardCheck, texto: 'Consulta tus notas' },
]

function Login() {
  const { usuario, iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verPassword, setVerPassword] = useState(false)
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
    <main className="flex min-h-dvh flex-col bg-surface-container-low lg:grid lg:grid-cols-[1fr_1.07fr]">
      <header className="flex items-center justify-center gap-3 bg-primary py-4.5 text-on-primary lg:hidden">
        <span className="flex size-11 items-center justify-center rounded-md bg-white p-1.5 shadow-md shadow-black/15">
          <LogoAnimado className="h-full" />
        </span>
        <p className="font-headline text-headline-md font-bold">StudentRank</p>
      </header>

      <aside className="hidden flex-col items-center bg-primary bg-[radial-gradient(circle_at_10%_15%,rgb(255_255_255/0.06),transparent_45%),radial-gradient(circle_at_85%_90%,rgb(255_255_255/0.06),transparent_45%)] p-10 text-center text-on-primary lg:flex">
        <div className="flex w-full flex-1 flex-col items-center justify-center">
          <span className="flex size-56 items-center justify-center rounded-[3.75rem] bg-white p-6 shadow-xl shadow-black/15">
            <LogoAnimado className="h-full" />
          </span>
          <p className="mt-7 font-headline text-5xl font-bold tracking-tight">StudentRank</p>
          <ul className="mt-10 flex w-full max-w-lg gap-3">
            {PASOS.map(({ icono: Icono, texto }) => (
              <li key={texto} className="flex flex-1 flex-col items-center gap-3">
                <span className="flex size-18 items-center justify-center rounded-full bg-white/12">
                  <Icono className="size-9" aria-hidden="true" />
                </span>
                <span className="text-title-lg text-balance">{texto}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-8">
          <AcercaProyecto />
        </div>
      </aside>

      <section className="flex flex-1 flex-col items-center px-5 py-6 sm:px-8 lg:min-h-dvh lg:justify-center lg:py-8">
        <AvisoAccion mensaje={location.state?.mensaje} error={error} />

        <div className="w-full max-w-[26.25rem] rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-5.5 shadow-xl shadow-on-surface/5 sm:p-8 lg:rounded-lg">
          <h1 className="font-headline text-2xl font-bold">Inicia sesión</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">
            Ingresa con la cuenta de tu grupo o docente para ver tus cursos y retos.
          </p>

          <form className="mt-6" onSubmit={enviar}>
            <Campo
              etiqueta="Correo electrónico"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nombre@correo.com"
              required
              sinAsterisco
              className={ESTILO_CAMPO}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Campo
              etiqueta="Contraseña"
              name="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Escribe tu contraseña"
              required
              sinAsterisco
              className={`mt-4 ${ESTILO_CAMPO}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              accion={
                <button
                  type="button"
                  className="flex size-9 items-center justify-center rounded text-on-surface-variant hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setVerPassword(!verPassword)}
                >
                  {verPassword ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                </button>
              }
            />
            <div className="mt-2 flex justify-end">
              <Link className="text-label-sm font-semibold text-primary hover:underline" to="/recuperar">¿Olvidaste tu contraseña?</Link>
            </div>
            <Boton type="submit" cargando={cargando} className="mt-4 min-h-11 w-full rounded-md!">
              Ingresar
              <ArrowRight className="size-4" aria-hidden="true" />
            </Boton>
          </form>

          <div className="mt-5 rounded-md border border-outline-variant/50 bg-surface-container-low/60 p-3 text-center">
            <p className="text-label-sm text-on-surface-variant">¿Tu grupo todavía no tiene cuenta?</p>
            <Link className="mt-1 inline-flex items-center gap-1 text-label-lg text-primary hover:underline" to="/registro">
              Crear cuenta de grupo <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4 flex items-center gap-3 text-label-sm text-on-surface-variant">
            <span className="h-px flex-1 bg-outline-variant/60" aria-hidden="true" />
            o solo mira cómo funciona
            <span className="h-px flex-1 bg-outline-variant/60" aria-hidden="true" />
          </div>
          <Boton como={Link} variante="secundario" to="/demo" className="mt-4 w-full rounded-md! border-outline-variant! max-lg:text-on-surface">
            <Play className="size-3.5 fill-current max-lg:text-primary" aria-hidden="true" />
            Explorar la demostración
          </Boton>
          <p className="mt-2 text-center text-label-sm text-on-surface-variant">Sin cuenta · con datos simulados</p>
        </div>

        <div className="mt-5 lg:hidden">
          <AcercaProyecto variante="clara" texto="Acerca del equipo · Equipo y cliente" />
        </div>
      </section>
    </main>
  )
}

export default Login
