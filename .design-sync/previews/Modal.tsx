import { Boton, Modal } from 'frontend'

export const ConfirmarEnvio = () => (
  <Modal
    abierto
    titulo="Enviar reto"
    onCerrar={() => {}}
    acciones={
      <>
        <Boton variante="secundario">Seguir respondiendo</Boton>
        <Boton>Enviar</Boton>
      </>
    }
  >
    <p className="text-body-lg">Después de enviar no podrás cambiar tus respuestas.</p>
  </Modal>
)
