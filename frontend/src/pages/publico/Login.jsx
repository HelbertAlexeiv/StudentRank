import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { AlertCircle, ClipboardCheck, Eye, EyeOff, Trophy, Users } from 'lucide-react'
import AcercaProyecto from '@/components/AcercaProyecto'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import LogoAnimado from '@/components/LogoAnimado'
import { useAuth } from '@/auth-context'

const ESTILO_CAMPO = '[&_input]:min-h-11 [&_input]:rounded-md sm:[&_input]:text-body-md'

const PASOS = [
  { icono: Users, texto: 'Resuelve retos en grupo' },
  { icono: Trophy, texto: 'Compite en el ranking' },
  { icono: ClipboardCheck, texto: 'Consulta tus notas' },
]

const ESTILO_ENLACE =
  'rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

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
    <main className="flex min-h-dvh flex-col bg-surface-container-lowest lg:grid lg:grid-cols-[1fr_1.07fr]">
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

      <section className="flex flex-1 flex-col items-center px-6 py-8 sm:px-10 lg:justify-center">
        <AvisoAccion mensaje={location.state?.mensaje} />

        <div className="w-full max-w-sm">
          <h1 className="font-headline text-headline-lg lg:text-display-lg">Inicia sesión</h1>
          <p className="mt-2 text-body-lg text-on-surface-variant">
            Usa la cuenta de tu grupo o la de docente.
          </p>

          <form className="mt-8" onSubmit={enviar}>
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
              required
              sinAsterisco
              // Edge agrega su propio botón para ver la contraseña; ya está el nuestro.
              className={`mt-4 [&_input::-ms-reveal]:hidden ${ESTILO_CAMPO}`}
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
            <p className="mt-2 text-right text-body-md">
              <Link className={ESTILO_ENLACE} to="/recuperar">¿Olvidaste tu contraseña?</Link>
            </p>

            {/* El error se queda junto al formulario hasta el siguiente intento. */}
            {error && (
              <div role="alert" className="mt-4 flex items-start gap-3 rounded-md bg-error-container p-3 text-body-md text-on-error-container">
                <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}

            <Boton type="submit" cargando={cargando} className="mt-5 min-h-12 w-full rounded-md!">
              Ingresar
            </Boton>
          </form>

          <div className="mt-8 space-y-3 border-t border-outline-variant pt-6 text-body-md text-on-surface-variant">
            <p>
              ¿Tu grupo no tiene cuenta? <Link className={ESTILO_ENLACE} to="/registro">Crear cuenta de grupo</Link>
            </p>
            <p>
              ¿Quieres ver cómo funciona? <Link className={ESTILO_ENLACE} to="/demo">Abrir la demostración</Link>
            </p>
          </div>
        </div>

        <div className="mt-10 lg:hidden">
          <AcercaProyecto variante="clara" texto="Acerca del proyecto" />
        </div>
      </section>
    </main>
  )
}

export default Login
