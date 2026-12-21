import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, BookOpen, ClipboardList, Eye, GraduationCap, Trophy } from 'lucide-react'
import logotipo from '@/assets/Logotipo.webp'
import Boton from '@/components/Boton'
import Tarjeta from '@/components/Tarjeta'

const ACTIVIDADES_INICIALES = [
  { id: 1, titulo: 'Taller 2: Derivadas implícitas', curso: 'Cálculo Diferencial', cierre: '20 dic · 11:59 p. m.', estado: 'ABIERTO', puntaje: 20 },
  { id: 2, titulo: 'Quiz 1: Límites y continuidad', curso: 'Cálculo Diferencial', cierre: 'Publicado el 18 dic', estado: 'RANKING_PUBLICADO', puntaje: 10 },
  { id: 3, titulo: 'Análisis: Razón de cambio', curso: 'Cálculo Diferencial', cierre: '22 dic · 8:00 a. m.', estado: 'PROGRAMADO', puntaje: 30 },
]

function Demo() {
  const [modo, setModo] = useState('GRUPO')
  const [actividades, setActividades] = useState(ACTIVIDADES_INICIALES)
  const [resueltas, setResueltas] = useState([])

  function agregarActividad() {
    const id = Math.max(...actividades.map((item) => item.id), 0) + 1
    setActividades([{ id, titulo: `Actividad de práctica ${id}`, curso: 'Cálculo Diferencial', cierre: 'Sin publicar', estado: 'BORRADOR', puntaje: 15 }, ...actividades])
  }

  return (
    <main className="min-h-screen bg-surface">
      <header className="border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4"><img src={logotipo} alt="StudentRank" className="h-6 w-auto" /><span className="rounded-full bg-secondary-container px-3 py-1 text-label-sm text-on-secondary-container">Demostración</span></div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded border border-outline-variant p-1" role="group" aria-label="Cambiar vista demo">
              <button type="button" className={`rounded px-3 py-2 text-label-sm ${modo === 'DOCENTE' ? 'bg-primary text-on-primary' : ''}`} onClick={() => setModo('DOCENTE')}>Docente</button>
              <button type="button" className={`rounded px-3 py-2 text-label-sm ${modo === 'GRUPO' ? 'bg-primary text-on-primary' : ''}`} onClick={() => setModo('GRUPO')}>Grupo</button>
            </div>
            <Boton como={Link} variante="secundario" to="/login">Iniciar sesión</Boton>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <Link to="/login" className="inline-flex items-center gap-2 text-label-lg text-primary hover:underline"><ArrowLeft className="size-4" /> Salir de la demo</Link>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-label-sm font-semibold uppercase tracking-wide text-primary">UIS Académico · {modo === 'DOCENTE' ? 'Vista docente' : 'Vista de grupo'}</p><h1 className="mt-1 font-headline text-display-lg max-sm:text-headline-lg">{modo === 'DOCENTE' ? 'Cursos y actividades' : 'Mis actividades'}</h1><p className="mt-2 text-body-md text-on-surface-variant">Demo local con datos de ejemplo. Los cambios se reinician al recargar la página.</p></div>
          {modo === 'DOCENTE' && <Boton onClick={agregarActividad}><ClipboardList className="size-4" /> Crear actividad de prueba</Boton>}
        </header>
        <div className="grid gap-4 md:grid-cols-3">
          <Tarjeta><div className="flex items-center gap-3"><BookOpen className="size-5 text-primary" /><span className="text-label-sm text-on-surface-variant">Curso activo</span></div><p className="mt-3 font-headline text-title-lg">Cálculo Diferencial</p><p className="mt-1 text-body-md text-on-surface-variant">MAT-201 · 2026-2</p></Tarjeta>
          <Tarjeta><div className="flex items-center gap-3"><GraduationCap className="size-5 text-primary" /><span className="text-label-sm text-on-surface-variant">Grupos inscritos</span></div><p className="mt-3 font-headline text-title-lg">12 de 15</p><p className="mt-1 text-body-md text-on-surface-variant">Códigos de invitación y equipos</p></Tarjeta>
          <Tarjeta><div className="flex items-center gap-3"><Trophy className="size-5 text-primary" /><span className="text-label-sm text-on-surface-variant">Rankings publicados</span></div><p className="mt-3 font-headline text-title-lg">3 actividades</p><p className="mt-1 text-body-md text-on-surface-variant">Puntaje y nota por posición</p></Tarjeta>
        </div>
        {modo === 'GRUPO' && <Tarjeta titulo="Tabla de posiciones · Quiz 1">
          <div className="overflow-x-auto"><table className="w-full min-w-[500px] text-left"><thead><tr className="border-b border-outline-variant text-label-sm text-on-surface-variant"><th className="px-3 py-3">Puesto</th><th className="px-3 py-3">Grupo</th><th className="px-3 py-3">Puntaje</th><th className="px-3 py-3">Nota</th></tr></thead><tbody>{[['1', 'Los Integrales', '10', '5.00'], ['2', 'Grupo Alfa', '9', '4.86'], ['3', 'Los Límites', '8', '4.73']].map((fila) => <tr key={fila[0]} className="border-b border-outline-variant last:border-0"><td className="px-3 py-3">{fila[0]}</td><td className="px-3 py-3">{fila[1]}</td><td className="px-3 py-3">{fila[2]}</td><td className="px-3 py-3 font-mono">{fila[3]}</td></tr>)}</tbody></table></div>
        </Tarjeta>}
        <section>
          <h2 className="mb-4 font-headline text-headline-md">Actividades del curso</h2>
          <div className="space-y-3">
            {actividades.map((actividad) => (
              <Tarjeta key={actividad.id}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div><p className="text-label-sm text-primary">{actividad.curso}</p><h3 className="mt-1 font-headline text-title-lg">{actividad.titulo}</h3><p className="mt-1 text-body-md text-on-surface-variant">{actividad.cierre} · {actividad.puntaje} puntos</p></div>
                  {modo === 'DOCENTE' ? (
                    <div className="flex items-center gap-2"><span className="rounded-full bg-surface-container px-3 py-1 text-label-sm">{actividad.estado}</span><Boton variante="secundario" onClick={() => setActividades(actividades.map((item) => item.id === actividad.id ? { ...item, estado: 'CALIFICADO' } : item))}><Eye className="size-4" /> Revisar</Boton></div>
                  ) : actividad.estado === 'ABIERTO' ? (
                    <Boton variante={resueltas.includes(actividad.id) ? 'secundario' : 'primario'} disabled={resueltas.includes(actividad.id)} onClick={() => setResueltas([...resueltas, actividad.id])}>{resueltas.includes(actividad.id) ? 'Envío guardado' : 'Responder'}</Boton>
                  ) : <span className="rounded-full bg-surface-container px-3 py-1 text-label-sm">{actividad.estado === 'RANKING_PUBLICADO' ? 'Ranking publicado' : actividad.estado === 'PROGRAMADO' ? 'Programado' : actividad.estado}</span>}
                </div>
              </Tarjeta>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}

export default Demo
