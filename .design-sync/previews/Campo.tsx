import { Campo } from 'frontend'

export const Formulario = () => (
  <div className="flex max-w-md flex-col gap-4 p-2">
    <Campo etiqueta="Nombre del grupo" name="nombre" defaultValue="Los Analistas" required />
    <Campo etiqueta="Correo" type="email" name="email" placeholder="grupo@correo.com" ayuda="Se usa para iniciar sesión." />
    <Campo como="select" etiqueta="Curso" name="curso">
      <option>Ingeco J2</option>
      <option>Ingeco H1</option>
    </Campo>
  </div>
)

export const ErrorYDeshabilitado = () => (
  <div className="flex max-w-md flex-col gap-4 p-2">
    <Campo etiqueta="Puntaje total" type="number" name="puntaje" defaultValue="120" error="El puntaje va de 1 a 100." required />
    <Campo como="textarea" etiqueta="Instrucciones" name="instrucciones" rows={3} defaultValue="Resuelvan en grupo. Solo hay un intento." />
    <Campo etiqueta="Código de invitación" name="codigo" defaultValue="J2-7F3K" disabled />
  </div>
)
