// Mismos códigos que Reto.Estado en backend/retos/models.py (RF-19).
const ESTADOS = {
  BORRADOR: { texto: 'Borrador', clase: 'bg-surface-container-high text-on-surface-variant' },
  PROGRAMADO: { texto: 'Programado', clase: 'bg-secondary-container text-on-secondary-container' },
  ABIERTO: { texto: 'Abierto', clase: 'bg-primary text-on-primary' },
  CERRADO: { texto: 'Cerrado', clase: 'bg-on-surface-variant text-surface-container-lowest' },
  CALIFICADO: {
    texto: 'Calificado',
    clase: 'border border-primary bg-surface-container-lowest text-primary',
  },
  RANKING_PUBLICADO: { texto: 'Ranking publicado', clase: 'bg-tertiary text-on-tertiary' },
}

/** Estado de un reto: <EtiquetaEstado estado={reto.estado} /> */
function EtiquetaEstado({ estado }) {
  const { texto, clase } = ESTADOS[estado]

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-label-sm whitespace-nowrap ${clase}`}
    >
      {texto}
    </span>
  )
}

export default EtiquetaEstado
