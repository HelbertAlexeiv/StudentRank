import { useEffect, useId, useRef, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { api } from '@/api/cliente'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Modal from '@/components/Modal'

// `marca` es el color del chulo, con contraste suficiente sobre cada fondo.
const COLORES = [
  { valor: 'verde', nombre: 'Verde', fondo: 'bg-emerald-600', marca: 'text-white' },
  { valor: 'azul', nombre: 'Azul', fondo: 'bg-sky-600', marca: 'text-white' },
  { valor: 'violeta', nombre: 'Violeta', fondo: 'bg-violet-600', marca: 'text-white' },
  { valor: 'naranja', nombre: 'Naranja', fondo: 'bg-orange-500', marca: 'text-on-surface' },
  { valor: 'rojo', nombre: 'Rojo', fondo: 'bg-rose-600', marca: 'text-white' },
]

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
  const colorElegido = COLORES.find((color) => color.valor === datos.color)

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
        <fieldset>
          <legend className="mb-1 text-label-lg">
            Color identificador:{' '}
            <span className="text-on-surface-variant">{colorElegido.nombre}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {COLORES.map((color) => (
              <label key={color.valor} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="color"
                  value={color.valor}
                  checked={datos.color === color.valor}
                  onChange={() => cambiar('color', color.valor)}
                  className="peer sr-only"
                />
                <span className="flex size-11 items-center justify-center rounded-full border-2 border-transparent p-1 peer-checked:border-on-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                  <span className={`flex size-full items-center justify-center rounded-full ${color.fondo}`}>
                    {datos.color === color.valor && (
                      <Check className={`size-4 ${color.marca}`} aria-hidden="true" />
                    )}
                  </span>
                </span>
                <span className="sr-only">{color.nombre}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
