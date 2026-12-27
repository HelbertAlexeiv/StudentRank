import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowDownToLine, ArrowLeft, Clipboard, KeyRound, Plus, RefreshCw } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Tarjeta from '@/components/Tarjeta'

function DetalleCurso() {
  const { cursoId } = useParams()
  const navigate = useNavigate()
  const [curso, setCurso] = useState(null)
  const [formCurso, setFormCurso] = useState({ nombre: '', semestre: '', descripcion: '', color: 'verde' })
  const [retos, setRetos] = useState([])
  const [grupos, setGrupos] = useState([])
  const [grupoId, setGrupoId] = useState('')
  const [mostrarInscripcion, setMostrarInscripcion] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  async function cargar() {
    try {
      const [cursoData, retosData, gruposData] = await Promise.all([
        api.get(`/cursos/${cursoId}/`),
        api.get(`/cursos/${cursoId}/retos/`),
        api.get('/grupos/'),
      ])
      setCurso(cursoData)
      setFormCurso({ nombre: cursoData.nombre, semestre: cursoData.semestre, descripcion: cursoData.descripcion, color: cursoData.color })
      setRetos(retosData)
      setGrupos(gruposData)
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    let activo = true
    Promise.all([
      api.get(`/cursos/${cursoId}/`),
      api.get(`/cursos/${cursoId}/retos/`),
      api.get('/grupos/'),
    ])
      .then(([cursoData, retosData, gruposData]) => {
        if (!activo) return
        setCurso(cursoData)
        setFormCurso({
          nombre: cursoData.nombre,
          semestre: cursoData.semestre,
          descripcion: cursoData.descripcion,
          color: cursoData.color,
        })
        setRetos(retosData)
        setGrupos(gruposData)
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [cursoId])

  async function gestionarCodigo(accion) {
    if (accion === 'regenerar' && !window.confirm('¿Regenerar el código? El actual dejará de funcionar.')) return
    setError('')
    setMensaje('')
    try {
      setCurso(await api.post(`/cursos/${cursoId}/codigo/`, { accion }))
      setMensaje({ regenerar: 'Código regenerado.', activar: 'Código activado.', desactivar: 'Código desactivado.' }[accion])
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function guardarCurso(evento) {
    evento.preventDefault()
    setError('')
    setMensaje('')
    try {
      const actualizado = await api.patch(`/cursos/${cursoId}/`, formCurso)
      setCurso(actualizado)
      setMensaje('Los datos del curso se guardaron.')
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function archivarCurso() {
    if (!window.confirm(`¿${curso.archivado ? 'Reactivar' : 'Archivar'} ${curso.nombre}?`)) return
    setError('')
    setMensaje('')
    try {
      let actualizado
      if (curso.archivado) {
        actualizado = await api.patch(`/cursos/${cursoId}/`, { archivado: false })
      } else {
        await api.delete(`/cursos/${cursoId}/`)
        actualizado = { ...curso, archivado: true }
      }
      setCurso(actualizado)
      const mensaje = curso.archivado ? 'Curso reactivado.' : 'Curso archivado.'
      setMensaje(mensaje)
      if (!curso.archivado) {
        navigate('/profesor/cursos', { replace: true, state: { mensaje } })
      }
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function inscribir(evento) {
    evento.preventDefault()
    setError('')
    setMensaje('')
    try {
      await api.post(`/cursos/${cursoId}/grupos/`, { grupo: Number(grupoId) })
      setGrupoId('')
      setMostrarInscripcion(false)
      setMensaje('Grupo inscrito en el curso.')
      await cargar()
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  async function retirar(grupo) {
    if (!window.confirm(`¿Retirar a ${grupo.nombre} de ${curso.nombre}?`)) return
    setError('')
    setMensaje('')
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
  const gruposDisponibles = grupos.filter((grupo) => !gruposInscritos.some((item) => item.id === grupo.id))

  return (
    <div className="space-y-7">
      <Link to="/profesor/cursos" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Volver a cursos</Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">{curso.semestre}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-headline text-headline-lg">{curso.nombre}</h1>
            {curso.archivado && <span className="rounded-full bg-surface-container-high px-3 py-1 text-label-sm text-on-surface-variant">Archivado</span>}
          </div>
          <p className="mt-2 max-w-2xl text-body-md text-on-surface-variant">{curso.descripcion || 'Administra aquí los grupos y actividades de la asignatura.'}</p>
        </div>
        <Boton variante="secundario" onClick={exportar}><ArrowDownToLine className="size-4" /> Exportar notas</Boton>
      </header>
      <AvisoAccion mensaje={mensaje} error={error} />
      <Tarjeta titulo="Datos del curso">
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={guardarCurso}>
          <Campo etiqueta="Nombre" maxLength={100} required value={formCurso.nombre} onChange={(e) => setFormCurso({ ...formCurso, nombre: e.target.value })} />
          <Campo etiqueta="Semestre" maxLength={20} required value={formCurso.semestre} onChange={(e) => setFormCurso({ ...formCurso, semestre: e.target.value })} />
          <Campo como="select" etiqueta="Color identificador" value={formCurso.color} onChange={(e) => setFormCurso({ ...formCurso, color: e.target.value })}>
            <option value="verde">Verde</option><option value="azul">Azul</option><option value="violeta">Violeta</option><option value="naranja">Naranja</option><option value="rojo">Rojo</option>
          </Campo>
          <Campo como="textarea" etiqueta="Descripción" rows={2} className="sm:col-span-2" value={formCurso.descripcion} onChange={(e) => setFormCurso({ ...formCurso, descripcion: e.target.value })} />
          <div className="flex flex-wrap justify-between gap-3 sm:col-span-2"><Boton variante={curso.archivado ? 'secundario' : 'peligro'} onClick={archivarCurso}>{curso.archivado ? 'Reactivar curso' : 'Archivar curso'}</Boton><Boton type="submit">Guardar datos</Boton></div>
        </form>
      </Tarjeta>
      <Tarjeta titulo="Código de invitación" acciones={<KeyRound className="size-5 text-primary" />}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-headline-md tracking-widest">{curso.codigo_invitacion}</p>
            <p className="mt-1 text-body-md text-on-surface-variant">{curso.archivado ? 'No admite inscripciones mientras el curso esté archivado' : !curso.codigo_activo ? 'Desactivado' : curso.total_grupos >= 15 ? 'Curso lleno: el código no admite más grupos' : 'Activo'} ·{curso.total_grupos} de 15 grupos inscritos</p>
          </div>
          {!curso.archivado && <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" onClick={() => navigator.clipboard.writeText(curso.codigo_invitacion).then(() => setMensaje('Código copiado.')).catch(() => setError('No se pudo copiar el código.'))}><Clipboard className="size-4" /> Copiar</Boton>
            <Boton variante="secundario" onClick={() => gestionarCodigo('regenerar')}><RefreshCw className="size-4" /> Regenerar</Boton>
            <Boton variante="secundario" onClick={() => gestionarCodigo(curso.codigo_activo ? 'desactivar' : 'activar')}>{curso.codigo_activo ? 'Desactivar' : 'Activar'}</Boton>
          </div>}
        </div>
      </Tarjeta>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Tarjeta
          titulo={`Grupos inscritos (${curso.total_grupos}/15)`}
          acciones={<Boton variante="secundario" disabled={curso.archivado || curso.total_grupos >= 15 || gruposDisponibles.length === 0} onClick={() => setMostrarInscripcion(!mostrarInscripcion)}><Plus className="size-4" /> {mostrarInscripcion ? 'Cerrar' : 'Inscribir grupo'}</Boton>}
        >
          {mostrarInscripcion && <form className="mb-4 flex flex-wrap items-end gap-2 rounded bg-surface-container-low p-3" onSubmit={inscribir}>
            <Campo como="select" etiqueta="Grupo disponible" className="min-w-0 flex-1" value={grupoId} onChange={(e) => setGrupoId(e.target.value)} required>
              <option value="">Selecciona un grupo</option>
              {gruposDisponibles.map((grupo) => <option key={grupo.id} value={grupo.id}>{grupo.nombre}</option>)}
            </Campo>
            <Boton type="submit" disabled={curso.archivado || curso.total_grupos >= 15 || !grupoId}><Plus className="size-4" /> Inscribir</Boton>
          </form>}
          {gruposInscritos.length ? (
            <ul className="divide-y divide-outline-variant">
              {gruposInscritos.map((grupo) => (
                <li className="flex items-center justify-between gap-3 py-3" key={grupo.id}>
                  <Link to={`/profesor/grupos/${grupo.id}`} className="text-label-lg text-primary hover:underline">{grupo.nombre}</Link>
                  <Boton variante="texto" className="text-error" onClick={() => retirar(grupo)}>Retirar</Boton>
                </li>
              ))}
            </ul>
          ) : <p className="text-body-md text-on-surface-variant">Todavía no hay grupos inscritos.</p>}
        </Tarjeta>
        <Tarjeta titulo="Actividades" acciones={!curso.archivado && <Boton como={Link} to={`/profesor/actividades/nueva?curso=${curso.id}`}><Plus className="size-4" /> Nueva actividad</Boton>}>
          {retos.length ? (
            <ul className="divide-y divide-outline-variant">
              {retos.map((reto) => (
                <li key={reto.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <Link to={`/profesor/actividades/${reto.id}`} className="font-headline text-title-lg text-primary hover:underline">{reto.titulo}</Link>
                    <p className="mt-1 text-body-md text-on-surface-variant">{reto.estado} · {reto.puntaje_total} puntos · hasta {new Date(reto.fecha_fin).toLocaleString('es-CO')}</p>
                  </div>
                  <Boton como={Link} variante="secundario" to={`/profesor/actividades/${reto.id}/envios?curso=${curso.id}`}>Ver envíos</Boton>
                </li>
              ))}
            </ul>
          ) : <p className="text-body-md text-on-surface-variant">Este curso todavía no tiene actividades.</p>}
        </Tarjeta>
      </div>
    </div>
  )
}

export default DetalleCurso
