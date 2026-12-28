import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, CheckCheck, ClipboardCheck, Trophy } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Tarjeta from '@/components/Tarjeta'

function Envios() {
  const { retoId } = useParams()
  const [search, setSearch] = useSearchParams()
  const [reto, setReto] = useState(null)
  const [cursos, setCursos] = useState([])
  const [envios, setEnvios] = useState([])
  const [avance, setAvance] = useState({ total_grupos: 0, calificados: 0 })
  const [revisionPublicada, setRevisionPublicada] = useState(false)
  const [rankingPublicado, setRankingPublicado] = useState(false)
  const [puedePublicarNotas, setPuedePublicarNotas] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [cargandoIntentos, setCargandoIntentos] = useState(true)
  const [guardando, setGuardando] = useState(null)
  const [reiniciando, setReiniciando] = useState(null)
  const [reabriendo, setReabriendo] = useState(null)
  const [publicandoRevision, setPublicandoRevision] = useState(false)
  const [publicandoNotas, setPublicandoNotas] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  const cursoId = search.get('curso') || ''
  const enviosPendientes = envios.filter((intento) => intento.enviado_en && intento.puntaje === null).length
  const actividadCerrada = reto?.fecha_fin && new Date(reto.fecha_fin) <= new Date()
  const actividadAbierta = Boolean(
    reto?.publicado
    && reto.fecha_inicio
    && reto.fecha_fin
    && new Date(reto.fecha_inicio) <= new Date()
    && new Date(reto.fecha_fin) > new Date(),
  )
  const puedeReabrirIntentos = actividadAbierta && !rankingPublicado && !revisionPublicada

  useEffect(() => {
    let activo = true
    Promise.all([api.get(`/retos/${retoId}/`), api.get('/cursos/')])
      .then(([actividad, listaCursos]) => {
        if (!activo) return
        setReto(actividad)
        const vinculados = listaCursos.filter((curso) => actividad.cursos.includes(curso.id))
        setCursos(vinculados)
        if (!cursoId && vinculados[0]) setSearch({ curso: String(vinculados[0].id) }, { replace: true })
        else if (!vinculados.length) setCargandoIntentos(false)
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [retoId, cursoId, setSearch])

  useEffect(() => {
    if (!cursoId) return
    let activo = true
    Promise.all([
      api.get(`/retos/${retoId}/envios/?curso=${cursoId}`),
      api.get(`/cursos/${cursoId}/rankings/${retoId}/`),
    ])
      .then(([datos, ranking]) => {
        if (!activo) return
        setEnvios(datos.intentos)
        setAvance({ total_grupos: datos.total_grupos, calificados: datos.calificados })
        setRevisionPublicada(datos.revision_publicada)
        setRankingPublicado(ranking.publicado)
        setPuedePublicarNotas(ranking.puede_publicar)
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargandoIntentos(false) })
    return () => { activo = false }
  }, [retoId, cursoId])

  async function calificar(intentoId, respuestaId, puntaje, comentario, puntajeMaximo) {
    const nota = Number(puntaje)
    if (puntaje === '' || !Number.isFinite(nota) || nota < 0 || nota > Number(puntajeMaximo)) {
      setError(`Ingresa un puntaje entre 0 y ${puntajeMaximo}.`)
      return
    }
    const key = `${intentoId}-${respuestaId}`
    setGuardando(key)
    setMensaje('')
    setError('')
    let calificacionGuardada = false
    try {
      const actualizada = await api.patch(`/intentos/${intentoId}/respuestas/${respuestaId}/calificar/`, { puntaje, comentario })
      calificacionGuardada = true
      setMensaje('Se guardaron la calificación y el comentario.')
      setEnvios((actuales) => actuales.map((intento) => intento.id !== intentoId ? intento : ({
        ...intento,
        puntaje: null,
        respuestas: intento.respuestas.map((respuesta) => respuesta.id === respuestaId ? actualizada : respuesta),
      })))
      const [datos, ranking] = await Promise.all([
        api.get(`/retos/${retoId}/envios/?curso=${cursoId}`),
        api.get(`/cursos/${cursoId}/rankings/${retoId}/`),
      ])
      setEnvios(datos.intentos)
      setAvance({ total_grupos: datos.total_grupos, calificados: datos.calificados })
      setRevisionPublicada(datos.revision_publicada)
      setRankingPublicado(ranking.publicado)
      setPuedePublicarNotas(ranking.puede_publicar)
    } catch (fallo) {
      setError(calificacionGuardada
        ? `La calificación se guardó, pero no se pudo actualizar la lista: ${fallo.message}`
        : fallo.message)
    } finally {
      setGuardando(null)
    }
  }

  async function cambiarPublicacionRevision() {
    const publicada = !revisionPublicada
    if (publicada && !window.confirm('Los estudiantes podrán ver sus respuestas y las respuestas correctas de esta actividad. ¿Deseas publicar la revisión?')) return
    setPublicandoRevision(true)
    setError('')
    setMensaje('')
    try {
      const resultado = await api.patch(
        `/cursos/${cursoId}/retos/${retoId}/revision/publicar/`,
        { publicada },
      )
      setRevisionPublicada(resultado.revision_publicada)
      setMensaje(publicada
        ? 'La revisión quedó visible para los grupos inscritos.'
        : 'La revisión quedó oculta para los grupos.')
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setPublicandoRevision(false)
    }
  }

  async function publicarNotas() {
    if (!window.confirm('Al publicar, los grupos de este curso podrán ver sus notas y el ranking de esta actividad. ¿Deseas continuar?')) return
    setPublicandoNotas(true)
    setMensaje('')
    setError('')
    try {
      const resultado = await api.post(`/cursos/${cursoId}/rankings/${retoId}/publicar/`, {})
      setRankingPublicado(resultado.publicado)
      setPuedePublicarNotas(false)
      setMensaje('Las notas y el ranking ya están publicados para los grupos de este curso.')
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setPublicandoNotas(false)
    }
  }

  async function reiniciarIntento(intento) {
    if (!window.confirm(`Se borrarán las respuestas guardadas de ${intento.grupo_nombre}. El grupo podrá iniciar un intento nuevo. ¿Continuar?`)) return
    setReiniciando(intento.id)
    setError('')
    setMensaje('')
    try {
      await api.post(`/intentos/${intento.id}/reiniciar/`, {})
      setEnvios((actuales) => actuales.filter((item) => item.id !== intento.id))
      setMensaje(`Se reinició el intento de ${intento.grupo_nombre}.`)
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setReiniciando(null)
    }
  }

  async function reabrirIntento(intento) {
    if (!window.confirm(`Se conservarán las respuestas de ${intento.grupo_nombre}, pero se borrarán las calificaciones y comentarios. El grupo tendrá un nuevo tiempo para completar el formulario, sin afectar a los demás. ¿Reabrir?`)) return
    setReabriendo(intento.id)
    setError('')
    setMensaje('')
    let reaperturaRealizada = false
    try {
      await api.post(`/intentos/${intento.id}/reabrir/`, {})
      reaperturaRealizada = true
      const datos = await api.get(`/retos/${retoId}/envios/?curso=${cursoId}`)
      setEnvios(datos.intentos)
      setAvance({ total_grupos: datos.total_grupos, calificados: datos.calificados })
      setMensaje(`Se habilitó nuevamente el formulario para ${intento.grupo_nombre}. El grupo debe actualizar la pantalla de la actividad.`)
    } catch (fallo) {
      setError(reaperturaRealizada
        ? `El formulario se habilitó, pero no se pudo actualizar la lista: ${fallo.message}`
        : fallo.message)
    } finally {
      setReabriendo(null)
    }
  }

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando envíos…</p>

  return (
    <div className="space-y-6">
      <Link to="/profesor/actividades" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Actividades</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Calificación docente</p><h1 className="mt-1 font-headline text-headline-lg">{reto?.titulo || 'Envíos'}</h1></div>
        <div className="rounded-lg bg-secondary-container px-4 py-3 text-on-secondary-container"><p className="text-label-sm">Grupos calificados</p><p className="font-headline text-headline-md">{avance.calificados} / {avance.total_grupos}</p></div>
      </header>
      {cursos.length > 1 && <Campo como="select" etiqueta="Curso" value={cursoId} onChange={(e) => { setCargandoIntentos(true); setEnvios([]); setRankingPublicado(false); setPuedePublicarNotas(false); setSearch({ curso: e.target.value }) }}><option value="">Selecciona un curso</option>{cursos.map((curso) => <option key={curso.id} value={curso.id}>{curso.nombre} · {curso.semestre}</option>)}</Campo>}
      <AvisoAccion mensaje={mensaje} error={error} />
      {cursoId && <Tarjeta titulo="Publicar notas de esta actividad" acciones={<Trophy className="size-5 text-primary" />}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            {rankingPublicado ? (
              <p className="font-semibold text-primary">Las notas y el ranking ya están publicados; los grupos pueden consultarlos en “Mis notas”.</p>
            ) : puedePublicarNotas ? (
              <>
                <p className="font-semibold">Todo listo para publicar.</p>
                <p className="mt-1 text-body-md text-on-surface-variant">Al publicar, las notas de esta actividad se harán visibles para los grupos inscritos en este curso.</p>
              </>
            ) : cargandoIntentos ? (
              <p className="text-body-md text-on-surface-variant">Consultando si ya se pueden publicar…</p>
            ) : (
              <>
                <p className="font-semibold">Las notas todavía no se pueden publicar.</p>
                <p className="mt-1 text-body-md text-on-surface-variant">
                  {!actividadCerrada
                    ? `Se habilitará cuando cierre la actividad${reto?.fecha_fin ? ` (${new Date(reto.fecha_fin).toLocaleString('es-CO')})` : ''}.`
                    : enviosPendientes > 0
                      ? `Faltan ${enviosPendientes} envío(s) por calificar.`
                      : 'La actividad debe estar cerrada y todas las respuestas enviadas deben estar calificadas.'}
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!rankingPublicado && <Boton cargando={publicandoNotas} disabled={!puedePublicarNotas} onClick={publicarNotas}>Publicar notas</Boton>}
            <Boton como={Link} variante="secundario" to={`/profesor/rankings/${cursoId}/${retoId}`}>Revisar notas</Boton>
          </div>
        </div>
      </Tarjeta>}
      {cursoId && <Tarjeta titulo="Publicación para los grupos">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <p className="font-semibold">{revisionPublicada ? 'La revisión está visible.' : 'La revisión está oculta.'}</p>
            <p className="mt-1 text-body-md text-on-surface-variant">Esta opción es independiente del ranking y de las notas finales. Al publicarla, cada grupo con un intento enviado podrá ver sus respuestas, las respuestas correctas y la calificación/comentarios disponibles.</p>
          </div>
          <Boton variante={revisionPublicada ? 'secundario' : 'primario'} cargando={publicandoRevision} onClick={cambiarPublicacionRevision}>
            {revisionPublicada ? 'Ocultar revisión' : 'Publicar revisión'}
          </Boton>
        </div>
      </Tarjeta>}
      {cargandoIntentos ? <p className="py-6 text-on-surface-variant">Cargando intentos…</p> : envios.length === 0 ? <Tarjeta><p className="text-body-md text-on-surface-variant">Todavía no hay intentos para este curso.</p></Tarjeta> : (
        <div className="space-y-4">
          {envios.map((intento) => (
            !intento.enviado_en ? (
              <Tarjeta key={intento.id} titulo={intento.grupo_nombre} acciones={<span className="text-label-sm text-on-surface-variant">{intento.reabierto_en ? 'Formulario reabierto' : 'Intento sin enviar'}</span>}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-body-md text-on-surface-variant">{intento.reabierto_en ? `Se reabrió el ${new Date(intento.reabierto_en).toLocaleString('es-CO')}. Las respuestas guardadas se conservaron.` : `Iniciado ${new Date(intento.iniciado_en).toLocaleString('es-CO')}. Si el grupo salió por error, puedes borrar el borrador para que empiece un intento nuevo.`}</p>
                  <Boton variante="peligro" cargando={reiniciando === intento.id} onClick={() => reiniciarIntento(intento)}>Reiniciar intento</Boton>
                </div>
              </Tarjeta>
            ) : (
            <Tarjeta key={intento.id} titulo={intento.grupo_nombre} acciones={<span className="text-label-sm text-on-surface-variant">{intento.enviado_en ? new Date(intento.enviado_en).toLocaleString('es-CO') : 'En progreso'}</span>}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-body-md text-on-surface-variant">El formulario está enviado. Puedes habilitarlo solo para este grupo si necesita corregir un error.</p>
                {puedeReabrirIntentos
                  ? <Boton variante="secundario" cargando={reabriendo === intento.id} onClick={() => reabrirIntento(intento)}>Reabrir formulario</Boton>
                  : <span className="text-label-sm text-on-surface-variant">{rankingPublicado ? 'No se puede reabrir después de publicar el ranking.' : revisionPublicada ? 'Oculta primero la revisión para reabrir.' : 'Solo se puede reabrir mientras la actividad está abierta.'}</span>}
              </div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded bg-surface-container-low p-3">
                <span className="text-body-md">Puntaje total</span>
                <span className="font-headline text-title-lg">{intento.puntaje === null ? 'Pendiente de calificación' : `${intento.puntaje} / ${reto.puntaje_total}`}</span>
              </div>
              <div className="space-y-4">
                {intento.respuestas.map((respuesta) => (
                  <FormularioCalificacion key={respuesta.id} respuesta={respuesta} intento={intento} guardando={guardando === `${intento.id}-${respuesta.id}`} onGuardar={calificar} />
                ))}
              </div>
            </Tarjeta>
            )
          ))}
        </div>
      )}
    </div>
  )
}

function FormularioCalificacion({ respuesta, intento, guardando, onGuardar }) {
  const [puntaje, setPuntaje] = useState(respuesta.puntaje ?? '')
  const [comentario, setComentario] = useState(respuesta.comentario || '')
  const tieneAbierta = respuesta.elementos.some((elemento) => elemento.campo_tipo === 'ABIERTA')
  const textoRespuesta = respuesta.elementos.map((elemento) => {
    if (elemento.campo_tipo === 'NUMERICA') return elemento.valor_numerico ?? 'Sin respuesta'
    if (elemento.campo_tipo === 'ABIERTA') return elemento.texto || 'Sin respuesta'
    return elemento.opciones_texto.join(', ') || 'Sin selección'
  }).join(' · ')

  return (
    <section className="rounded border border-outline-variant p-4">
      <div className="flex items-start gap-2">
        {respuesta.puntaje !== null && <CheckCheck className="mt-1 size-4 shrink-0 text-primary" />}
        <div className="min-w-0 flex-1">
          <h3 className="font-headline text-title-lg">{respuesta.enunciado}</h3>
          <p className="mt-2 whitespace-pre-wrap rounded bg-surface-container-low p-3 text-body-md">{textoRespuesta}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
        <Campo etiqueta={`Puntaje (máximo ${respuesta.puntaje_maximo})`} type="number" min="0" max={respuesta.puntaje_maximo} step="0.01" value={puntaje} onChange={(e) => setPuntaje(e.target.value)} />
        {tieneAbierta ? <Campo como="textarea" etiqueta="Comentario para el grupo" rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} /> : <p className="text-body-md text-on-surface-variant">Calificación automática · puedes ajustar el puntaje.</p>}
        <Boton cargando={guardando} onClick={() => onGuardar(intento.id, respuesta.id, puntaje, comentario, respuesta.puntaje_maximo)}><ClipboardCheck className="size-4" /> Guardar nota</Boton>
      </div>
    </section>
  )
}

export default Envios
