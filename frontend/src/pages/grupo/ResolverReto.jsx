import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Clock3, Send } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Modal from '@/components/Modal'
import Tarjeta from '@/components/Tarjeta'

function ResolverReto() {
  const { cursoId, retoId } = useParams()
  const [intento, setIntento] = useState(null)
  const [reto, setReto] = useState(null)
  const [respuestas, setRespuestas] = useState({})
  const [restante, setRestante] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [guardado, setGuardado] = useState('')
  const [error, setError] = useState('')
  const timers = useRef({})
  const respuestasRef = useRef(respuestas)
  const enviarRef = useRef(null)
  const cargado = useRef(false)

  useEffect(() => {
    let activo = true
    async function iniciar() {
      try {
        const iniciado = await api.post(`/cursos/${cursoId}/retos/${retoId}/iniciar/`, {})
        const datos = await api.get(`/intentos/${iniciado.id}/`)
        if (!activo) return
        setIntento(datos.intento)
        setReto(datos.reto)
        const guardadas = Object.fromEntries(datos.intento.respuestas.map((respuesta) => [
          respuesta.pregunta,
          Object.fromEntries(respuesta.elementos.map((item) => [item.campo, {
            valor_numerico: item.valor_numerico ?? '',
            texto: item.texto ?? '',
            opciones: item.opciones ?? [],
          }])),
        ]))
        setRespuestas(guardadas)
        respuestasRef.current = guardadas
        cargado.current = true
      } catch (fallo) {
        setError(fallo.message)
      } finally {
        if (activo) setCargando(false)
      }
    }
    iniciar()
    const pendientes = timers.current
    return () => {
      activo = false
      Object.values(pendientes).forEach(clearTimeout)
    }
  }, [cursoId, retoId])

  useEffect(() => {
    if (!intento?.fecha_limite || intento.enviado_en) return undefined
    const actualizar = () => {
      const segundos = Math.max(0, Math.floor((new Date(intento.fecha_limite) - Date.now()) / 1000))
      const horas = String(Math.floor(segundos / 3600)).padStart(2, '0')
      const minutos = String(Math.floor((segundos % 3600) / 60)).padStart(2, '0')
      const resto = String(segundos % 60).padStart(2, '0')
      setRestante(`${horas}:${minutos}:${resto}`)
      if (segundos === 0) enviarRef.current(true)
    }
    actualizar()
    const intervalo = window.setInterval(actualizar, 1000)
    return () => window.clearInterval(intervalo)
  }, [intento?.fecha_limite, intento?.enviado_en])

  function cambiarRespuesta(preguntaId, campo, valor) {
    const actualizado = {
      ...respuestasRef.current,
      [preguntaId]: {
        ...(respuestasRef.current[preguntaId] || {}),
        [campo.id]: {
          ...(respuestasRef.current[preguntaId]?.[campo.id] || { valor_numerico: '', texto: '', opciones: [] }),
          [valor.propiedad]: valor.valor,
        },
      },
    }
    if (valor.propiedad === 'opciones') {
      actualizado[preguntaId][campo.id].opciones = valor.valor
    }
    respuestasRef.current = actualizado
    setRespuestas(actualizado)
    if (!cargado.current || intento?.enviado_en) return
    clearTimeout(timers.current[preguntaId])
    setGuardado('Guardando…')
    timers.current[preguntaId] = window.setTimeout(async () => {
      try {
        await api.post(`/intentos/${intento.id}/`, {
          pregunta: preguntaId,
          elementos: Object.entries(actualizado[preguntaId]).map(([campoId, item]) => ({
            campo: Number(campoId),
            valor_numerico: item.valor_numerico,
            texto: item.texto,
            opciones: item.opciones,
          })),
        })
        setGuardado('Respuestas guardadas')
        setError('')
      } catch (fallo) {
        setGuardado('')
        setError(`No se guardó una respuesta: ${fallo.message}`)
      }
    }, 450)
  }

  async function enviar(automatico = false) {
    if (!intento || intento.enviado_en || enviando) return
    setEnviando(true)
    setError('')
    try {
      if (!automatico) {
        Object.values(timers.current).forEach(clearTimeout)
        for (const pregunta of reto.preguntas) {
          const elementos = Object.entries(respuestasRef.current[pregunta.id] || {}).map(([campo, item]) => ({
            campo: Number(campo),
            valor_numerico: item.valor_numerico,
            texto: item.texto,
            opciones: item.opciones,
          }))
          await api.post(`/intentos/${intento.id}/`, { pregunta: pregunta.id, elementos })
        }
      }
      const resultado = await api.post(`/intentos/${intento.id}/enviar/`, {})
      setIntento(resultado)
      setConfirmar(false)
      setGuardado('')
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setEnviando(false)
    }
  }
  useEffect(() => {
    enviarRef.current = enviar
  })

  if (cargando) return <p className="mx-auto max-w-3xl py-16 text-center text-on-surface-variant">Preparando actividad…</p>
  if (error && !reto) return <section className="mx-auto max-w-3xl rounded-lg bg-error-container p-5 text-on-error-container"><p role="alert">{error}</p><Link to={`/grupo/cursos/${cursoId}`} className="mt-4 inline-block underline">Volver al curso</Link></section>
  if (intento?.enviado_en) {
    return (
      <section className="mx-auto max-w-3xl space-y-4">
        <AvisoAccion mensaje="La actividad se envió correctamente." />
        <Tarjeta titulo="Actividad enviada">
          <p>Tu intento quedó registrado el {new Date(intento.enviado_en).toLocaleString('es-CO')}.</p>
          <p className="mt-2 text-body-md text-on-surface-variant">{intento.puntaje === null ? 'La revisión y la nota se mostrarán según las opciones de publicación de tu docente.' : 'La nota final del ranking se mostrará cuando se publique.'}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Boton como={Link} to={`/grupo/cursos/${cursoId}`}>Volver al curso</Boton>
            {reto.revision_publicada && <Boton como={Link} variante="secundario" to={`/grupo/cursos/${cursoId}/retos/${retoId}/revision`}>Revisar respuestas</Boton>}
          </div>
        </Tarjeta>
      </section>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to={`/grupo/cursos/${cursoId}`} className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Volver al curso</Link>
      <header className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Actividad</p><h1 className="mt-1 font-headline text-headline-lg">{reto.titulo}</h1></div>
          <div className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-mono text-title-lg ${restante.startsWith('00:') ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container'}`} aria-live="polite">
            <Clock3 className="size-5" /> {restante}
          </div>
        </div>
        {reto.instrucciones && <p className="mt-4 whitespace-pre-line text-body-md text-on-surface-variant">{reto.instrucciones}</p>}
        <p className="mt-3 text-label-sm text-on-surface-variant">{guardado || (intento.reabierto_en ? 'El docente reabrió el formulario; se conservaron tus respuestas y el tiempo corre desde la reapertura.' : 'El tiempo corre desde que iniciaste; tus respuestas se guardan automáticamente.')}</p>
      </header>
      <AvisoAccion mensaje={guardado} error={error} />
      {reto.preguntas.map((pregunta, indice) => (
        <Tarjeta key={pregunta.id} titulo={`Pregunta ${indice + 1} · ${pregunta.puntaje} puntos`}>
          <p className="mb-4 whitespace-pre-line">{pregunta.enunciado}</p>
          <div className="space-y-4">
            {pregunta.campos.map((campo) => {
              const valor = respuestas[pregunta.id]?.[campo.id] || { valor_numerico: '', texto: '', opciones: [] }
              if (campo.tipo === 'NUMERICA') {
                return <Campo key={campo.id} etiqueta="Respuesta numérica" type="number" min="-99999999999999.999999" max="99999999999999.999999" step="0.000001" value={valor.valor_numerico} onChange={(e) => cambiarRespuesta(pregunta.id, campo, { propiedad: 'valor_numerico', valor: e.target.value })} />
              }
              if (campo.tipo === 'ABIERTA') {
                return <Campo key={campo.id} como="textarea" etiqueta="Tu respuesta" rows={5} value={valor.texto} onChange={(e) => cambiarRespuesta(pregunta.id, campo, { propiedad: 'texto', valor: e.target.value })} />
              }
              return (
                <fieldset key={campo.id} className="space-y-2">
                  <legend className="mb-2 text-label-lg">{campo.tipo === 'SELECCION_UNICA' ? 'Selecciona una respuesta' : 'Selecciona todas las respuestas correctas'}</legend>
                  {campo.opciones.map((opcion) => {
                    const seleccionada = valor.opciones.includes(opcion.id)
                    return (
                      <label key={opcion.id} className="flex cursor-pointer items-start gap-3 rounded border border-outline-variant p-3 hover:bg-surface-container-low">
                        <input type={campo.tipo === 'SELECCION_UNICA' ? 'radio' : 'checkbox'} name={`pregunta-${pregunta.id}`} checked={seleccionada} onChange={(e) => {
                          const opciones = campo.tipo === 'SELECCION_UNICA'
                            ? (e.target.checked ? [opcion.id] : [])
                            : (e.target.checked ? [...valor.opciones, opcion.id] : valor.opciones.filter((id) => id !== opcion.id))
                          cambiarRespuesta(pregunta.id, campo, { propiedad: 'opciones', valor: opciones })
                        }} />
                        <span>{opcion.texto}</span>
                      </label>
                    )
                  })}
                </fieldset>
              )
            })}
          </div>
        </Tarjeta>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant py-4">
        <p className="max-w-md text-body-md text-on-surface-variant">Al enviar, no podrás editar tus respuestas. Si el tiempo se agota, se enviarán automáticamente.</p>
        <Boton onClick={() => setConfirmar(true)}><Send className="size-4" /> Enviar actividad</Boton>
      </div>
      <Modal abierto={confirmar} titulo="¿Enviar actividad?" onCerrar={() => setConfirmar(false)} acciones={<><Boton variante="secundario" onClick={() => setConfirmar(false)}>Seguir respondiendo</Boton><Boton cargando={enviando} onClick={() => enviar(false)}>Confirmar envío</Boton></>}>
        <p>Después de enviar no podrás cambiar tus respuestas. ¿Deseas continuar?</p>
      </Modal>
    </div>
  )
}

export default ResolverReto
