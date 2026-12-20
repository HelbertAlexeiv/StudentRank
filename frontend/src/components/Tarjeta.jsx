/**
 * <Tarjeta titulo="Ingeco J2" acciones={<Boton variante="texto">Editar</Boton>}>
 *   Contenido
 * </Tarjeta>
 */
function Tarjeta({ titulo, acciones, className = '', children }) {
  return (
    <section
      className={`rounded-lg border border-outline-variant bg-surface-container-lowest p-4 sm:p-6 ${className}`}
    >
      {(titulo || acciones) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titulo && (
            <h2 className="min-w-0 font-headline text-title-lg wrap-break-word">{titulo}</h2>
          )}
          {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export default Tarjeta
