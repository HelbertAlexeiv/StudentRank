import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { api, borrarTokens, guardarTokens, hayTokens } from '@/api/cliente'
import { ContextoAuth, useAuth } from '@/auth-context'

export function ProveedorAuth({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(
    !window.location.pathname.startsWith('/demo') && hayTokens(),
  )

  useEffect(() => {
    if (window.location.pathname.startsWith('/demo') || !hayTokens()) return undefined
    let activo = true
    api.get('/auth/me/')
      .then((datos) => {
        if (activo) setUsuario(datos)
      })
      .catch(() => {
        borrarTokens()
        if (activo) setUsuario(null)
      })
      .finally(() => {
        if (activo) setCargando(false)
      })
    const expirada = () => setUsuario(null)
    window.addEventListener('studentrank:sesion-expirada', expirada)
    return () => {
      activo = false
      window.removeEventListener('studentrank:sesion-expirada', expirada)
    }
  }, [])

  const value = useMemo(() => ({
    usuario,
    cargando,
    iniciarSesion: async (email, password) => {
      const tokens = await api.post('/auth/login/', { email, password })
      guardarTokens(tokens)
      const cuenta = await api.get('/auth/me/')
      setUsuario(cuenta)
      return cuenta
    },
    registrar: async (datos) => {
      await api.post('/auth/registro/', datos)
      const tokens = await api.post('/auth/login/', { email: datos.email, password: datos.password })
      guardarTokens(tokens)
      const cuenta = await api.get('/auth/me/')
      setUsuario(cuenta)
      return cuenta
    },
    cerrarSesion() {
      borrarTokens()
      setUsuario(null)
    },
    actualizarUsuario: setUsuario,
  }), [usuario, cargando])

  return <ContextoAuth.Provider value={value}>{children}</ContextoAuth.Provider>
}

export function RutaProtegida({ rol, children }) {
  const { usuario, cargando } = useAuth()
  const location = useLocation()
  if (cargando) {
    return <div className="mx-auto max-w-7xl px-6 py-20 text-center text-on-surface-variant">Cargando StudentRank…</div>
  }
  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname }} />
  if (rol && usuario.rol !== rol) {
    return <Navigate to={usuario.rol === 'PROFESOR' ? '/profesor' : '/grupo'} replace />
  }
  return children
}
