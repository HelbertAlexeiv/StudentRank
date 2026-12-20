import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

/**
 * Ventana modal sobre <dialog>: el navegador retiene el foco y bloquea el fondo.
 *
 * <Modal abierto={abierto} titulo="Enviar reto" onCerrar={() => setAbierto(false)}
 *   acciones={<Boton onClick={enviar}>Enviar</Boton>}>
 *   No podrás cambiar tus respuestas.
 * </Modal>
 *
 * Se cierra con la X o Escape, no al hacer clic fuera, para no perder lo escrito.
 * El contenido se desmonta al cerrar, así que un formulario vuelve a empezar vacío.
 */
function Modal({ abierto, titulo, onCerrar, acciones, children }) {
  const dialogo = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    if (abierto) dialogo.current.showModal()
    else dialogo.current.close()
  }, [abierto])

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        evento.preventDefault()
        onCerrar()
      }}
      onClose={() => {
        // El navegador puede cerrarlo por su cuenta; así el estado no queda desfasado.
        if (abierto) onCerrar()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-lg bg-surface-container-lowest p-6 text-on-surface shadow-xl backdrop:bg-on-surface/50"
    >
      {abierto && (
        <>
          <h2 id={idTitulo} className="pr-10 font-headline text-headline-md">
            {titulo}
          </h2>
          <div className="mt-4">{children}</div>
          {acciones && <div className="mt-6 flex flex-wrap justify-end gap-2">{acciones}</div>}
          {/* Va al final para que el foco inicial caiga en el contenido y no en la X. */}
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onCerrar}
            className="absolute top-5 right-5 inline-flex size-9 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </>
      )}
    </dialog>
  )
}

export default Modal
