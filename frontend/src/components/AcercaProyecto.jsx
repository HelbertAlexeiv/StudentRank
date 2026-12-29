import { useState } from 'react'
import { Info } from 'lucide-react'
import Modal from '@/components/Modal'

// Pendiente: nombres de quienes desarrollan el proyecto y del cliente.
const EQUIPO = []
const CLIENTE = ''

/**
 * Botón sobre fondo verde que abre la información del proyecto.
 *
 * <AcercaProyecto />
 */
function AcercaProyecto() {
  const [abierto, setAbierto] = useState(false)

  return (
    // `text-left` para que la ventana no herede el centrado del panel.
    <div className="text-left">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setAbierto(true)}
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/25 px-5 py-2 text-label-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Info className="size-4" aria-hidden="true" />
        Equipo y cliente · Acerca del proyecto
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
