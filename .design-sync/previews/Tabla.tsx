import { Tabla } from 'frontend'

const COLUMNAS = [
  { clave: 'posicion', titulo: 'Puesto', numerica: true },
  { clave: 'nombre', titulo: 'Grupo' },
  { clave: 'puntaje', titulo: 'Puntaje', numerica: true },
  { clave: 'nota', titulo: 'Nota', numerica: true, celda: (fila) => fila.nota.toFixed(2) },
]

const FILAS = [
  { id: 1, posicion: 1, nombre: 'Los Analistas', puntaje: 95, nota: 5 },
  { id: 2, posicion: 2, nombre: 'Flujo de Caja', puntaje: 90, nota: 4.7 },
  { id: 3, posicion: 3, nombre: 'Tasa Interna', puntaje: 90, nota: 4.4 },
  { id: 4, posicion: 4, nombre: 'Sin envío', puntaje: 0, nota: 0 },
]

export const Ranking = () => <Tabla descripcion="Ranking del reto" columnas={COLUMNAS} filas={FILAS} />

export const Vacia = () => (
  <Tabla descripcion="Envíos del reto" columnas={COLUMNAS} filas={[]} vacio="Aún no hay envíos." />
)
