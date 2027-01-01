import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowDownToLine, ArrowLeft, Clipboard, Lock, Pencil, Plus, RefreshCw } from 'lucide-react'
import { api } from '@/api/cliente'
import { coincideGrupo, participantesHallados } from '@/busqueda'
import { COLORES_CURSO } from '@/colores-curso'
import AvisoAccion from '@/components/AvisoAccion'
import BarraBusqueda from '@/components/BarraBusqueda'
import Boton from '@/components/Boton'
import EtiquetaEstado from '@/components/EtiquetaEstado'
import ModalEditarCurso from '@/components/ModalEditarCurso'
import ModalInscribirGrupo from '@/components/ModalInscribirGrupo'
import SinResultados from '@/components/SinResultados'
import Tarjeta from '@/components/Tarjeta'
import TextoResaltado from '@/components/TextoResaltado'

const MAX_GRUPOS = 15

const fecha = (valor) => new Date(valor).toLocaleString('es-CO', {
  timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short',
})

function plazo(reto) {
  if (reto.estado === 'BORRADOR') return 'sin publicar'
  if (reto.estado === 'PROGRAMADO') return `abre el ${fecha(reto.fecha_inicio)}`
  if (reto.estado === 'ABIERTO') return `cierra el ${fecha(reto.fecha_fin)}`
  return `cerró el ${fecha(reto.fecha_fin)}`
}

// El botón de cada actividad depende de su estado en este curso (RF-19).
function accionReto(reto, cursoId) {
  if (reto.estado === 'BORRADOR' || reto.estado === 'PROGRAMADO') {
    return { texto: 'Editar', ruta: `/profesor/actividades/${reto.id}` }
  }
  if (reto.estado === 'RANKING_PUBLICADO') {
    return { texto: 'Ver ranking', ruta: `/profesor/rankings/${cursoId}/${reto.id}` }
  }
  return { texto: 'Ver envíos', ruta: `/profesor/actividades/${reto.id}/envios?curso=${cursoId}` }
}

function DetalleCurso() {
  const { cursoId } = useParams()
  const navigate = useNavigate()
  const [parametros, setParametros] = useSearchParams()
  const pestana = parametros.get('ver') === 'grupos' ? 'grupos' : 'actividades'
  const [curso, setCurso] = useState(null)
  const [retos, setRetos] = useState([])
  const [grupos, setGrupos] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [modal, setModal] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  const cargar = useCallback(() => Promise.all([
    api.get(`/cursos/${cursoId}/`),
    api.get(`/cursos/${cursoId}/retos/`),
    api.get('/grupos/'),
  ]), [cursoId])

  const mostrar = useCallback(([cursoData, retosData, gruposData]) => {
    setCurso(cursoData)
    setRetos(retosData)
    setGrupos(gruposData)
  }, [])

  useEffect(() => {
    let activo = true
    cargar()
      .then((datos) => { if (activo) mostrar(datos) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [cargar, mostrar])

  function limpiarAvisos() {
    setError('')
    setMensaje('')
  }

  function abrir(nombre) {
    limpiarAvisos()
    setModal(nombre)
  }

  async function gestionarCodigo(accion) {
    if (accion === 'regenerar' && !window.confirm('¿Regenerar el código? El actual dejará de funcionar.')) return
    limpiarAvisos()
    try {
      setCurso(await api.post(`/cursos/${cursoId}/codigo/`, { accion }))
      setMensaje({ regenerar: 'Código regenerado.', activar: 'Código activado.', desactivar: 'Código desactivado.' }[accion])
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  function copiarCodigo() {
    limpiarAvisos()
    navigator.clipboard.writeText(curso.codigo_invitacion)
      .then(() => setMensaje('Código copiado.'))
      .catch(() => setError('No se pudo copiar el código.'))
  }

  function cursoGuardado(actualizado) {
    setCurso(actualizado)
    setMensaje('Los datos del curso se guardaron.')
  }

  // Devuelve false si se cancela; los fallos los muestra la ventana que lo llama.
  async function archivarCurso() {
    if (!window.confirm(`¿${curso.archivado ? 'Reactivar' : 'Archivar'} ${curso.nombre}?`)) return false
    if (curso.archivado) {
      setCurso(await api.patch(`/cursos/${cursoId}/`, { archivado: false }))
      setMensaje('Curso reactivado.')
    } else {
      await api.delete(`/cursos/${cursoId}/`)
      navigate('/profesor/cursos', { replace: true, state: { mensaje: 'Curso archivado.' } })
    }
    return true
  }

  async function grupoInscrito() {
    setBusqueda('')
    setMensaje('Grupo inscrito en el curso.')
    try {
      mostrar(await cargar())
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function retirar(grupo) {
    if (!window.confirm(`¿Retirar a ${grupo.nombre} de ${curso.nombre}?`)) return
    limpiarAvisos()
    try {
      await api.delete(`/cursos/${cursoId}/grupos/${grupo.id}/`)
      setCurso((actual) => ({
        ...actual,
        grupos: actual.grupos.filter((item) => item.id !== grupo.id),
        total_grupos: actual.total_grupos - 1,
      }))
      setMensaje(`${grupo.nombre} fue retirado del curso.`)
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function exportar() {
    setError('')
    try {
      const archivo = await api.descargar(`/cursos/${cursoId}/notas/exportar/`)
      const enlace = document.createElement('a')
      enlace.href = URL.createObjectURL(archivo)
      enlace.download = `notas-curso-${cursoId}.xlsx`
      enlace.click()
      URL.revokeObjectURL(enlace.href)
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  if (cargando) return <p className="py-12 text-center text-on-surface-variant">Cargando curso…</p>
  if (!curso) return <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error || 'No se encontró el curso.'}</p>

  const gruposInscritos = curso.grupos || []
  // El curso solo trae id y nombre de sus grupos; el correo y los participantes salen de la lista completa.
  const gruposVisibles = gruposInscritos
    .map((grupo) => ({ email: '', participantes: [], ...grupos.find((item) => item.id === grupo.id), ...grupo }))
    .filter((grupo) => coincideGrupo(busqueda, grupo))
  const gruposDisponibles = grupos.filter((grupo) => !gruposInscritos.some((item) => item.id === grupo.id))
  const cupos = Math.max(MAX_GRUPOS - curso.total_grupos, 0)
  const color = COLORES_CURSO.find((item) => item.valor === curso.color) ?? COLORES_CURSO[0]
  const avisoCodigo = curso.archivado ? 'Sin inscripciones: curso archivado'
    : cupos === 0 ? 'Curso lleno' : ''
  const avisoInscripcion = curso.archivado ? 'El curso está archivado.'
    : cupos === 0 ? 'El curso ya tiene 15 grupos.' : ''

  return (
    <div className="space-y-6">
      <Link to="/profesor/cursos" className="inline-flex min-h-11 items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Mis cursos</Link>

      <header className={`rounded-lg border border-t-6 border-outline-variant bg-surface-container-lowest p-4 sm:p-6 ${color.acento}`}>
        <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Semestre {curso.semestre}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-headline text-headline-lg wrap-break-word">{curso.nombre}</h1>
          {curso.archivado && <span className="rounded-full bg-surface-container-high px-3 py-1 text-label-sm text-on-surface-variant">Archivado</span>}
        </div>
        {curso.descripcion && <p className="mt-2 max-w-2xl text-body-md text-on-surface-variant">{curso.descripcion}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Boton variante="secundario" onClick={() => abrir('editar')}><Pencil className="size-4" aria-hidden="true" /> Editar curso</Boton>
          <Boton variante="secundario" onClick={exportar}><ArrowDownToLine className="size-4" aria-hidden="true" /> Exportar notas</Boton>
        </div>
      </header>

      <AvisoAccion mensaje={mensaje} error={error} />

      <div className="grid gap-4 md:grid-cols-2">
        {!curso.codigo_activo && !curso.archivado ? (
          <section aria-labelledby="codigo-desactivado" className="overflow-hidden rounded-lg border-3 border-dashed border-outline bg-surface-dim">
            <div className="flex items-center gap-3 bg-on-surface-variant px-4 py-4 text-surface-container-lowest sm:px-6">
              <Lock className="size-6 shrink-0" aria-hidden="true" />
              <h2 id="codigo-desactivado" className="font-headline text-title-lg">Código desactivado</h2>
            </div>
            <div className="space-y-3 p-4 sm:px-6 sm:pb-6">
              <p className="font-mono text-headline-md tracking-widest break-all text-on-surface-variant line-through">{curso.codigo_invitacion}</p>
              <p className="text-body-md">Los grupos no pueden inscribirse con este código.</p>
              <div className="flex flex-wrap gap-2">
                <Boton onClick={() => gestionarCodigo('activar')}>Activar código</Boton>
                <Boton variante="secundario" onClick={() => gestionarCodigo('regenerar')}><RefreshCw className="size-4" aria-hidden="true" /> Regenerar</Boton>
              </div>
            </div>
          </section>
        ) : (
          <Tarjeta titulo="Código de invitación" acciones={avisoCodigo && <span className="text-label-sm text-on-surface-variant">{avisoCodigo}</span>}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-headline-md tracking-widest break-all">{curso.codigo_invitacion}</p>
              {!curso.archivado && <Boton onClick={copiarCodigo}><Clipboard className="size-4" aria-hidden="true" /> Copiar</Boton>}
            </div>
            {!curso.archivado && <div className="mt-2 flex flex-wrap gap-2">
              <Boton variante="texto" onClick={() => gestionarCodigo('regenerar')}><RefreshCw className="size-4" aria-hidden="true" /> Regenerar</Boton>
              <Boton variante="texto" onClick={() => gestionarCodigo('desactivar')}>Desactivar</Boton>
            </div>}
          </Tarjeta>
        )}
        <Tarjeta titulo="Grupos inscritos" acciones={<span className="text-label-sm text-on-surface-variant">{curso.total_grupos} de {MAX_GRUPOS}</span>}>
          <div className="h-2 overflow-hidden rounded-full bg-surface-container-high" aria-hidden="true">
            <div className="h-full bg-primary" style={{ width: `${Math.min(curso.total_grupos / MAX_GRUPOS, 1) * 100}%` }} />
          </div>
          <p className="mt-2 text-body-md text-on-surface-variant">{cupos === 0 ? 'No quedan cupos' : cupos === 1 ? 'Queda 1 cupo' : `Quedan ${cupos} cupos`}</p>
        </Tarjeta>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant">
        <nav aria-label="Secciones del curso" className="flex gap-2">
          {[['actividades', `Actividades (${retos.length})`], ['grupos', `Grupos (${curso.total_grupos})`]].map(([id, texto]) => (
            <button
              key={id}
              type="button"
              aria-pressed={pestana === id}
              onClick={() => setParametros(id === 'grupos' ? { ver: id } : {}, { replace: true })}
              className={`min-h-12 border-b-3 px-4 text-label-lg focus-visible:outline-2 focus-visible:outline-primary ${pestana === id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant'}`}
            >
              {texto}
            </button>
          ))}
        </nav>
        <div className="pb-2">
          {pestana === 'grupos' ? (
            <Boton disabled={Boolean(avisoInscripcion) || gruposDisponibles.length === 0} onClick={() => abrir('inscribir')}><Plus className="size-4" aria-hidden="true" /> Inscribir grupo</Boton>
          ) : !curso.archivado && (
            <Boton como={Link} to={`/profesor/actividades/nueva?curso=${curso.id}`}><Plus className="size-4" aria-hidden="true" /> Nueva actividad</Boton>
          )}
        </div>
      </div>

      {pestana === 'actividades' ? (
        retos.length ? (
          <ul className="space-y-3">
            {retos.map((reto) => {
              const accion = accionReto(reto, curso.id)
              return (
                <li key={reto.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-4 sm:px-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link to={`/profesor/actividades/${reto.id}`} className="font-headline text-title-lg wrap-break-word hover:underline">{reto.titulo}</Link>
                      <EtiquetaEstado estado={reto.estado} />
                    </div>
                    <p className="mt-1 text-body-md text-on-surface-variant">{reto.puntaje_total} puntos · {plazo(reto)}</p>
                  </div>
                  <Boton como={Link} variante="secundario" to={accion.ruta}>{accion.texto}</Boton>
                </li>
              )
            })}
          </ul>
        ) : <p className="text-body-md text-on-surface-variant">Este curso todavía no tiene actividades.</p>
      ) : (
        <>
          {avisoInscripcion && <p className="text-body-md text-on-surface-variant">{avisoInscripcion}</p>}
          {gruposInscritos.length > 0 && (
            <BarraBusqueda
              etiqueta="Buscar grupos del curso"
              placeholder="Buscar por grupo, correo o participante"
              valor={busqueda}
              onCambio={setBusqueda}
              encontrados={gruposVisibles.length}
              total={gruposInscritos.length}
            />
          )}
          {gruposInscritos.length > 0 && gruposVisibles.length === 0 ? (
            <SinResultados titulo={`Ningún grupo coincide con “${busqueda.trim()}”`} onLimpiar={() => setBusqueda('')} />
          ) : gruposInscritos.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gruposVisibles.map((grupo) => {
                const hallados = participantesHallados(busqueda, grupo)
                return (
                <li key={grupo.id} className="flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest py-2 pr-2 pl-4">
                  <div className="min-w-0">
                    <Link to={`/profesor/grupos/${grupo.id}`} className="text-label-lg text-primary wrap-break-word hover:underline"><TextoResaltado texto={grupo.nombre} busqueda={busqueda} /></Link>
                    {hallados.length > 0 && <p className="text-label-sm text-on-surface-variant"><TextoResaltado texto={hallados.join(', ')} busqueda={busqueda} /></p>}
                  </div>
                  <Boton variante="texto" className="text-error!" aria-label={`Retirar ${grupo.nombre}`} onClick={() => retirar(grupo)}>Retirar</Boton>
                </li>
                )
              })}
            </ul>
          ) : <p className="text-body-md text-on-surface-variant">Todavía no hay grupos inscritos.</p>}
        </>
      )}

      <ModalEditarCurso
        abierto={modal === 'editar'}
        curso={curso}
        onCerrar={() => setModal('')}
        onGuardado={cursoGuardado}
        onArchivar={archivarCurso}
        onError={setError}
      />
      <ModalInscribirGrupo
        abierto={modal === 'inscribir'}
        cursoId={cursoId}
        grupos={gruposDisponibles}
        onCerrar={() => setModal('')}
        onInscrito={grupoInscrito}
      />
    </div>
  )
}

export default DetalleCurso
