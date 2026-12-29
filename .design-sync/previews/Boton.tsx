import { Boton } from 'frontend'
import { Plus, Trash2 } from 'lucide-react'

const Fila = ({ children }) => <div className="flex flex-wrap items-center gap-3 p-2">{children}</div>

export const Variantes = () => (
  <Fila>
    <Boton>Guardar</Boton>
    <Boton variante="secundario">Cancelar</Boton>
    <Boton variante="texto">Editar</Boton>
    <Boton variante="peligro">Eliminar grupo</Boton>
  </Fila>
)

export const Estados = () => (
  <Fila>
    <Boton cargando>Enviando</Boton>
    <Boton disabled>Publicar ranking</Boton>
    <Boton variante="secundario" disabled>Exportar</Boton>
  </Fila>
)

export const ConIconoYEnlace = () => (
  <Fila>
    <Boton>
      <Plus className="size-4" aria-hidden="true" />
      Nueva actividad
    </Boton>
    <Boton variante="secundario">
      <Trash2 className="size-4" aria-hidden="true" />
      Quitar
    </Boton>
    <Boton como="a" variante="texto" href="#ranking">Ver ranking</Boton>
  </Fila>
)
