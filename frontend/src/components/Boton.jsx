import { LoaderCircle } from 'lucide-react'

const VARIANTES = {
  primario: 'bg-primary text-on-primary hover:bg-primary/90',
  secundario: 'border border-outline bg-surface-container-lowest text-primary hover:bg-surface-container-low',
  texto: 'text-primary hover:bg-surface-container',
  peligro: 'bg-error text-on-error hover:bg-error/90',
}

/**
 * <Boton onClick={guardar}>Guardar</Boton>
 * <Boton type="submit" cargando={enviando}>Enviar</Boton>
 * <Boton como={Link} to="/profesor/actividades/nueva">Nueva actividad</Boton>
 *
 * `variante`: primario | secundario | texto | peligro.
 * `cargando` muestra el indicador y bloquea el botón para evitar envíos dobles.
 */
function Boton({
  como: Componente = 'button',
  variante = 'primario',
  cargando = false,
  disabled,
  className = '',
  children,
  ...props
}) {
  const propsBoton =
    Componente === 'button'
      ? { type: 'button', disabled: disabled || cargando, 'aria-busy': cargando || undefined }
      : {}

  return (
    <Componente
      {...propsBoton}
      {...props}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded px-4 py-2 text-label-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTES[variante]} ${className}`}
    >
      {cargando && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </Componente>
  )
}

export default Boton
