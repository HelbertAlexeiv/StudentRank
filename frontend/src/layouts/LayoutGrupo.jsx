import { Users } from 'lucide-react'
import { Outlet } from 'react-router'
import BarraSuperior from './BarraSuperior'

const ENLACES = [
  { a: '/grupo/cursos', texto: 'Mis Cursos' },
  { a: '/grupo/perfil', texto: 'Mi Grupo' },
]

function LayoutGrupo() {
  return (
    <>
      {/* nombreUsuario es provisional hasta que exista la sesión. */}
      <BarraSuperior
        rol="Grupo"
        IconoRol={Users}
        enlaces={ENLACES}
        nombreUsuario="Grupo Alfa"
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </>
  )
}

export default LayoutGrupo
