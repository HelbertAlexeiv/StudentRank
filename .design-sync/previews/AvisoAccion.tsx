import { AvisoAccion } from 'frontend'

// El aviso se desvanece a los 5 s; aquí queda fijo para poder verlo.
const Fijo = ({ children }) => (
  <div className="min-h-40">
    <style>{'.aviso-accion-temporal { animation: none }'}</style>
    {children}
  </div>
)

export const Exito = () => (
  <Fijo><AvisoAccion mensaje="Actividad guardada como borrador." /></Fijo>
)

export const Fallo = () => (
  <Fijo><AvisoAccion error="No se pudo guardar. Revisa la conexión e inténtalo de nuevo." /></Fijo>
)
