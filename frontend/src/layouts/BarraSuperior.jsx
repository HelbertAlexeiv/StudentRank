import { useState } from 'react'
import { LogOut, Menu, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '@/auth-context'
import isotipo from '@/assets/Isotipo.webp'
import logotipo from '@/assets/Logotipo.webp'

const claseBotonIcono =
  'inline-flex size-9 shrink-0 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container'

function iniciales(nombre) {
  const palabras = nombre.trim().split(/\s+/)
  return palabras
    .slice(0, 2)
    .map((palabra) => palabra[0])
    .join('')
    .toUpperCase()
}

function Enlaces({ enlaces, onNavegar }) {
  return enlaces.map(({ a, texto }) => (
    <NavLink
      key={a}
      to={a}
      onClick={onNavegar}
      className={({ isActive }) =>
        `rounded px-4 py-2 text-label-lg whitespace-nowrap transition-colors ${
          isActive
            ? 'bg-surface-container text-primary'
            : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
        }`
      }
    >
      {texto}
    </NavLink>
  ))
}

/**
 * Barra compartida por las zonas de profesor y de grupo.
 * `enlaces` es una lista de { a, texto }; el primero es también el destino del logo.
 */
function BarraSuperior({ rol, IconoRol, enlaces, nombreUsuario }) {
  const [menuAbierto, setMenuAbierto] = useState(false)
  const { usuario, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const nombre = nombreUsuario || usuario?.grupo?.nombre || usuario?.email || 'Cuenta'
  const cerrarMenu = () => setMenuAbierto(false)

  return (
    <header
      className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest"
      onKeyDown={(evento) => evento.key === 'Escape' && cerrarMenu()}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 sm:gap-6">
          <Link to={enlaces[0].a} onClick={cerrarMenu} className="flex shrink-0 items-center gap-2">
            <img src={isotipo} alt="StudentRank" className="h-9 w-auto" />
            {/* En móvil no cabe junto al rol y los botones. */}
            <img src={logotipo} alt="" className="hidden h-5 w-auto sm:block" />
          </Link>

          <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container px-4 py-1 text-label-sm text-on-secondary-container">
            <IconoRol className="size-4" aria-hidden="true" />
            {rol}
          </span>

          <nav aria-label="Navegación principal" className="hidden items-center gap-1 lg:flex">
            <Enlaces enlaces={enlaces} />
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden max-w-48 truncate text-label-lg sm:block lg:hidden xl:block">
            {nombre}
          </span>
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-headline text-label-lg text-on-primary"
            aria-hidden="true"
          >
            {iniciales(nombre)}
          </div>
          <button
            type="button"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className={claseBotonIcono}
            onClick={() => {
              cerrarSesion()
              navigate('/login', { replace: true })
            }}
          >
            <LogOut className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`${claseBotonIcono} lg:hidden`}
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuAbierto}
            aria-controls="menu-movil"
            onClick={() => setMenuAbierto(!menuAbierto)}
          >
            {menuAbierto ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <nav
        id="menu-movil"
        aria-label="Navegación principal"
        hidden={!menuAbierto}
        className="border-t border-outline-variant px-4 py-3 sm:px-6 lg:hidden"
      >
        <div className="flex flex-col gap-1">
          <Enlaces enlaces={enlaces} onNavegar={cerrarMenu} />
        </div>
      </nav>
    </header>
  )
}

export default BarraSuperior
