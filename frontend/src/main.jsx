import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { router } from './routes'
import { ProveedorAuth } from './auth'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ProveedorAuth>
      <RouterProvider router={router} />
    </ProveedorAuth>
  </StrictMode>,
)
