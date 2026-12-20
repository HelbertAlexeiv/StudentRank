import { Link } from 'react-router'
import PantallaPendiente from '@/components/PantallaPendiente'

function Login() {
  return (
    <PantallaPendiente titulo="Iniciar sesión" requerimientos="RF-05, RF-06">
      {/* Accesos provisionales mientras no hay login. */}
      <div className="mt-4 flex flex-wrap gap-4 text-label-lg text-primary underline">
        <Link to="/profesor">Entrar como profesor</Link>
        <Link to="/grupo">Entrar como grupo</Link>
        <Link to="/registro">Registro</Link>
        <Link to="/recuperar">Recuperar contraseña</Link>
      </div>
    </PantallaPendiente>
  )
}

export default Login
