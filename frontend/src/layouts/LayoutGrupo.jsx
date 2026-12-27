import { Users } from 'lucide-react'
import { Outlet } from 'react-router'
import BarraSuperior from './BarraSuperior'

const ENLACES = [
  { a: '/grupo/cursos', texto: 'Mis Cursos' },
  { a: '/grupo/notas', texto: 'Mis notas' },
  { a: '/grupo/perfil', texto: 'Mi Grupo' },
]

function LayoutGrupo() {
  return (
    <>
      <BarraSuperior
        rol="Grupo"
        IconoRol={Users}
        enlaces={ENLACES}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </>
  )
}

export default LayoutGrupo
