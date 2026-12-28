import { AlertCircle, CheckCircle2, X } from 'lucide-react'

function AvisoAccion({ mensaje = '', error = '' }) {
  const texto = error || mensaje
  if (!texto) return null

  const esError = Boolean(error)
  const Icono = esError ? AlertCircle : CheckCircle2

  return (
    <details
      key={`${esError ? 'error' : 'mensaje'}-${texto}`}
      open
      role={esError ? 'alert' : 'status'}
      aria-live={esError ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={`fixed left-1/2 top-20 z-[60] max-h-[calc(100dvh-6rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 overflow-y-auto break-words rounded-lg border p-4 shadow-lg ${
        esError
          ? 'border-error bg-error-container text-on-error-container'
          : 'border-primary/30 bg-secondary-container text-on-secondary-container'
      }`}
    >
      <summary className="absolute right-2 top-2 flex size-10 cursor-pointer list-none items-center justify-center rounded hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden" aria-label="Ocultar mensaje">
        <X className="size-5" aria-hidden="true" />
      </summary>
      <div className="flex items-start gap-3 pr-8">
        <Icono className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-body-md">{texto}</p>
      </div>
    </details>
  )
}

export default AvisoAccion
