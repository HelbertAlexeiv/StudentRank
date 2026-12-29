import { useEffect, useId, useRef, useState } from 'react'
import { api } from '@/api/cliente'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Modal from '@/components/Modal'
import SelectorColor from '@/components/SelectorColor'

/**
 * Edita los datos de un curso y permite archivarlo (RF-08).
 *
 * <ModalEditarCurso abierto={abierto} curso={curso} onCerrar={cerrar}
 *   onGuardado={actualizar} onArchivar={archivar} onError={setError} />
 *
 * `onArchivar` archiva o reactiva; si falla, su error se muestra dentro de la ventana.
 */
function ModalEditarCurso({ abierto, curso, onCerrar, onGuardado, onArchivar, onError }) {
  const idFormulario = useId()
  // null mientras no se haya cambiado nada: se muestran los datos del curso.
  const [cambios, setCambios] = useState(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const sigueAbierto = useRef(abierto)
  const datos = cambios ?? {
    nombre: curso.nombre,
    semestre: curso.semestre,
    descripcion: curso.descripcion,
    color: curso.color,
  }

  useEffect(() => {
    sigueAbierto.current = abierto
  }, [abierto])

  function cambiar(campo, valor) {
    setCambios({ ...datos, [campo]: valor })
    setError('')
  }

  function cerrar() {
    setCambios(null)
    setError('')
    onCerrar()
  }

  function mostrarFallo(fallo) {
    if (sigueAbierto.current) setError(fallo.message)
    else onError(fallo.message)
  }

  async function guardar(evento) {
    evento.preventDefault()
    setError('')
    setGuardando(true)
    try {
      onGuardado(await api.patch(`/cursos/${curso.id}/`, datos))
      cerrar()
    } catch (fallo) {
      mostrarFallo(fallo)
    } finally {
      setGuardando(false)
    }
  }

  async function archivar() {
    setError('')
    try {
      if (await onArchivar()) cerrar()
    } catch (fallo) {
      mostrarFallo(fallo)
    }
  }

  return (
    <Modal
      abierto={abierto}
      titulo="Editar curso"
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante={curso.archivado ? 'secundario' : 'peligro'} className="mr-auto" onClick={archivar}>
            {curso.archivado ? 'Reactivar curso' : 'Archivar curso'}
          </Boton>
          <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
          <Boton type="submit" form={idFormulario} cargando={guardando}>Guardar</Boton>
        </>
      }
    >
      <form id={idFormulario} className="flex flex-col gap-4" onSubmit={guardar}>
        {error && (
          <p role="alert" className="rounded bg-error-container p-3 text-body-md text-on-error-container">
            {error}
          </p>
        )}
        <Campo etiqueta="Nombre del curso" maxLength={100} required value={datos.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />
        <Campo etiqueta="Semestre" maxLength={20} required value={datos.semestre} onChange={(e) => cambiar('semestre', e.target.value)} />
        <SelectorColor valor={datos.color} onCambiar={(color) => cambiar('color', color)} />
        <Campo como="textarea" etiqueta="Descripción (opcional)" rows={2} value={datos.descripcion} onChange={(e) => cambiar('descripcion', e.target.value)} />
      </form>
    </Modal>
  )
}

export default ModalEditarCurso
