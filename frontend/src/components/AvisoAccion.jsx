import { AlertCircle, CheckCircle2 } from 'lucide-react'

function AvisoAccion({ mensaje = '', error = '' }) {
  const texto = error || mensaje
  if (!texto) return null

  const esError = Boolean(error)
  const Icono = esError ? AlertCircle : CheckCircle2

  return (
    <div
      role={esError ? 'alert' : 'status'}
      aria-live={esError ? 'assertive' : 'polite'}
      className={`fixed left-1/2 top-20 z-[60] flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-start gap-3 rounded-lg border p-4 shadow-lg ${
        esError
          ? 'border-error bg-error-container text-on-error-container'
          : 'border-outline-variant bg-secondary-container text-on-secondary-container'
      }`}
    >
      <Icono className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p className="text-body-md">{texto}</p>
    </div>
  )
}

export default AvisoAccion
