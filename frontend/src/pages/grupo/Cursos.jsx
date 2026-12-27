import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowRight, BookOpen, KeyRound } from 'lucide-react'
import { api } from '@/api/cliente'
import AvisoAccion from '@/components/AvisoAccion'
import Boton from '@/components/Boton'
import Campo from '@/components/Campo'
import Tarjeta from '@/components/Tarjeta'

function Cursos() {
  const location = useLocation()
  const [cursos, setCursos] = useState([])
  const [codigo, setCodigo] = useState('')
  const [cargando, setCargando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState(location.state?.mensaje || '')
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get('/cursos/')
      .then((datos) => { if (activo) setCursos(datos) })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [])

  async function unirse(evento) {
    evento.preventDefault()
    setEnviando(true)
    setMensaje('')
    setError('')
    try {
      const curso = await api.post('/cursos/unirse/', { codigo })
      setCursos((actuales) => [curso, ...actuales.filter((item) => item.id !== curso.id)])
      setCodigo('')
      setMensaje(`Te uniste al curso ${curso.nombre}.`)
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Espacio del grupo</p>
        <h1 className="mt-1 font-headline text-headline-lg">Mis cursos</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">Consulta actividades, resultados y rankings de tus asignaturas.</p>
      </header>
      <AvisoAccion mensaje={mensaje} error={error} />
      <Tarjeta titulo="Unirse a un curso" acciones={<KeyRound className="size-5 text-primary" />}>
        <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={unirse}>
          <Campo etiqueta="Código de invitación" ayuda="Solicita el código a tu docente." value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\s/g, '').toUpperCase().slice(0, 8))} required className="flex-1" />
          <Boton type="submit" cargando={enviando}>Unirse al curso</Boton>
        </form>
      </Tarjeta>
      {cargando ? <p className="py-8 text-on-surface-variant">Cargando cursos…</p> : cursos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
          <BookOpen className="mx-auto size-8 text-primary" />
          <h2 className="mt-3 font-headline text-title-lg">Todavía no estás inscrito</h2>
          <p className="mt-1 text-body-md text-on-surface-variant">Ingresa el código de invitación para agregar tu primer curso.</p>
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cursos.map((curso) => (
            <Tarjeta key={curso.id} className="transition-colors hover:border-primary/40">
              <Link to={`/grupo/cursos/${curso.id}`} className="block rounded focus-visible:outline-2 focus-visible:outline-primary">
                <div className="flex size-11 items-center justify-center rounded bg-secondary-container text-primary"><BookOpen className="size-5" /></div>
                <p className="mt-4 text-label-sm text-primary">{curso.semestre}</p>
                <h2 className="mt-1 font-headline text-title-lg">{curso.nombre}</h2>
                <p className="mt-2 min-h-10 text-body-md text-on-surface-variant">{curso.descripcion || 'Consulta las actividades y novedades del curso.'}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-label-lg text-primary">Ver actividades <ArrowRight className="size-4" /></span>
              </Link>
            </Tarjeta>
          ))}
        </section>
      )}
    </div>
  )
}

export default Cursos
