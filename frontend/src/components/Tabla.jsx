/**
 * const COLUMNAS = [
 *   { clave: 'nombre', titulo: 'Grupo' },
 *   { clave: 'nota', titulo: 'Nota', numerica: true, celda: (fila) => fila.nota.toFixed(2) },
 * ]
 * <Tabla descripcion="Ranking del reto" columnas={COLUMNAS} filas={grupos} />
 *
 * `descripcion` la leen los lectores de pantalla. `claveFila` es el campo que identifica
 * cada fila. `vacio` es el texto que se muestra sin filas.
 */
function Tabla({ descripcion, columnas, filas, claveFila = 'id', vacio = 'No hay datos.' }) {
  const alineacion = (columna) => (columna.numerica ? 'text-right tabular-nums' : 'text-left')

  return (
    <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
      <table className="w-full text-body-md">
        <caption className="sr-only">{descripcion}</caption>
        <thead className="bg-surface-container-low text-label-lg text-on-surface-variant">
          <tr>
            {columnas.map((columna) => (
              <th
                key={columna.clave}
                scope="col"
                className={`px-4 py-3 whitespace-nowrap ${alineacion(columna)}`}
              >
                {columna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {filas.map((fila) => (
            <tr key={fila[claveFila]}>
              {columnas.map((columna) => (
                <td key={columna.clave} className={`px-4 py-3 ${alineacion(columna)}`}>
                  {columna.celda ? columna.celda(fila) : fila[columna.clave]}
                </td>
              ))}
            </tr>
          ))}
          {filas.length === 0 && (
            <tr>
              <td
                colSpan={columnas.length}
                className="px-4 py-8 text-center text-on-surface-variant"
              >
                {vacio}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export default Tabla
