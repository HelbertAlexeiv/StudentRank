import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { FileSpreadsheet } from 'lucide-react'
import { useAuth } from '@/auth-context'
import { api } from '@/api/cliente'
import Tarjeta from '@/components/Tarjeta'

function Notas() {
  const { usuario } = useAuth()
  const [notas, setNotas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api.get('/cursos/')
      .then((cursos) => Promise.all(cursos.map((curso) =>
        api.get(`/cursos/${curso.id}/rankings/`).then((rankings) => rankings),
      )))
      .then((listas) => {
        if (!activo) return
        const filas = listas.flatMap((lista) => lista.flatMap((ranking) => {
          const fila = ranking.filas.find((item) => item.grupo_id === usuario?.grupo?.id)
          return fila ? [{ ...fila, curso: ranking.curso, curso_id: ranking.curso_id, reto: ranking.reto, reto_id: ranking.reto_id }] : []
        }))
        setNotas(filas)
      })
      .catch((fallo) => { if (activo) setError(fallo.message) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [usuario?.grupo?.id])

  return (
    <div className="space-y-6">
      <header><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">Seguimiento académico</p><h1 className="mt-1 font-headline text-headline-lg">Mis notas</h1><p className="mt-2 text-body-md text-on-surface-variant">Notas disponibles de los rankings publicados por tus docentes.</p></header>
      {error && <p role="alert" className="rounded bg-error-container p-3 text-on-error-container">{error}</p>}
      {cargando ? <p className="py-8 text-on-surface-variant">Cargando notas…</p> : notas.length ? (
        <Tarjeta titulo="Actividades calificadas" acciones={<FileSpreadsheet className="size-5 text-primary" />}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead><tr className="border-b border-outline-variant text-label-sm text-on-surface-variant"><th className="px-3 py-3">Curso</th><th className="px-3 py-3">Actividad</th><th className="px-3 py-3">Puntaje</th><th className="px-3 py-3">Nota</th><th className="px-3 py-3">Puesto</th></tr></thead>
              <tbody>{notas.map((nota) => <tr key={`${nota.curso_id}-${nota.reto_id}`} className="border-b border-outline-variant last:border-0"><td className="px-3 py-3">{nota.curso}</td><td className="px-3 py-3"><Link className="text-primary hover:underline" to={`/grupo/cursos/${nota.curso_id}/retos/${nota.reto_id}/ranking`}>{nota.reto}</Link></td><td className="px-3 py-3">{nota.puntaje}</td><td className="px-3 py-3 font-mono font-semibold">{Number(nota.nota).toFixed(2)}</td><td className="px-3 py-3">{nota.posicion}</td></tr>)}</tbody>
            </table>
          </div>
        </Tarjeta>
      ) : <Tarjeta><p className="text-body-md text-on-surface-variant">Tus notas aparecerán cuando el docente publique el ranking de cada actividad. La revisión de tus respuestas se puede habilitar por separado desde la actividad.</p></Tarjeta>}
    </div>
  )
}

export default Notas
