import { createBrowserRouter, Navigate } from 'react-router'
import LayoutGrupo from '@/layouts/LayoutGrupo'
import LayoutProfesor from '@/layouts/LayoutProfesor'
import LayoutSimple from '@/layouts/LayoutSimple'
import CursosGrupo from '@/pages/grupo/Cursos'
import DetalleCursoGrupo from '@/pages/grupo/DetalleCurso'
import Perfil from '@/pages/grupo/Perfil'
import RankingGrupo from '@/pages/grupo/Ranking'
import Notas from '@/pages/grupo/Notas'
import ResolverReto from '@/pages/grupo/ResolverReto'
import Revision from '@/pages/grupo/Revision'
import Actividades from '@/pages/profesor/Actividades'
import CursosProfesor from '@/pages/profesor/Cursos'
import DetalleCursoProfesor from '@/pages/profesor/DetalleCurso'
import DetalleGrupo from '@/pages/profesor/DetalleGrupo'
import DetalleRanking from '@/pages/profesor/DetalleRanking'
import EditorActividad from '@/pages/profesor/EditorActividad'
import Envios from '@/pages/profesor/Envios'
import Grupos from '@/pages/profesor/Grupos'
import Rankings from '@/pages/profesor/Rankings'
import Login from '@/pages/publico/Login'
import Inicio from '@/pages/publico/Inicio'
import NoEncontrada from '@/pages/publico/NoEncontrada'
import Recuperar from '@/pages/publico/Recuperar'
import Registro from '@/pages/publico/Registro'
import Restablecer from '@/pages/publico/Restablecer'
import Demo from '@/pages/publico/Demo'
import { RutaProtegida } from '@/auth'

export const router = createBrowserRouter([
  { path: '/demo', element: <Demo /> },
  { path: '/', element: <Inicio /> },
  {
    path: '/profesor',
    element: <RutaProtegida rol="PROFESOR"><LayoutProfesor /></RutaProtegida>,
    children: [
      { index: true, element: <Navigate to="cursos" replace /> },
      { path: 'cursos', element: <CursosProfesor /> },
      { path: 'cursos/:cursoId', element: <DetalleCursoProfesor /> },
      { path: 'grupos', element: <Grupos /> },
      { path: 'grupos/:grupoId', element: <DetalleGrupo /> },
      { path: 'actividades', element: <Actividades /> },
      { path: 'actividades/nueva', element: <EditorActividad /> },
      { path: 'actividades/:retoId', element: <EditorActividad /> },
      { path: 'actividades/:retoId/envios', element: <Envios /> },
      { path: 'rankings', element: <Rankings /> },
      // El ranking es por reto y por curso (RF-37).
      { path: 'rankings/:cursoId/:retoId', element: <DetalleRanking /> },
    ],
  },
  {
    path: '/grupo',
    element: <RutaProtegida rol="GRUPO"><LayoutGrupo /></RutaProtegida>,
    children: [
      { index: true, element: <Navigate to="cursos" replace /> },
      { path: 'cursos', element: <CursosGrupo /> },
      { path: 'cursos/:cursoId', element: <DetalleCursoGrupo /> },
      { path: 'cursos/:cursoId/retos/:retoId/ranking', element: <RankingGrupo /> },
      { path: 'cursos/:cursoId/retos/:retoId/revision', element: <Revision /> },
      { path: 'notas', element: <Notas /> },
      { path: 'perfil', element: <Perfil /> },
    ],
  },
  {
    element: <LayoutSimple />,
    children: [
      { path: '/login', element: <Login /> },
      { path: '/registro', element: <Registro /> },
      { path: '/recuperar', element: <Recuperar /> },
      { path: '/grupo/cursos/:cursoId/retos/:retoId', element: <RutaProtegida rol="GRUPO"><ResolverReto /></RutaProtegida> },
      { path: '/reset-password/:uid/:token', element: <Restablecer /> },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
])
