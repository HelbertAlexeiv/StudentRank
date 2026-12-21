import { Outlet, useLocation } from 'react-router'
import logotipo from '@/assets/Logotipo.webp'

/** Pantallas sin barra ni menú: acceso, resolución de un reto y página no encontrada. */
function LayoutSimple() {
  const { pathname } = useLocation()
  if (pathname === '/login') return <Outlet />

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <img src={logotipo} alt="StudentRank" className="mb-8 h-6 w-auto" />
      <Outlet />
    </main>
  )
}

export default LayoutSimple
