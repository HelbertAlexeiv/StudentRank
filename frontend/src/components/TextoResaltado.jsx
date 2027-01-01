import { partesResaltadas } from '@/busqueda'

/** <TextoResaltado texto={curso.nombre} busqueda={busqueda} /> marca lo que coincide con la búsqueda. */
function TextoResaltado({ texto, busqueda }) {
  return partesResaltadas(texto, busqueda).map((parte, indice) =>
    parte.resaltada ? (
      <mark key={indice} className="rounded-sm bg-secondary-container text-inherit">{parte.texto}</mark>
    ) : (
      parte.texto
    ),
  )
}

export default TextoResaltado
