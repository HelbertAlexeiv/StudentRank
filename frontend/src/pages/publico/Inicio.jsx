import { Navigate } from 'react-router'
import { useAuth } from '@/auth-context'

export default function Inicio() {
  const { usuario, cargando } = useAuth()
  if (cargando) return <p className="p-8 text-center text-on-surface-variant">Cargando StudentRank…</p>
  if (!usuario) return <Navigate to="/login" replace />
  return <Navigate to={usuario.rol === 'PROFESOR' ? '/profesor/cursos' : '/grupo/cursos'} replace />
}
