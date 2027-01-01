import { useRef } from 'react'
import { Search, X } from 'lucide-react'

/**
 * Barra para filtrar una lista mientras se escribe. La vista guarda el texto y filtra
 * con `coincide` de `@/busqueda`.
 *
 * <BarraBusqueda
 *   etiqueta="Buscar en mis cursos"
 *   placeholder="Buscar por nombre, semestre o código"
 *   valor={busqueda}
 *   onCambio={setBusqueda}
 *   encontrados={visibles.length}
 *   total={cursos.length}
 * />
 *
 * `etiqueta` solo la leen los lectores de pantalla. La X y la tecla Esc borran el texto.
 */
function BarraBusqueda({ etiqueta, placeholder, valor, onCambio, encontrados, total, disabled = false, className = '' }) {
  const campo = useRef(null)
  const buscando = valor.trim() !== ''

  function limpiar() {
    onCambio('')
    campo.current.focus()
  }

  return (
    <div
      role="search"
      className={`group flex h-11 w-full max-w-140 items-center rounded border border-outline -outline-offset-2 outline-primary has-[input:focus]:outline-2 ${disabled ? 'bg-surface-container' : 'bg-surface-container-lowest'} ${className}`}
    >
      <label className="flex h-full min-w-0 flex-1 items-center gap-3 pl-3.5">
        <Search className="size-5 shrink-0 text-on-surface-variant group-has-[input:focus]:text-primary" aria-hidden="true" />
        <span className="sr-only">{etiqueta}</span>
        <input
          ref={campo}
          type="search"
          autoComplete="off"
          placeholder={placeholder}
          value={valor}
          disabled={disabled}
          onChange={(evento) => onCambio(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === 'Escape' && valor) {
              evento.preventDefault()
              onCambio('')
            }
          }}
          className="h-full min-w-0 flex-1 appearance-none bg-transparent text-body-lg text-ellipsis outline-none placeholder:text-on-surface-variant/80 disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      {buscando && (
        <span className="pl-3 text-label-sm whitespace-nowrap text-on-surface-variant" aria-hidden="true">
          {encontrados} de {total}
        </span>
      )}
      {valor && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          title="Limpiar búsqueda"
          onClick={limpiar}
          className="flex h-full w-11 shrink-0 items-center justify-center rounded text-on-surface-variant hover:text-on-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <X className="size-4.5" aria-hidden="true" />
        </button>
      )}
      <span role="status" className="sr-only">
        {buscando ? `${encontrados} de ${total} resultados` : ''}
      </span>
    </div>
  )
}

export default BarraBusqueda
