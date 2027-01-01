import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Plus, UserRoundPlus, Users, X } from 'lucide-react'
import { api } from '@/api/cliente'
import { coincide } from '@/busqueda'
import AvisoAccion from '@/components/AvisoAccion'
import BarraBusqueda from '@/components/BarraBusqueda'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import SinResultados from '@/components/SinResultados'
import Tarjeta from '@/components/Tarjeta'
import TextoResaltado from '@/components/TextoResaltado'

const nombreCompleto = (participante) => `${participante.nombres} ${participante.apellidos}`

function Grupos() {
  const location = useLocation()
  const [cursos, setCursos] = useState([])
  const [cursoId, setCursoId] = useState('')
  const [grupos, setGrupos] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [grupoIdInscribir, setGrupoIdInscribir] = useState('')
  const [form, setForm] = useState({ nombre: '', email: '', password: '', nombres: '', apellidos: '' })
  const [crearAbierto, setCrearAbierto] = useState(false)
  const [inscribirAbierto, setInscribirAbierto] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState(location.state?.mensaje || '')

  const cursosActivos = useMemo(() => cursos.filter((curso) => !curso.archivado), [cursos])
  const cursoSeleccionado = cursosActivos.find((curso) => String(curso.id) === cursoId)
  // El código desactivado solo frena a los grupos; el profesor puede seguir inscribiendo.
  const cursoLleno = cursoSeleccionado?.total_grupos >= 15
  const gruposInscritos = cursoSeleccionado
    ? grupos.filter((grupo) => cursoSeleccionado.grupos.some((item) => item.id === grupo.id))
    : grupos
  const gruposVisibles = gruposInscritos.filter((grupo) =>
    coincide(busqueda, [grupo.nombre, grupo.email, ...grupo.participantes.map(nombreCompleto)]))
  const gruposDisponibles = cursoSeleccionado
    ? grupos.filter((grupo) => !cursoSeleccionado.grupos.some((item) => item.id === grupo.id))
    : []

  const cargar = useCallback(async () => {
    const [listaCursos, listaGrupos] = await Promise.all([
      api.get('/cursos/'),
      api.get('/grupos/'),
    ])
    setCursos(listaCursos)
    setGrupos(listaGrupos)
  }, [])

  useEffect(() => {
    let activo = true
    Promise.resolve()
      .then(() => cargar())
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [cargar])

  async function crear(evento) {
    evento.preventDefault()
    if (cursoLleno) {
      setError('El curso ya tiene 15 grupos. Selecciona “Todos los grupos” para crear la cuenta sin inscribirla.')
      return
    }
    setGuardando(true)
    setError('')
    setMensaje('')
    const payload = {
      nombre: form.nombre.trim(),
      email: form.email.trim(),
      password: form.password,
      participantes: [{ nombres: form.nombres.trim(), apellidos: form.apellidos.trim() }],
    }
    if (cursoSeleccionado) payload.curso = cursoSeleccionado.id
    try {
      const creado = await api.post('/grupos/', payload)
      setForm({ nombre: '', email: '', password: '', nombres: '', apellidos: '' })
      setCrearAbierto(false)
      setBusqueda('')
      setMensaje(cursoSeleccionado
        ? `Se creó ${creado.nombre} y se inscribió en ${cursoSeleccionado.nombre}.`
        : `Se creó la cuenta de ${creado.nombre}.`)
      await cargar()
    } catch (fallo) {
      setError(Object.values(fallo.campos || {}).flat().join(' ') || fallo.message)
    } finally {
      setGuardando(false)
    }
  }

  async function inscribir(evento) {
    evento.preventDefault()
    if (!cursoSeleccionado || !grupoIdInscribir) return
    setError('')
    setMensaje('')
    try {
      await api.post(`/cursos/${cursoSeleccionado.id}/grupos/`, {
        grupo: Number(grupoIdInscribir),
      })
      const nombreGrupo = grupos.find((grupo) => String(grupo.id) === grupoIdInscribir)?.nombre
      setGrupoIdInscribir('')
      setInscribirAbierto(false)
      setBusqueda('')
      setMensaje(`${nombreGrupo || 'El grupo'} fue inscrito en ${cursoSeleccionado.nombre}.`)
      await cargar()
    } catch (fallo) {
      setError(Object.values(fallo.campos || {}).flat().join(' ') || fallo.message)
    }
  }

  // Explica por qué aparece un grupo cuando lo buscado es un participante y no su nombre o correo.
  function participantesHallados(grupo) {
    if (!busqueda.trim() || coincide(busqueda, [grupo.nombre, grupo.email])) return []
    const palabras = busqueda.trim().split(/\s+/)
    return grupo.participantes.map(nombreCompleto)
      .filter((nombre) => palabras.some((palabra) => coincide(palabra, [nombre])))
  }

  async function retirar(grupo) {
    if (!window.confirm(`¿Retirar a ${grupo.nombre} de ${cursoSeleccionado.nombre}?`)) return
    setError('')
    setMensaje('')
    try {
      await api.delete(`/cursos/${cursoSeleccionado.id}/grupos/${grupo.id}/`)
      setMensaje(`${grupo.nombre} fue retirado del curso.`)
      await cargar()
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Gestión académica</p>
          <h1 className="mt-1 font-headline text-headline-lg">Grupos e inscritos</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">Selecciona un curso para administrar sus grupos o crea una cuenta nueva.</p>
        </div>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={() => { setCrearAbierto(!crearAbierto); setError('') }}>
            {crearAbierto ? <X className="size-4" /> : <UserRoundPlus className="size-4" />}
            {crearAbierto ? 'Cerrar' : 'Crear grupo'}
          </Boton>
          {cursoSeleccionado && (
            <Boton
              onClick={() => { setInscribirAbierto(!inscribirAbierto); setError('') }}
              disabled={!gruposDisponibles.length || cursoLleno}
            >
              {inscribirAbierto ? <X className="size-4" /> : <Plus className="size-4" />}
              {inscribirAbierto ? 'Cerrar' : 'Inscribir existente'}
            </Boton>
          )}
        </div>
      </header>

      <div className="grid gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4 sm:grid-cols-[minmax(16rem,1fr)_auto_auto] sm:items-end">
        <Campo como="select" etiqueta="Curso que estás administrando" value={cursoId} onChange={(e) => {
          setCursoId(e.target.value)
          setInscribirAbierto(false)
          setGrupoIdInscribir('')
          setBusqueda('')
          setMensaje('')
          setError('')
        }}>
          <option value="">Todos los grupos</option>
          {cursosActivos.map((curso) => <option key={curso.id} value={curso.id}>{curso.nombre} · {curso.semestre}</option>)}
        </Campo>
        <div className="rounded bg-surface-container-lowest px-4 py-2">
          <p className="text-label-sm text-on-surface-variant">{cursoSeleccionado ? 'Inscritos en el curso' : 'Grupos registrados'}</p>
          <p className="font-headline text-title-lg">{gruposInscritos.length}{cursoSeleccionado ? ' / 15' : ''}</p>
        </div>
        {cursoSeleccionado && <p className="pb-2 text-body-sm text-on-surface-variant">{cursoSeleccionado.semestre}</p>}
      </div>

      <AvisoAccion mensaje={mensaje} error={error} />

      {crearAbierto && (
        <Tarjeta
          titulo={cursoSeleccionado ? `Crear e inscribir en ${cursoSeleccionado.nombre}` : 'Crear cuenta de grupo'}
          acciones={<UserRoundPlus className="size-5 text-primary" />}
        >
          {cursoLleno && <p role="alert" className="mb-4 rounded bg-error-container p-3 text-body-md text-on-error-container">Este curso ya tiene 15 grupos. Cambia a “Todos los grupos” para crear una cuenta sin asociarla.</p>}
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={crear}>
            <Campo etiqueta="Nombre del grupo" maxLength={100} required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            <Campo etiqueta="Correo de acceso" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Campo etiqueta="Contraseña inicial" type="password" minLength={8} autoComplete="new-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <span />
            <Campo etiqueta="Nombres del primer participante" maxLength={100} required value={form.nombres} onChange={(e) => setForm({ ...form, nombres: e.target.value })} />
            <Campo etiqueta="Apellidos" maxLength={100} required value={form.apellidos} onChange={(e) => setForm({ ...form, apellidos: e.target.value })} />
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Boton variante="secundario" onClick={() => setCrearAbierto(false)}>Cancelar</Boton>
              <Boton type="submit" cargando={guardando} disabled={cursoLleno}>Crear grupo</Boton>
            </div>
          </form>
        </Tarjeta>
      )}

      {inscribirAbierto && cursoSeleccionado && (
        <Tarjeta titulo={`Inscribir grupo en ${cursoSeleccionado.nombre}`} acciones={<Users className="size-5 text-primary" />}>
          <form className="flex flex-wrap items-end gap-3" onSubmit={inscribir}>
            <Campo como="select" etiqueta="Grupo existente" className="min-w-60 flex-1" value={grupoIdInscribir} onChange={(e) => setGrupoIdInscribir(e.target.value)} required>
              <option value="">Selecciona un grupo</option>
              {gruposDisponibles.map((grupo) => <option key={grupo.id} value={grupo.id}>{grupo.nombre} · {grupo.email}</option>)}
            </Campo>
            <Boton type="submit" disabled={!grupoIdInscribir || cursoLleno}><Plus className="size-4" /> Inscribir en este curso</Boton>
          </form>
        </Tarjeta>
      )}

      <section>
        <h2 className="mb-4 font-headline text-title-lg">{cursoSeleccionado ? `Grupos de ${cursoSeleccionado.nombre}` : 'Todos los grupos'}</h2>
        {(cargando || gruposInscritos.length > 0) && (
          <BarraBusqueda
            className="mb-4"
            etiqueta="Buscar grupos"
            placeholder="Buscar por grupo, correo o participante"
            valor={busqueda}
            onCambio={setBusqueda}
            encontrados={gruposVisibles.length}
            total={gruposInscritos.length}
            disabled={cargando}
          />
        )}
        {cargando ? <p className="text-on-surface-variant">Cargando grupos…</p> : gruposInscritos.length > 0 && gruposVisibles.length === 0 ? (
          <SinResultados titulo={`Ningún grupo coincide con “${busqueda.trim()}”`} onLimpiar={() => setBusqueda('')} />
        ) : gruposInscritos.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {gruposVisibles.map((grupo) => {
              const hallados = participantesHallados(grupo)
              return (
              <Tarjeta key={grupo.id} className="border-l-4 border-l-primary">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-primary"><Users className="size-5" /></span>
                    <div className="min-w-0">
                      <h3 className="font-headline text-title-lg"><TextoResaltado texto={grupo.nombre} busqueda={busqueda} /></h3>
                      <p className="truncate text-body-md text-on-surface-variant">{grupo.email}</p>
                      <p className="mt-1 text-label-sm text-on-surface-variant">{grupo.participantes.length} participantes</p>
                      {hallados.length > 0 && <p className="mt-1 text-label-sm text-on-surface-variant"><TextoResaltado texto={hallados.join(', ')} busqueda={busqueda} /></p>}
                    </div>
                  </div>
                  <Boton como={Link} variante="secundario" to={`/profesor/grupos/${grupo.id}`}>Administrar</Boton>
                </div>
                {cursoSeleccionado && <Boton variante="texto" className="mt-3 text-error" onClick={() => retirar(grupo)}>Retirar del curso</Boton>}
              </Tarjeta>
              )
            })}
          </div>
        ) : (
          <Tarjeta>
            <p className="text-body-md text-on-surface-variant">
              {cursoSeleccionado ? 'Todavía no hay grupos inscritos en este curso.' : 'No hay grupos registrados.'}
            </p>
          </Tarjeta>
        )}
      </section>
    </div>
  )
}

export default Grupos
