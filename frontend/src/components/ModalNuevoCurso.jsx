import { useEffect, useId, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '@/api/cliente'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Modal from '@/components/Modal'
import SelectorColor from '@/components/SelectorColor'

const VACIO = { nombre: '', semestre: '', color: 'verde', descripcion: '' }

const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Formulario de curso nuevo en una ventana modal (RF-08).
 *
 * <ModalNuevoCurso abierto={abierto} cursos={cursos} onCerrar={cerrar}
 *   onCreado={agregar} onError={setError} />
 *
 * `cursos` sirve para avisar de un nombre y semestre repetidos sin ir al servidor.
 * Los errores se muestran dentro de la ventana; `onError` solo se usa si la
 * cerraron mientras se guardaba.
 */
function ModalNuevoCurso({ abierto, cursos, onCerrar, onCreado, onError }) {
  const idFormulario = useId()
  const [datos, setDatos] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const sigueAbierto = useRef(abierto)

  useEffect(() => {
    sigueAbierto.current = abierto
  }, [abierto])

  function cambiar(campo, valor) {
    setDatos((actuales) => ({ ...actuales, [campo]: valor }))
    setErrores((actuales) => ({ ...actuales, [campo]: '', general: '' }))
  }

  function cerrar() {
    setDatos(VACIO)
    setErrores({})
    onCerrar()
  }

  async function crear(evento) {
    evento.preventDefault()
    const nombre = datos.nombre.trim()
    const semestre = datos.semestre.trim()
    const repetido = cursos.some(
      (curso) => igual(curso.nombre, nombre) && igual(curso.semestre, semestre),
    )
    const nuevos = {
      nombre: !nombre
        ? 'Escribe el nombre del curso.'
        : repetido ? 'Ya existe un curso con ese nombre y semestre.' : '',
      semestre: semestre ? '' : 'Escribe el semestre.',
    }
    setErrores(nuevos)
    if (nuevos.nombre || nuevos.semestre) return

    setGuardando(true)
    try {
      const curso = await api.post('/cursos/', {
        nombre,
        semestre,
        descripcion: datos.descripcion.trim(),
        color: datos.color,
      })
      onCreado(curso)
      cerrar()
    } catch (fallo) {
      if (!sigueAbierto.current) {
        onError(fallo.message)
        return
      }
      const { campos = {} } = fallo
      setErrores(campos.nombre || campos.semestre ? campos : { general: fallo.message })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={abierto}
      titulo="Nuevo curso"
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
          <Boton type="submit" form={idFormulario} cargando={guardando}>
            <Plus className="size-4" aria-hidden="true" /> Crear curso
          </Boton>
        </>
      }
    >
      <form id={idFormulario} className="flex flex-col gap-4" onSubmit={crear} noValidate>
        <p className="text-body-md text-on-surface-variant">
          Al crearlo tendrá un código para invitar hasta 15 grupos.
        </p>
        {errores.general && (
          <p role="alert" className="rounded bg-error-container p-3 text-body-md text-on-error-container">
            {errores.general}
          </p>
        )}
        <Campo
          etiqueta="Nombre del curso"
          placeholder="Cálculo Diferencial"
          maxLength={100}
          required
          value={datos.nombre}
          error={errores.nombre}
          onChange={(e) => cambiar('nombre', e.target.value)}
        />
        <Campo
          etiqueta="Semestre"
          placeholder="2026-2"
          maxLength={20}
          required
          value={datos.semestre}
          error={errores.semestre}
          onChange={(e) => cambiar('semestre', e.target.value)}
        />
        <SelectorColor valor={datos.color} onCambiar={(color) => cambiar('color', color)} />
        <Campo
          como="textarea"
          etiqueta="Descripción (opcional)"
          placeholder="De qué trata el curso"
          rows={2}
          value={datos.descripcion}
          onChange={(e) => cambiar('descripcion', e.target.value)}
        />
      </form>
    </Modal>
  )
}

export default ModalNuevoCurso
