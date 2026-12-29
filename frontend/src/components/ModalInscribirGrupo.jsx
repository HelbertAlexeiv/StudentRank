import { useId, useState } from 'react'
import { api } from '@/api/cliente'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Modal from '@/components/Modal'

/**
 * Inscribe en el curso un grupo que ya existe (RF-10, RF-11).
 *
 * <ModalInscribirGrupo abierto={abierto} cursoId={id} grupos={disponibles}
 *   onCerrar={cerrar} onInscrito={recargar} />
 */
function ModalInscribirGrupo({ abierto, cursoId, grupos, onCerrar, onInscrito }) {
  const idFormulario = useId()
  const [grupoId, setGrupoId] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  function cerrar() {
    setGrupoId('')
    setError('')
    onCerrar()
  }

  async function inscribir(evento) {
    evento.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await api.post(`/cursos/${cursoId}/grupos/`, { grupo: Number(grupoId) })
      cerrar()
      onInscrito()
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={abierto}
      titulo="Inscribir grupo"
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
          <Boton type="submit" form={idFormulario} cargando={guardando}>Inscribir</Boton>
        </>
      }
    >
      <form id={idFormulario} className="flex flex-col gap-4" onSubmit={inscribir}>
        {error && (
          <p role="alert" className="rounded bg-error-container p-3 text-body-md text-on-error-container">
            {error}
          </p>
        )}
        <Campo como="select" etiqueta="Grupo disponible" required value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
          <option value="">Selecciona un grupo</option>
          {grupos.map((grupo) => <option key={grupo.id} value={grupo.id}>{grupo.nombre}</option>)}
        </Campo>
      </form>
    </Modal>
  )
}

export default ModalInscribirGrupo
