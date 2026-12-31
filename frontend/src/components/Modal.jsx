import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

const ANCHOS = {
  normal: 'max-w-lg',
  amplio: 'max-w-[720px]',
}

/**
 * Ventana modal sobre <dialog>: el navegador retiene el foco y bloquea el fondo.
 *
 * <Modal abierto={abierto} titulo="Enviar reto" onCerrar={() => setAbierto(false)}
 *   acciones={<Boton onClick={enviar}>Enviar</Boton>}>
 *   No podrás cambiar tus respuestas.
 * </Modal>
 *
 * `ancho`: normal | amplio (contenido en dos columnas).
 * Se cierra con la X o Escape, no al hacer clic fuera, para no perder lo escrito.
 * Si no cabe en la pantalla, solo se desplaza el contenido: título, X y acciones quedan fijos.
 * El contenido se desmonta al cerrar, así que un formulario vuelve a empezar vacío.
 */
function Modal({ abierto, titulo, onCerrar, acciones, ancho = 'normal', children }) {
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
      // `open:flex` y no `flex`: este último dejaría visible la ventana cerrada.
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col overflow-hidden rounded-lg bg-surface-container-lowest text-on-surface shadow-xl backdrop:bg-on-surface/50 open:flex ${ANCHOS[ancho]}`}
    >
      {abierto && (
        <>
          <h2 id={idTitulo} className="shrink-0 pt-6 pr-16 pb-3 pl-6 font-headline text-headline-md">
            {titulo}
          </h2>
          {/* El relleno evita que se recorte el borde de foco de lo que está en la orilla. */}
          <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-1 pb-6">{children}</div>
          {acciones && <div className="flex shrink-0 flex-wrap justify-end gap-2 px-6 pb-6">{acciones}</div>}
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
