import { useState } from 'react'
import { Info } from 'lucide-react'
import fotoHelbert from '@/assets/equipo/helbert-alexeiv.webp'
import fotoCliente from '@/assets/equipo/jose-luis-garces.webp'
import fotoLaura from '@/assets/equipo/laura-rosas.webp'
import Boton from '@/components/Boton'
import Modal from '@/components/Modal'

const REPOSITORIO = 'https://github.com/HelbertAlexeiv/StudentRank'

// Un enlace sin dirección no se muestra.
const EQUIPO = [
  {
    nombre: 'Helbert Alexeiv',
    foto: fotoHelbert,
    rol: 'Desarrollo Full Stack',
    descripcion: 'Base del proyecto, cuentas, grupos y cursos, y despliegue en OCI y Vercel.',
    github: 'https://github.com/HelbertAlexeiv',
    linkedin: 'https://www.linkedin.com/in/helber-alexeiv-correa-uribe-68a4ba338/',
  },
  {
    nombre: 'Laura Rosas',
    foto: fotoLaura,
    rol: 'Desarrollo Full Stack',
    descripcion: 'Actividades, intentos y calificación, con sus pantallas para docentes y grupos.',
    github: 'https://github.com/LauraRosas10',
    linkedin: 'https://www.linkedin.com/in/laura-vanesa-rosas-mendez-5a6151324/',
  },
]

const CLIENTE = {
  nombre: 'Jose Luis Garces-Bautista',
  foto: fotoCliente,
  rol: 'Profesor de tiempo completo · UIS',
  descripcion:
    'Profesor investigador con más de 15 años de experiencia docente y consultor en finanzas corporativas.',
  linkedin: 'https://www.linkedin.com/in/jose-luis-garces-bautista-919a2a70/',
}

const VARIANTES = {
  verde: 'border-white/25 text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-white',
  clara: 'border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-primary focus-visible:outline-primary',
}

// lucide-react no trae logos de marcas.
const ICONOS = {
  GitHub:
    'M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.4-4-1.4-.6-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z',
  LinkedIn:
    'M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6h.1c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2Zm1.8 13.1H3.5V9h3.6v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z',
}

const ESTILO_TEXTO = 'text-body-md text-pretty text-on-surface-variant sm:text-body-lg'

function Enlace({ red, url, persona }) {
  if (!url) return null

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${red} de ${persona} (se abre en otra pestaña)`}
      className="inline-flex min-h-11 items-center gap-2 rounded px-2 text-label-lg text-primary transition-colors hover:bg-surface-container focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <Logo red={red} />
      {red}
    </a>
  )
}

// El margen negativo alinea el icono, y no su zona táctil, con el texto.
function Enlaces({ nombre, github, linkedin }) {
  return (
    <div className="-ml-2 flex items-center gap-1">
      <Enlace red="GitHub" url={github} persona={nombre} />
      {github && linkedin && <span className="size-[3px] rounded-full bg-outline" aria-hidden="true" />}
      <Enlace red="LinkedIn" url={linkedin} persona={nombre} />
    </div>
  )
}

function Logo({ red }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d={ICONOS[red]} />
    </svg>
  )
}

function Foto({ src, nombre }) {
  return (
    <img
      src={src}
      alt={`Foto de ${nombre}`}
      className="size-16 shrink-0 rounded-full border-2 border-secondary-container object-cover sm:size-20"
    />
  )
}

function Autor({ nombre, foto, rol, descripcion, github, linkedin }) {
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:gap-3 sm:px-6 sm:py-0 sm:first:pl-0 sm:last:pr-0">
      <div className="flex items-center gap-4">
        <Foto src={foto} nombre={nombre} />
        <div className="min-w-0">
          <h4 className="text-title-lg">{nombre}</h4>
          <p className="text-label-lg text-primary">{rol}</p>
        </div>
      </div>
      <p className={ESTILO_TEXTO}>{descripcion}</p>
      <div className="mt-auto">
        <Enlaces nombre={nombre} github={github} linkedin={linkedin} />
      </div>
    </li>
  )
}

function Cliente({ nombre, foto, rol, descripcion, github, linkedin }) {
  return (
    <div className="mt-5 border-y border-outline-variant py-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-headline text-title-lg">Cliente del proyecto</h3>
        <p className={ESTILO_TEXTO}>{nombre}</p>
      </div>
      <div className="flex items-start gap-4">
        <Foto src={foto} nombre={nombre} />
        <div className="min-w-0 flex-1">
          <p className="text-label-lg text-primary">{rol}</p>
          <p className={`mt-1 ${ESTILO_TEXTO}`}>{descripcion}</p>
          <Enlaces nombre={nombre} github={github} linkedin={linkedin} />
        </div>
      </div>
    </div>
  )
}

/**
 * Botón que abre la información del proyecto.
 *
 * <AcercaProyecto />
 * <AcercaProyecto variante="clara" texto="Acerca del equipo" />
 *
 * `variante`: verde (sobre fondo verde) | clara (sobre fondo claro).
 */
function AcercaProyecto({ variante = 'verde', texto = 'Equipo y cliente · Acerca del proyecto' }) {
  const [abierto, setAbierto] = useState(false)

  return (
    // `text-left` para que la ventana no herede el centrado del panel.
    <div className="text-left">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setAbierto(true)}
        className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 text-label-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${VARIANTES[variante]}`}
      >
        <Info className="size-4" aria-hidden="true" />
        {texto}
      </button>

      <Modal
        abierto={abierto}
        titulo="Acerca del proyecto"
        ancho="amplio"
        onCerrar={() => setAbierto(false)}
      >
        <p className={ESTILO_TEXTO}>
          StudentRank es una alternativa ligera a Moodle centrada en retos: el profesor publica
          retos con fecha y duración, cada grupo los resuelve una sola vez y cada reto genera su
          propio ranking y nota.
        </p>

        <h3 className="mt-6 mb-4 font-headline text-title-lg">Quiénes lo creamos</h3>
        <ul className="grid divide-outline-variant max-sm:divide-y sm:grid-cols-2 sm:divide-x">
          {EQUIPO.map((persona) => (
            <Autor key={persona.nombre} {...persona} />
          ))}
        </ul>

        <Cliente {...CLIENTE} />

        <Boton
          como="a"
          variante="secundario"
          href={REPOSITORIO}
          target="_blank"
          rel="noreferrer"
          className="mt-5 border-outline-variant!"
        >
          <Logo red="GitHub" />
          Ver el repositorio en GitHub
        </Boton>
      </Modal>
    </div>
  )
}

export default AcercaProyecto
