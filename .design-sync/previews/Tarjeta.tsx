import { Boton, EtiquetaEstado, Tarjeta } from 'frontend'

export const Curso = () => (
  <Tarjeta titulo="Ingeco J2" acciones={<Boton variante="texto">Editar</Boton>}>
    <p className="text-body-md text-on-surface-variant">12 de 15 grupos inscritos</p>
  </Tarjeta>
)

export const Reto = () => (
  <Tarjeta titulo="Reto 3: Valor del dinero en el tiempo" acciones={<EtiquetaEstado estado="ABIERTO" />}>
    <p className="text-body-md text-on-surface-variant">Duración máxima: 45 minutos · Un solo intento</p>
    <Boton className="mt-4">Iniciar reto</Boton>
  </Tarjeta>
)

export const SinEncabezado = () => (
  <Tarjeta>
    <p className="text-body-lg">Todavía no perteneces a ningún curso. Usa un código de invitación para inscribirte.</p>
  </Tarjeta>
)
