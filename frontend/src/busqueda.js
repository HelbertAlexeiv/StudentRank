// Búsqueda en listas ya cargadas: no distingue mayúsculas ni tildes.

// Quita la tilde carácter por carácter para que las posiciones coincidan con las del texto original.
function simplificar(texto) {
  return [...texto.normalize('NFC')].map((letra) => letra.normalize('NFD')[0].toLowerCase()).join('')
}

function palabrasDe(busqueda) {
  return simplificar(busqueda).split(/\s+/).filter(Boolean)
}

/** Indica si cada palabra buscada aparece en alguno de los `textos`. */
export function coincide(busqueda, textos) {
  const contenido = simplificar(textos.filter(Boolean).join(' '))
  return palabrasDe(busqueda).every((palabra) => contenido.includes(palabra))
}

/** Divide `texto` en partes { texto, resaltada } según las palabras buscadas. */
export function partesResaltadas(texto, busqueda) {
  const letras = [...texto.normalize('NFC')]
  const simple = simplificar(texto)
  const marcadas = letras.map(() => false)
  for (const palabra of palabrasDe(busqueda)) {
    for (let i = simple.indexOf(palabra); i !== -1; i = simple.indexOf(palabra, i + 1)) {
      marcadas.fill(true, i, i + palabra.length)
    }
  }
  const partes = []
  letras.forEach((letra, i) => {
    const ultima = partes.at(-1)
    if (ultima?.resaltada === marcadas[i]) ultima.texto += letra
    else partes.push({ texto: letra, resaltada: marcadas[i] })
  })
  return partes
}
