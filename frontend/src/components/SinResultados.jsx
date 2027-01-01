import { SearchX } from 'lucide-react'
import Boton from '@/components/Boton'

/** <SinResultados titulo={`Ningún curso coincide con “${busqueda}”`} onLimpiar={() => setBusqueda('')} /> */
function SinResultados({ titulo, onLimpiar }) {
  return (
    <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
      <SearchX className="mx-auto size-8 text-primary" aria-hidden="true" />
      <h2 className="mt-3 font-headline text-title-lg wrap-anywhere">{titulo}</h2>
      <p className="mt-1 text-body-md text-on-surface-variant">Revisa la escritura o prueba con menos palabras.</p>
      <Boton variante="secundario" className="mt-4" onClick={onLimpiar}>Limpiar búsqueda</Boton>
    </div>
  )
}

export default SinResultados
