import { createContext, useContext } from 'react'

export const ContextoAuth = createContext(null)

export function useAuth() {
  const context = useContext(ContextoAuth)
  if (!context) throw new Error('useAuth debe usarse dentro de ProveedorAuth.')
  return context
}
