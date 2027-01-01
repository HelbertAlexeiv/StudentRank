import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Archive, BookOpen, Check, Plus, Users } from 'lucide-react'
import { api } from '@/api/cliente'
import { coincide } from '@/busqueda'
import AvisoAccion from '@/components/AvisoAccion'
import BarraBusqueda from '@/components/BarraBusqueda'
import Boton from '@/components/Boton'
import ModalNuevoCurso from '@/components/ModalNuevoCurso'
import SinResultados from '@/components/SinResultados'
import Tarjeta from '@/components/Tarjeta'
import TextoResaltado from '@/components/TextoResaltado'

const ACENTOS_CURSO = {
  verde: 'border-t-emerald-600',
  azul: 'border-t-sky-600',
  violeta: 'border-t-violet-600',
  naranja: 'border-t-orange-500',
  rojo: 'border-t-rose-600',
}

const ICONOS_CURSO = {
  verde: 'bg-emerald-100 text-emerald-800',
  azul: 'bg-sky-100 text-sky-800',
  violeta: 'bg-violet-100 text-violet-800',
  naranja: 'bg-orange-100 text-orange-800',
  rojo: 'bg-rose-100 text-rose-800',
}

function Cursos() {
  const location = useLocation()
  const [cursos, setCursos] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [formularioAbierto, setFormularioAbierto] = useState(false)
  const activos = cursos.filter((curso) => !curso.archivado)
  const archivados = cursos.filter((curso) => curso.archivado)
  const encontrados = cursos.filter((curso) =>
    coincide(busqueda, [curso.nombre, curso.semestre, curso.codigo_activo && curso.codigo_invitacion]))
  const activosVisibles = encontrados.filter((curso) => !curso.archivado)
  const archivadosVisibles = encontrados.filter((curso) => curso.archivado)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState(location.state?.mensaje || '')

  useEffect(() => {
    let activo = true
    api.get('/cursos/')
      .then((datos) => { if (activo) setCursos(datos) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [])

  function agregarCurso(curso) {
    setCursos((actuales) => [curso, ...actuales])
    setBusqueda('')
    setMensaje(`Se creó el curso ${curso.nombre}.`)
  }

  function abrirFormulario() {
    setError('')
    setMensaje('')
    setFormularioAbierto(true)
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Panel docente</p>
          <h1 className="mt-1 font-headline text-headline-lg">Mis cursos</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">Organiza tus asignaturas, grupos y actividades.</p>
        </div>
        <div className="flex gap-2">
          <div className="min-w-24 rounded-lg bg-secondary-container px-4 py-2 text-center text-on-secondary-container">
            <p className="text-label-sm">Activos</p><p className="font-headline text-title-lg">{activos.length}</p>
          </div>
          <div className="min-w-24 rounded-lg bg-surface-container px-4 py-2 text-center">
            <p className="text-label-sm text-on-surface-variant">Archivados</p><p className="font-headline text-title-lg">{archivados.length}</p>
          </div>
        </div>
      </header>
      <AvisoAccion mensaje={mensaje} error={error} />
      <ModalNuevoCurso
        abierto={formularioAbierto}
        cursos={cursos}
        onCerrar={() => setFormularioAbierto(false)}
        onCreado={agregarCurso}
        onError={setError}
      />
      {(cargando || cursos.length > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          <BarraBusqueda
            className="min-w-64 flex-1"
            etiqueta="Buscar en mis cursos"
            placeholder="Buscar por nombre, semestre o código"
            valor={busqueda}
            onCambio={setBusqueda}
            encontrados={encontrados.length}
            total={cursos.length}
            disabled={cargando}
          />
          <Boton className="min-h-11" onClick={abrirFormulario}>
            <Plus className="size-4" aria-hidden="true" /> Crear curso
          </Boton>
        </div>
      )}
      {cargando ? <p className="py-8 text-on-surface-variant">Cargando cursos…</p> : cursos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
          <BookOpen className="mx-auto size-8 text-primary" />
          <h2 className="mt-3 font-headline text-title-lg">Aún no tienes cursos</h2>
          <p className="mt-1 text-body-md text-on-surface-variant">Crea tu primer curso para invitar grupos.</p>
          <Boton className="mt-4" onClick={abrirFormulario}><Plus className="size-4" /> Crear primer curso</Boton>
        </div>
      ) : encontrados.length === 0 ? (
        <SinResultados titulo={`Ningún curso coincide con “${busqueda.trim()}”`} onLimpiar={() => setBusqueda('')} />
      ) : (activosVisibles.length > 0 || activos.length === 0) && (
        <section>
          {activos.length > 0 ? <>
            <h2 className="mb-4 font-headline text-title-lg">Cursos activos <span className="ml-2 text-label-sm text-on-surface-variant">{activosVisibles.length}</span></h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {activosVisibles.map((curso) => (
                <Tarjeta key={curso.id} className={`overflow-hidden border-t-4 shadow-sm transition hover:-translate-y-0.5 ${ACENTOS_CURSO[curso.color] || ACENTOS_CURSO.verde}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={`flex size-11 items-center justify-center rounded ${ICONOS_CURSO[curso.color] || ICONOS_CURSO.verde}`}><BookOpen className="size-5" /></div>
                    <span className="rounded-full bg-surface-container px-3 py-1 text-label-sm">{curso.semestre}</span>
                  </div>
                  <h3 className="mt-4 font-headline text-title-lg"><TextoResaltado texto={curso.nombre} busqueda={busqueda} /></h3>
                  <p className="mt-1 line-clamp-2 min-h-10 text-body-md text-on-surface-variant">{curso.descripcion || 'Gestiona grupos, actividades y rankings de este curso.'}</p>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-outline-variant pt-4">
                    <div className="rounded bg-surface-container-low p-3"><p className="inline-flex items-center gap-1 text-label-sm text-on-surface-variant"><Users className="size-4" /> Grupos</p><p className="mt-1 font-headline text-title-lg">{curso.total_grupos}<span className="font-body text-label-sm text-on-surface-variant"> / 15</span></p></div>
                    <div className="rounded bg-surface-container-low p-3"><p className="inline-flex items-center gap-1 text-label-sm text-on-surface-variant"><Check className="size-4" /> Código</p><p className={`mt-1 truncate text-label-lg ${curso.codigo_activo ? 'font-mono' : 'text-on-surface-variant'}`}>{curso.codigo_activo ? curso.codigo_invitacion : 'Desactivado'}</p></div>
                  </div>
                  <Boton como={Link} variante="secundario" className="mt-4 w-full" to={`/profesor/cursos/${curso.id}`}>Administrar curso</Boton>
                </Tarjeta>
              ))}
            </div>
          </> : <Tarjeta><p className="text-body-md text-on-surface-variant">No tienes cursos activos. Puedes reactivar uno archivado o crear un curso nuevo.</p></Tarjeta>}
        </section>
      )}
      {!cargando && archivadosVisibles.length > 0 && (
        <section>
          <h2 className="mb-4 inline-flex items-center gap-2 font-headline text-title-lg text-on-surface-variant"><Archive className="size-5" /> Cursos archivados <span className="text-label-sm">{archivadosVisibles.length}</span></h2>
          <div className="grid gap-3 md:grid-cols-2">
            {archivadosVisibles.map((curso) => <Tarjeta key={curso.id} className="opacity-80"><div className="flex items-center justify-between gap-3"><div><h3 className="font-headline text-title-lg"><TextoResaltado texto={curso.nombre} busqueda={busqueda} /></h3><p className="mt-1 text-body-md text-on-surface-variant">{curso.semestre} · {curso.total_grupos} grupos</p></div><Boton como={Link} variante="secundario" to={`/profesor/cursos/${curso.id}`}>Ver / reactivar</Boton></div></Tarjeta>)}
          </div>
        </section>
      )}
    </div>
  )
}

export default Cursos
