import { EtiquetaEstado } from 'frontend'

export const CicloDelReto = () => (
  <div className="flex flex-wrap items-center gap-2 p-2">
    {['BORRADOR', 'PROGRAMADO', 'ABIERTO', 'CERRADO', 'CALIFICADO', 'RANKING_PUBLICADO'].map((estado) => (
      <EtiquetaEstado key={estado} estado={estado} />
    ))}
  </div>
)
