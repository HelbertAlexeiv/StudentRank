import { AcercaProyecto } from 'frontend'

export const SobreFondoClaro = () => (
  <div className="p-4">
    <AcercaProyecto variante="clara" texto="Acerca del equipo" />
  </div>
)

export const SobreFondoVerde = () => (
  <div className="rounded-lg bg-primary p-6">
    <AcercaProyecto />
  </div>
)
