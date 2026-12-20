/** Marcador de una pantalla sin construir. Bórralo de la página al implementarla. */
function PantallaPendiente({ titulo, requerimientos, children }) {
  return (
    <section>
      <h1 className="font-headline text-headline-lg">{titulo}</h1>
      <div className="mt-6 rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest p-6 text-on-surface-variant">
        <p>Pantalla pendiente.</p>
        <p className="mt-1 text-body-md">Requerimientos: {requerimientos}</p>
        {children}
      </div>
    </section>
  )
}

export default PantallaPendiente
