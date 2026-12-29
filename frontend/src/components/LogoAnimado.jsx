import { useState } from 'react'
import isotipo from '@/assets/Isotipo.webp'

// Cada pieza es el isotipo completo recortado a su zona (medidas sobre 498x512 px).
// El recorte va en la imagen para que se mueva con ella y no arrastre otras piezas.
const BASE = 'inset(91% -2% -2% -2%)'
const ESTRELLA = 'inset(0 34.5% 71.7% 34.5%)'
// `desde` es lo que baja una barra para quedar oculta detrás de la base.
const BARRAS = [
  { numero: 3, recorte: 'inset(28.3% 0 7.2% 65.5%)', desde: '37%', retraso: '0s', duracion: '0.5s' },
  { numero: 2, recorte: 'inset(28.3% 65.5% 7.2% 0)', desde: '47%', retraso: '0.4s', duracion: '0.7s' },
  { numero: 1, recorte: 'inset(28.3% 34.5% 7.2% 34.5%)', desde: '63%', retraso: '0.9s', duracion: '0.7s' },
]

function Pieza({ recorte, className = '', style, ...props }) {
  return (
    <img
      src={isotipo}
      alt=""
      className={`absolute inset-0 size-full ${className}`}
      style={{ clipPath: recorte, ...style }}
      {...props}
    />
  )
}

/**
 * Isotipo que se arma una vez al montarse y queda quieto: suben las barras 3, 2 y 1
 * y aparece la estrella.
 *
 * <LogoAnimado className="h-full" />
 */
function LogoAnimado({ className = '' }) {
  // La animación empieza cuando la imagen ya cargó, para que no se pierda el principio.
  const [listo, setListo] = useState(false)

  return (
    <span className={`relative block aspect-[498/512] ${listo ? 'logo-animado' : 'invisible'} ${className}`}>
      <Pieza recorte={BASE} onLoad={() => setListo(true)} />
      {/* Nada de las barras se ve por debajo del borde superior de la base. */}
      <span className="absolute inset-0" style={{ clipPath: 'inset(0 0 7.2% 0)' }}>
        {BARRAS.map(({ numero, recorte, desde, retraso, duracion }) => (
          <Pieza
            key={numero}
            recorte={recorte}
            className="logo-barra"
            style={{ '--desde': desde, animationDelay: retraso, animationDuration: duracion }}
          />
        ))}
      </span>
      <Pieza recorte={ESTRELLA} className="logo-estrella" />
    </span>
  )
}

export default LogoAnimado
