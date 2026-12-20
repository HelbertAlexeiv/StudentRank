import { Presentation } from 'lucide-react'
import { Outlet } from 'react-router'
import BarraSuperior from './BarraSuperior'

const ENLACES = [
  { a: '/profesor/cursos', texto: 'Mis Cursos' },
  { a: '/profesor/grupos', texto: 'Inscritos y Grupos' },
  { a: '/profesor/actividades', texto: 'Actividades' },
  { a: '/profesor/rankings', texto: 'Rankings' },
]

function LayoutProfesor() {
  return (
    <>
      {/* nombreUsuario es provisional hasta que exista la sesión. */}
      <BarraSuperior
        rol="Profesor"
        IconoRol={Presentation}
        enlaces={ENLACES}
        nombreUsuario="Carlos Ramírez"
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </>
  )
}

export default LayoutProfesor
