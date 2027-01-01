import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { BookOpen } from 'lucide-react'
import { api } from '@/api/cliente'
import { coincide } from '@/busqueda'
import AvisoAccion from '@/components/AvisoAccion'
import BarraBusqueda from '@/components/BarraBusqueda'
import Boton from '@/components/Boton'
import CampoCodigo from '@/components/CampoCodigo'
import SinResultados from '@/components/SinResultados'
import Tarjeta from '@/components/Tarjeta'
import TextoResaltado from '@/components/TextoResaltado'
import { COLORES_CURSO } from '@/colores-curso'

function colorDe(curso) {
  return COLORES_CURSO.find((color) => color.valor === curso.color) ?? COLORES_CURSO[0]
}

function Cursos() {
  const location = useLocation()
  const [cursos, setCursos] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [codigo, setCodigo] = useState('')
  const [cargando, setCargando] = useState(true)
  // `estado` anima las casillas del código; el curso o el error se muestran al revelar el resultado.
  const [verificacion, setVerificacion] = useState({ estado: 'escribir' })
  const [mensaje, setMensaje] = useState(location.state?.mensaje || '')
  const [error, setError] = useState('')
  const encontrados = cursos.filter((curso) => coincide(busqueda, [curso.nombre, curso.semestre]))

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
    if (verificacion.estado !== 'escribir') return
    setVerificacion({ estado: 'verificando' })
    setMensaje('')
    setError('')
    try {
      const curso = await api.post('/cursos/unirse/', { codigo })
      setVerificacion({ estado: 'valido', curso })
    } catch (fallo) {
      if (fallo.campos?.codigo) {
        setVerificacion({ estado: 'invalido', error: fallo.message })
      } else {
        // Falló la conexión o el servidor, no el código: se conserva lo escrito.
        setVerificacion({ estado: 'escribir' })
        setError(fallo.message)
      }
    }
  }

  function mostrarResultado() {
    const { curso, error: motivo } = verificacion
    if (curso) {
      setCursos((actuales) => [curso, ...actuales.filter((item) => item.id !== curso.id)])
      setBusqueda('')
      setMensaje(`Te uniste al curso ${curso.nombre}.`)
    } else {
      setError(motivo)
    }
  }

  function reiniciarCodigo() {
    setCodigo('')
    setVerificacion({ estado: 'escribir' })
  }

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-headline text-headline-lg">Mis cursos</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">Consulta actividades, resultados y rankings de tus asignaturas.</p>
      </header>
      <AvisoAccion mensaje={mensaje} error={error} />
      <Tarjeta className="shadow-sm">
        <form className="mx-auto flex max-w-110 flex-col gap-4" onSubmit={unirse}>
          <CampoCodigo etiqueta="Código para unirse a un curso" name="codigo" value={codigo} onCambio={setCodigo} estado={verificacion.estado} onRevelado={mostrarResultado} onFin={reiniciarCodigo} required />
          <Boton type="submit">Unirse al curso</Boton>
        </form>
      </Tarjeta>
      <section aria-labelledby="titulo-cursos">
        <div className="mb-5 flex items-center gap-3 border-b border-outline-variant pb-3">
          <h2 id="titulo-cursos" className="font-headline text-headline-md">Cursos inscritos</h2>
          {!cargando && <span className="rounded-full bg-surface-container-highest px-2.5 py-1 text-label-sm font-semibold">{cursos.length}</span>}
        </div>
        {(cargando || cursos.length > 0) && (
          <BarraBusqueda
            className="mb-5"
            etiqueta="Buscar en mis cursos"
            placeholder="Buscar por nombre o semestre"
            valor={busqueda}
            onCambio={setBusqueda}
            encontrados={encontrados.length}
            total={cursos.length}
            disabled={cargando}
          />
        )}
        {cargando ? <p className="py-8 text-on-surface-variant">Cargando cursos…</p> : cursos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
            <BookOpen className="mx-auto size-8 text-primary" aria-hidden="true" />
            <h3 className="mt-3 font-headline text-title-lg">Todavía no estás inscrito</h3>
            <p className="mt-1 text-body-md text-on-surface-variant">Ingresa el código de invitación para agregar tu primer curso.</p>
          </div>
        ) : encontrados.length === 0 ? (
          <SinResultados titulo={`Ningún curso coincide con “${busqueda.trim()}”`} onLimpiar={() => setBusqueda('')} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {encontrados.map((curso) => {
              const color = colorDe(curso)
              return (
                <Tarjeta key={curso.id} className={`overflow-hidden border-t-4 shadow-sm transition hover:-translate-y-0.5 ${color.acento}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={`flex size-11 items-center justify-center rounded ${color.icono}`}><BookOpen className="size-5" aria-hidden="true" /></div>
                    <span className="rounded-full bg-surface-container px-3 py-1 text-label-sm">{curso.semestre}</span>
                  </div>
                  <h3 className="mt-4 font-headline text-title-lg"><TextoResaltado texto={curso.nombre} busqueda={busqueda} /></h3>
                  <p className="mt-1 line-clamp-2 min-h-10 text-body-md text-on-surface-variant">{curso.descripcion || 'Consulta las actividades y novedades del curso.'}</p>
                  <Boton como={Link} variante="secundario" className="mt-4 w-full" to={`/grupo/cursos/${curso.id}`} aria-label={`Ver actividades de ${curso.nombre}`}>Ver actividades</Boton>
                </Tarjeta>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default Cursos
