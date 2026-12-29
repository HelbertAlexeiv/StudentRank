import { useState } from 'react'
import { Info } from 'lucide-react'
import Modal from '@/components/Modal'

// Pendiente: nombres de quienes desarrollan el proyecto y del cliente.
const EQUIPO = []
const CLIENTE = ''

const VARIANTES = {
  verde: 'border-white/25 text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-white',
  clara: 'border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-primary focus-visible:outline-primary',
}

/**
 * Botón que abre la información del proyecto.
 *
 * <AcercaProyecto />
 * <AcercaProyecto variante="clara" texto="Acerca del equipo" />
 *
 * `variante`: verde (sobre fondo verde) | clara (sobre fondo claro).
 */
function AcercaProyecto({ variante = 'verde', texto = 'Equipo y cliente · Acerca del proyecto' }) {
  const [abierto, setAbierto] = useState(false)

  return (
    // `text-left` para que la ventana no herede el centrado del panel.
    <div className="text-left">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setAbierto(true)}
        className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 text-label-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${VARIANTES[variante]}`}
      >
        <Info className="size-4" aria-hidden="true" />
        {texto}
      </button>

      <Modal abierto={abierto} titulo="Acerca del proyecto" onCerrar={() => setAbierto(false)}>
        <p className="text-body-md text-on-surface-variant">
          StudentRank es una alternativa ligera a Moodle centrada en retos: el profesor publica
          retos con fecha y duración, cada grupo los resuelve una sola vez y cada reto genera su
          propio ranking y nota.
        </p>
        <h3 className="mt-5 font-headline text-title-lg">Equipo</h3>
        {EQUIPO.length ? (
          <ul className="mt-1 text-body-md">
            {EQUIPO.map((nombre) => (
              <li key={nombre}>{nombre}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-body-md text-on-surface-variant">Por completar</p>
        )}
        <h3 className="mt-5 font-headline text-title-lg">Cliente</h3>
        <p className={`mt-1 text-body-md ${CLIENTE ? '' : 'text-on-surface-variant'}`}>
          {CLIENTE || 'Por completar'}
        </p>
      </Modal>
    </div>
  )
}

export default AcercaProyecto
