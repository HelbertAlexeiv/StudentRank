import { Link } from 'react-router'

function NoEncontrada() {
  return (
    <section>
      <h1 className="font-headline text-headline-lg">Página no encontrada</h1>
      <p className="mt-2 text-on-surface-variant">La dirección no existe o cambió.</p>
      <Link to="/" className="mt-4 inline-block text-label-lg text-primary underline">
        Volver al inicio
      </Link>
    </section>
  )
}

export default NoEncontrada
