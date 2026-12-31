import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'

const LARGO_CODIGO = 8
const SIMBOLOS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*'
// Una letra por casilla.
const PALABRAS = { valido: 'INSCRITO', invalido: 'INVÁLIDO' }

// Tiempos de la animación, en milisegundos. Los de cada transición están en index.css.
const CAMBIO_LETRAS = 50
const MINIMO_REVUELTO = 400
const ENTRE_LETRAS = 75
const MOSTRAR_PALABRA = 1500

function limpiarCodigo(texto) {
  return texto.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, LARGO_CODIGO)
}

function letrasAlAzar(cantidad) {
  return Array.from({ length: cantidad }, () => SIMBOLOS[Math.floor(Math.random() * SIMBOLOS.length)]).join('')
}

/**
 * Código de invitación de un curso, con una casilla por carácter.
 *
 * <CampoCodigo etiqueta="Código para unirse a un curso" value={codigo} onCambio={setCodigo}
 *   estado={estado} onRevelado={avisar} onFin={reiniciar} required />
 *
 * Es un solo control de texto, invisible, encima de las casillas: así se puede pegar el código
 * completo y los lectores de pantalla lo leen como un campo normal.
 * `onCambio` recibe el código ya limpio: en mayúsculas y sin espacios ni guiones.
 *
 * `estado`: escribir | verificando | valido | invalido. Mientras verifica, las casillas se unen y
 * giran letras al azar; con el resultado se forma la palabra. `onRevelado` avisa cuando la palabra
 * está completa y `onFin` cuando termina de mostrarse: ahí hay que volver a "escribir".
 */
function CampoCodigo({ etiqueta, value, onCambio, estado = 'escribir', onRevelado, onFin, className = '', ...props }) {
  const id = useId()
  const control = useRef(null)
  const inicio = useRef(0)
  const [texto, setTexto] = useState('')
  const [fijas, setFijas] = useState(0)
  const [saliente, setSaliente] = useState('')
  const ocupado = estado !== 'escribir'
  const visible = ocupado ? texto || value : value
  const activa = ocupado ? -1 : Math.min(value.length, LARGO_CODIGO - 1)

  const revelar = useEffectEvent(() => onRevelado?.())
  const terminar = useEffectEvent(() => {
    setTexto('')
    setFijas(0)
    setSaliente(PALABRAS[estado])
    if (estado === 'invalido') control.current.focus()
    onFin?.()
  })

  useEffect(() => {
    if (estado === 'escribir') return undefined
    const palabra = PALABRAS[estado]
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ahora = performance.now()
    if (!palabra) inicio.current = ahora
    // Aunque el servidor responda enseguida, las letras giran un mínimo antes de la palabra.
    const primeraLetra = Math.max(ahora, inicio.current + MINIMO_REVUELTO)
    let pausa

    function paso() {
      let listas = 0
      if (palabra) {
        const pasadas = Math.floor((performance.now() - primeraLetra) / ENTRE_LETRAS) + 1
        listas = sinMovimiento ? LARGO_CODIGO : Math.min(Math.max(pasadas, 0), LARGO_CODIGO)
      } else {
        setSaliente('')
        if (sinMovimiento) return
      }
      setFijas(listas)
      setTexto((palabra ?? '').slice(0, listas) + letrasAlAzar(LARGO_CODIGO - listas))
      if (listas < LARGO_CODIGO) {
        pausa = setTimeout(paso, CAMBIO_LETRAS)
        return
      }
      revelar()
      pausa = setTimeout(terminar, MOSTRAR_PALABRA)
    }

    pausa = setTimeout(paso, 0)
    return () => clearTimeout(pausa)
  }, [estado])

  // El cursor real no se ve, así que se deja siempre al final, donde lo muestran las casillas.
  function llevarCursorAlFinal({ currentTarget: campo }) {
    const { selectionStart, selectionEnd, value: escrito } = campo
    if (selectionStart === selectionEnd && selectionEnd !== escrito.length) {
      campo.setSelectionRange(escrito.length, escrito.length)
    }
  }

  // Pegar un código completo reemplaza lo que ya estaba escrito.
  function pegar(evento) {
    const pegado = limpiarCodigo(evento.clipboardData.getData('text'))
    if (!ocupado && pegado.length === LARGO_CODIGO) {
      evento.preventDefault()
      onCambio(pegado)
    }
  }

  const colorResultado = fijas > 0 && (estado === 'valido' ? 'casilla-valida' : 'casilla-invalida')
  const sacudir = estado === 'invalido' && fijas === LARGO_CODIGO

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-3 block text-center font-medium">{etiqueta}</label>
      <div className="group relative [--hueco:6px] sm:[--hueco:8px]">
        <div className={`grid grid-cols-8 gap-(--hueco) ${sacudir ? 'casillas-sacudida' : ''}`} aria-hidden="true">
          {Array.from({ length: LARGO_CODIGO }, (_, i) => (
            <div
              key={i}
              className={[
                'casilla-codigo relative flex h-12 items-center justify-center rounded border border-outline bg-surface-container-lowest text-xl font-medium sm:h-16 sm:rounded-lg sm:text-2xl',
                ocupado && 'casilla-unida',
                colorResultado,
                i === activa && 'group-focus-within:border-primary group-focus-within:ring-1 group-focus-within:ring-primary',
              ].filter(Boolean).join(' ')}
              // Las casillas se juntan hacia el centro sin cambiar de tamaño.
              style={ocupado ? { transform: `translateX(calc(${(LARGO_CODIGO - 1) / 2 - i} * var(--hueco)))` } : undefined}
            >
              {visible[i] && <span className={ocupado ? 'letra-llega' : 'letra-entra'}>{visible[i]}</span>}
              {i === activa && !value[i] && <span className="hidden h-6 w-0.5 rounded-full bg-primary group-focus-within:block" />}
              <span className={`absolute inset-0 flex items-center justify-center opacity-0 ${ocupado ? 'letra-sale' : saliente && 'letra-disuelve'}`}>
                {(ocupado ? value : saliente)[i]}
              </span>
            </div>
          ))}
        </div>
        <input
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          pattern={`.{${LARGO_CODIGO}}`}
          title={`El código tiene ${LARGO_CODIGO} caracteres.`}
          {...props}
          ref={control}
          id={id}
          type="text"
          value={value}
          readOnly={ocupado}
          onChange={(evento) => onCambio(limpiarCodigo(evento.target.value))}
          onSelect={llevarCursorAlFinal}
          onPaste={pegar}
          className="absolute inset-0 size-full cursor-text opacity-0"
        />
      </div>
    </div>
  )
}

export default CampoCodigo
