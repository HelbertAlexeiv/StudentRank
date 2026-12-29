import { Check } from 'lucide-react'
import { COLORES_CURSO } from '@/colores-curso'

/** Color identificador de un curso: <SelectorColor valor={color} onCambiar={setColor} /> */
function SelectorColor({ valor, onCambiar }) {
  const elegido = COLORES_CURSO.find((color) => color.valor === valor) ?? COLORES_CURSO[0]

  return (
    <fieldset>
      <legend className="mb-1 text-label-lg">
        Color identificador: <span className="text-on-surface-variant">{elegido.nombre}</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {COLORES_CURSO.map((color) => (
          <label key={color.valor} className="relative cursor-pointer">
            <input
              type="radio"
              name="color"
              value={color.valor}
              checked={valor === color.valor}
              onChange={() => onCambiar(color.valor)}
              className="peer sr-only"
            />
            <span className="flex size-11 items-center justify-center rounded-full border-2 border-transparent p-1 peer-checked:border-on-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
              <span className={`flex size-full items-center justify-center rounded-full ${color.fondo}`}>
                {valor === color.valor && <Check className={`size-4 ${color.marca}`} aria-hidden="true" />}
              </span>
            </span>
            <span className="sr-only">{color.nombre}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default SelectorColor
