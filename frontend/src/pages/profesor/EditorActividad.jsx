import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, ClipboardCheck, Eye, Plus, Trash2 } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Tarjeta from '@/components/Tarjeta'

function EditorActividad() {
  const { retoId } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const ahora = new Date()
  const [datos, setDatos] = useState({
    titulo: '',
    instrucciones: '',
    fecha_inicio: localIso(ahora),
    fecha_fin: localIso(new Date(ahora.getTime() + 7 * 86400000)),
    duracion_minutos: 30,
    puntaje_total: 100,
    publicado: false,
  })
  const [preguntas, setPreguntas] = useState([preguntaVacia(1)])
  const [cursos, setCursos] = useState([])
  const [cursosConIntentos, setCursosConIntentos] = useState([])
  const [seleccionados, setSeleccionados] = useState(search.get('curso') ? [Number(search.get('curso'))] : [])
  const [cargando, setCargando] = useState(Boolean(retoId))
  const [guardando, setGuardando] = useState(false)
  const [bloqueado, setBloqueado] = useState(false)
  const [error, setError] = useState('')
  const [vistaPrevia, setVistaPrevia] = useState(false)

  const puntajePreguntas = useMemo(
    () => preguntas.reduce(
      (suma, pregunta) => suma + Math.round((Number(pregunta.puntaje) || 0) * 100),
      0,
    ) / 100,
    [preguntas],
  )

  useEffect(() => {
    let activo = true
    api.get('/cursos/')
      .then((lista) => { if (activo) setCursos(lista) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
    if (retoId) {
      api.get(`/retos/${retoId}/`)
        .then((reto) => {
          if (!activo) return
          setDatos({
            titulo: reto.titulo,
            instrucciones: reto.instrucciones,
            fecha_inicio: localIso(new Date(reto.fecha_inicio)),
            fecha_fin: localIso(new Date(reto.fecha_fin)),
            duracion_minutos: duracionMinutos(reto.duracion_maxima),
            puntaje_total: reto.puntaje_total,
            publicado: reto.publicado,
          })
          setSeleccionados(reto.cursos)
          setCursosConIntentos(reto.cursos_con_intentos || [])
          setPreguntas(reto.preguntas.map((item) => ({
            orden: item.orden,
            enunciado: item.enunciado,
            puntaje: Number(item.puntaje),
            tipo: item.campos[0]?.tipo || 'ABIERTA',
            respuesta_numerica: item.campos[0]?.respuesta_numerica || '',
            tolerancia: item.campos[0]?.tolerancia || 0,
            opciones: (item.campos[0]?.opciones || []).map((opcion) => ({ texto: opcion.texto, es_correcta: opcion.es_correcta })),
          })))
          setBloqueado(reto.bloqueado)
        })
        .catch((fallo) => { if (activo) setError(fallo.message) })
        .finally(() => { if (activo) setCargando(false) })
    }
    return () => { activo = false }
  }, [retoId])

  function actualizar(campo, valor) {
    setDatos((actuales) => ({ ...actuales, [campo]: valor }))
  }

  function actualizarPregunta(indice, campo, valor) {
    setPreguntas((actuales) => actuales.map((item, i) => i === indice
      ? { ...item, [campo]: valor }
      : item))
  }

  function cambiarTipo(indice, tipo) {
    const pregunta = preguntas[indice]
    actualizarPregunta(indice, 'tipo', tipo)
    if (tipo.includes('SELECCION') && pregunta.opciones.length < 2) {
      actualizarPregunta(indice, 'opciones', [
        { texto: '', es_correcta: true },
        { texto: '', es_correcta: false },
      ])
    }
  }

  function actualizarOpcion(indice, opcionIndice, campo, valor) {
    const opciones = preguntas[indice].opciones.map((opcion, i) =>
      i === opcionIndice ? { ...opcion, [campo]: valor } : opcion,
    )
    actualizarPregunta(indice, 'opciones', opciones)
  }

  function agregarPregunta() {
    setPreguntas((actuales) => [...actuales, preguntaVacia(actuales.length + 1)])
  }

  function crearPayload() {
    const preguntasPayload = preguntas.map((pregunta, indice) => ({
      orden: indice + 1,
      enunciado: pregunta.enunciado.trim(),
      puntaje: Number(pregunta.puntaje),
      campos: [{
        orden: 1,
        tipo: pregunta.tipo,
        peso: 1,
        ...(pregunta.tipo === 'NUMERICA' ? {
          respuesta_numerica: Number(pregunta.respuesta_numerica),
          tolerancia: Number(pregunta.tolerancia),
        } : {}),
        ...(pregunta.tipo.includes('SELECCION') ? {
          opciones: pregunta.opciones.map((opcion, opcionIndice) => ({
            orden: opcionIndice + 1,
            texto: opcion.texto.trim(),
            es_correcta: opcion.es_correcta,
          })),
        } : {}),
      }],
    }))
    return {
      ...datos,
      fecha_inicio: new Date(datos.fecha_inicio).toISOString(),
      fecha_fin: new Date(datos.fecha_fin).toISOString(),
      duracion_maxima: `${String(Math.floor(datos.duracion_minutos / 60)).padStart(2, '0')}:${String(datos.duracion_minutos % 60).padStart(2, '0')}:00`,
      puntaje_total: Number(datos.puntaje_total),
      cursos: seleccionados,
      preguntas: preguntasPayload,
    }
  }

  async function guardar(evento) {
    evento.preventDefault()
    setError('')
    if (Math.round(puntajePreguntas * 100) !== Math.round(Number(datos.puntaje_total) * 100)) {
      setError(`Los puntajes de las preguntas suman ${puntajePreguntas}; el total debe ser ${datos.puntaje_total}.`)
      return
    }
    setGuardando(true)
    try {
      const payload = crearPayload()
      if (bloqueado) {
        delete payload.preguntas
        delete payload.puntaje_total
      }
      if (retoId) {
        if (bloqueado) await api.patch(`/retos/${retoId}/`, payload)
        else await api.put(`/retos/${retoId}/`, payload)
      } else {
        await api.post('/retos/', payload)
      }
      navigate('/profesor/actividades', {
        replace: true,
        state: { mensaje: retoId ? 'Los cambios de la actividad se guardaron.' : 'La actividad se creó correctamente.' },
      })
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando actividad…</p>

  return (
    <div className="space-y-6">
      <Link to="/profesor/actividades" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Actividades</Link>
      <header>
        <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Editor de actividades</p>
        <h1 className="mt-1 font-headline text-headline-lg">{retoId ? 'Editar actividad' : 'Crear actividad'}</h1>
      </header>
      {bloqueado && (
        <div role="status" className="rounded-lg border border-outline-variant bg-secondary-container p-4 text-on-secondary-container">
          <p className="font-semibold">La actividad ya tiene intentos.</p>
          <p className="mt-1 text-body-md">Para no alterar respuestas ya enviadas, no se pueden cambiar las preguntas ni sus puntajes. Califica aquí las respuestas abiertas y agrega comentarios; después publica el ranking para que los grupos puedan revisar sus respuestas.</p>
          {seleccionados[0] && (
            <Boton como={Link} variante="secundario" className="mt-3" to={`/profesor/actividades/${retoId}/envios?curso=${seleccionados[0]}`}>
              <ClipboardCheck className="size-4" /> Ir a calificar envíos
            </Boton>
          )}
        </div>
      )}
      <AvisoAccion error={error} />
      <form className="space-y-6" onSubmit={guardar}>
        <Tarjeta titulo="Detalles de la actividad">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Título" required maxLength={200} className="sm:col-span-2" value={datos.titulo} onChange={(e) => actualizar('titulo', e.target.value)} />
            <Campo como="textarea" etiqueta="Instrucciones" className="sm:col-span-2" rows={3} value={datos.instrucciones} onChange={(e) => actualizar('instrucciones', e.target.value)} />
            <Campo etiqueta="Fecha y hora de inicio" type="datetime-local" required value={datos.fecha_inicio} onChange={(e) => actualizar('fecha_inicio', e.target.value)} />
            <Campo etiqueta="Fecha y hora de cierre" type="datetime-local" required value={datos.fecha_fin} onChange={(e) => actualizar('fecha_fin', e.target.value)} />
            <Campo etiqueta="Duración máxima (minutos)" type="number" min="1" required value={datos.duracion_minutos} onChange={(e) => actualizar('duracion_minutos', Number(e.target.value))} />
            <Campo etiqueta="Puntaje total" type="number" min="1" max="100" required disabled={bloqueado} value={datos.puntaje_total} onChange={(e) => actualizar('puntaje_total', Number(e.target.value))} />
          </div>
        </Tarjeta>
        <div className="grid items-start gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className="space-y-6 lg:order-2">
            {preguntas.map((pregunta, indice) => (
              <Tarjeta key={indice} titulo={`Pregunta ${indice + 1}`} acciones={!bloqueado && preguntas.length > 1 && <button type="button" className="rounded p-2 text-error hover:bg-error-container" aria-label="Eliminar pregunta" onClick={() => setPreguntas(preguntas.filter((_, i) => i !== indice))}><Trash2 className="size-4" /></button>}>
                <div className="space-y-4">
                  <Campo como="textarea" etiqueta="Enunciado" required rows={3} value={pregunta.enunciado} disabled={bloqueado} onChange={(e) => actualizarPregunta(indice, 'enunciado', e.target.value)} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Puntaje de la pregunta" type="number" min="0" max="100" step="0.01" required value={pregunta.puntaje} disabled={bloqueado} onChange={(e) => actualizarPregunta(indice, 'puntaje', e.target.value)} />
                    <Campo como="select" etiqueta="Tipo de respuesta" value={pregunta.tipo} disabled={bloqueado} onChange={(e) => cambiarTipo(indice, e.target.value)}>
                      <option value="NUMERICA">Numérica con tolerancia</option>
                      <option value="SELECCION_UNICA">Selección única</option>
                      <option value="SELECCION_MULTIPLE">Selección múltiple</option>
                      <option value="ABIERTA">Respuesta abierta</option>
                    </Campo>
                  </div>
                  {pregunta.tipo === 'NUMERICA' && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Campo etiqueta="Respuesta numérica correcta" type="number" min="-99999999999999.999999" max="99999999999999.999999" step="0.000001" required value={pregunta.respuesta_numerica} disabled={bloqueado} onChange={(e) => actualizarPregunta(indice, 'respuesta_numerica', e.target.value)} />
                      <Campo etiqueta="Tolerancia" type="number" min="0" max="99999999999999.999999" step="0.000001" value={pregunta.tolerancia} disabled={bloqueado} onChange={(e) => actualizarPregunta(indice, 'tolerancia', e.target.value)} />
                    </div>
                  )}
                  {pregunta.tipo.includes('SELECCION') && (
                    <div className="space-y-2">
                      <p className="text-label-lg">Opciones de respuesta · marca la(s) correcta(s)</p>
                      {pregunta.opciones.map((opcion, opcionIndice) => (
                        <div className="flex items-center gap-3" key={opcionIndice}>
                          <input type={pregunta.tipo === 'SELECCION_UNICA' ? 'radio' : 'checkbox'} name={`correcta-${indice}`} checked={opcion.es_correcta} disabled={bloqueado} onChange={(e) => {
                            if (pregunta.tipo === 'SELECCION_UNICA') {
                              actualizarPregunta(indice, 'opciones', pregunta.opciones.map((item, i) => ({ ...item, es_correcta: i === opcionIndice })))
                            } else actualizarOpcion(indice, opcionIndice, 'es_correcta', e.target.checked)
                          }} aria-label="Marcar respuesta correcta" />
                          <input className="min-h-10 min-w-0 flex-1 rounded border border-outline bg-surface-container-lowest px-3 text-body-lg focus-visible:outline-2 focus-visible:outline-primary" maxLength={500} placeholder={`Opción ${opcionIndice + 1}`} value={opcion.texto} disabled={bloqueado} onChange={(e) => actualizarOpcion(indice, opcionIndice, 'texto', e.target.value)} required />
                          {!bloqueado && pregunta.opciones.length > 2 && <button type="button" className="text-error" aria-label="Quitar opción" onClick={() => actualizarPregunta(indice, 'opciones', pregunta.opciones.filter((_, i) => i !== opcionIndice))}><Trash2 className="size-4" /></button>}
                        </div>
                      ))}
                      {!bloqueado && <Boton variante="texto" onClick={() => actualizarPregunta(indice, 'opciones', [...pregunta.opciones, { texto: '', es_correcta: false }])}><Plus className="size-4" /> Agregar opción</Boton>}
                    </div>
                  )}
                </div>
              </Tarjeta>
            ))}
            {!bloqueado && <Boton variante="secundario" onClick={agregarPregunta}><Plus className="size-4" /> Agregar pregunta</Boton>}
          </div>
          <aside className="space-y-4 lg:sticky lg:top-24 lg:order-1">
            <Tarjeta titulo="Cursos y visibilidad">
              <p className="mb-3 text-body-md text-on-surface-variant">Elige en qué cursos estará asignada y si los estudiantes pueden verla.</p>
              <div className="space-y-2">
                {cursos.map((curso) => {
                  const seleccion = seleccionados.includes(curso.id)
                  const conIntentos = cursosConIntentos.includes(curso.id)
                  return (
                    <label key={curso.id} className={`flex items-start gap-2 rounded border border-outline-variant p-3 text-body-md ${conIntentos ? 'bg-surface-container-low' : ''}`}>
                      <input
                        type="checkbox"
                        checked={seleccion}
                        disabled={curso.archivado || (conIntentos && seleccion)}
                        onChange={(e) => setSeleccionados(e.target.checked
                          ? [...seleccionados, curso.id]
                          : seleccionados.filter((id) => id !== curso.id))}
                      />
                      <span className="min-w-0"><span className="block font-medium">{curso.nombre}</span><span className="text-label-sm text-on-surface-variant">{curso.semestre}{curso.archivado ? ' · archivado' : ''}{conIntentos ? ' · con intentos, no se puede retirar' : ''}</span></span>
                    </label>
                  )
                })}
              </div>
              {!cursos.length && <p className="text-body-md text-on-surface-variant">Crea un curso antes de asignar actividades.</p>}
              <label className="mt-4 flex items-start gap-2 border-t border-outline-variant pt-4 text-body-md">
                <input type="checkbox" checked={datos.publicado} disabled={bloqueado && datos.publicado} onChange={(e) => actualizar('publicado', e.target.checked)} />
                <span><span className="block font-medium">Visible para los estudiantes</span><span className="text-label-sm text-on-surface-variant">{bloqueado && datos.publicado ? 'No se puede ocultar después de que un grupo inicia el reto.' : 'Puedes ocultar y volver a habilitar la actividad mientras ningún grupo la haya iniciado.'}</span></span>
              </label>
            </Tarjeta>
            {bloqueado && (
              <Tarjeta titulo="Actividad en curso">
                <p className="text-body-md text-on-surface-variant">Las preguntas y cursos con intentos están protegidos para conservar las respuestas. Puedes cambiar fechas e instrucciones y administrar la revisión desde Envíos.</p>
              </Tarjeta>
            )}
          </aside>
        </div>
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant bg-surface py-4">
          <div>
            <p className={`text-label-lg ${puntajePreguntas === Number(datos.puntaje_total) ? 'text-primary' : 'text-error'}`}>Puntaje asignado: {puntajePreguntas} / {datos.puntaje_total}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" onClick={() => setVistaPrevia(!vistaPrevia)}><Eye className="size-4" /> {vistaPrevia ? 'Ocultar vista previa' : 'Vista previa'}</Boton>
            <Boton type="submit" cargando={guardando}>Guardar actividad</Boton>
          </div>
        </div>
      </form>
      {vistaPrevia && (
        <Tarjeta titulo="Vista previa">
          <h2 className="font-headline text-title-lg">{datos.titulo || 'Título de la actividad'}</h2>
          <p className="mt-2 text-body-md text-on-surface-variant">{datos.instrucciones || 'Instrucciones para el grupo.'}</p>
          <ol className="mt-4 list-decimal space-y-3 pl-5">
            {preguntas.map((pregunta, indice) => <li key={indice}><p>{pregunta.enunciado || 'Enunciado de la pregunta'}</p><p className="text-label-sm text-on-surface-variant">{pregunta.puntaje} puntos · {pregunta.tipo}</p></li>)}
          </ol>
        </Tarjeta>
      )}
    </div>
  )
}

function preguntaVacia(orden) {
  return { orden, enunciado: '', puntaje: 0, tipo: 'ABIERTA', respuesta_numerica: '', tolerancia: 0, opciones: [] }
}

function localIso(fecha) {
  const compensacion = fecha.getTimezoneOffset() * 60000
  return new Date(fecha.getTime() - compensacion).toISOString().slice(0, 16)
}

function duracionMinutos(valor) {
  const coincidencia = /^(\d+):(\d{2}):(\d{2})/.exec(valor)
  if (!coincidencia) return 30
  return Number(coincidencia[1]) * 60 + Number(coincidencia[2])
}

export default EditorActividad
