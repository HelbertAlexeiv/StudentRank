import { useId } from 'react'

/**
 * Campo de formulario con etiqueta, ayuda y error.
 *
 * <Campo etiqueta="Correo" type="email" name="email" error={errores.email} required />
 * <Campo como="textarea" etiqueta="Instrucciones" name="instrucciones" rows={4} />
 * <Campo como="select" etiqueta="Curso" name="curso"><option value="1">J2</option></Campo>
 *
 * `className` se aplica al contenedor; las demás props van al control.
 */
function Campo({
  como: Control = 'input',
  etiqueta,
  ayuda,
  error,
  id,
  required,
  className = '',
  ...props
}) {
  const idGenerado = useId()
  const idControl = id ?? idGenerado
  const idAyuda = `${idControl}-ayuda`
  const idError = `${idControl}-error`
  const descripcion = [ayuda && idAyuda, error && idError].filter(Boolean).join(' ')
  const maxLength = props.maxLength ?? (props.type === 'email' ? 254 : undefined)

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={idControl} className="text-label-lg">
        {etiqueta}
        {required && (
          <span className="text-error" aria-hidden="true">
            {' *'}
          </span>
        )}
      </label>
      <Control
        {...props}
        id={idControl}
        required={required}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={descripcion || undefined}
        className={`min-h-10 w-full rounded border bg-surface-container-lowest px-3 py-2 text-body-lg placeholder:text-on-surface-variant/80 focus:outline-2 disabled:cursor-not-allowed disabled:bg-surface-container disabled:text-on-surface-variant ${
          error ? 'border-error focus:outline-error' : 'border-outline focus:outline-primary'
        }`}
      />
      {ayuda && (
        <p id={idAyuda} className="text-body-md text-on-surface-variant">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} role="alert" className="text-body-md text-error">
          {error}
        </p>
      )}
    </div>
  )
}

export default Campo
