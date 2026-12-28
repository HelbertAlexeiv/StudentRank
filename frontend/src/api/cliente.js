/**
 * Cliente de la API de Django. Es el único lugar que usa `axios`.
 *
 *   const cursos = await api.get('/cursos/')
 *   const curso = await api.post('/cursos/', { nombre: 'Ingeco J2', semestre: '2027-1' })
 *
 * Las rutas terminan en "/", como las de Django. Si algo falla, lanza un ErrorApi:
 *
 *   catch (error) {
 *     setMensaje(error.message)
 *     setErrores(error.campos) // <Campo error={errores.nombre} />
 *   }
 *
 * Se llama a /api en el mismo dominio y el servidor lo reenvía a Django (en desarrollo,
 * el proxy de vite.config.js), así que no hace falta CORS.
 */
import axios from 'axios'

const http = axios.create({ baseURL: '/api', headers: { Accept: 'application/json' } })
const TOKEN_KEY = 'studentrank.tokens'

function leerTokens() {
  try {
    return JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null')
  } catch {
    sessionStorage.removeItem(TOKEN_KEY)
    return null
  }
}

export function guardarTokens(tokens) {
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
}

export function borrarTokens() {
  sessionStorage.removeItem(TOKEN_KEY)
}

export function leerTokenRenovacion() {
  return leerTokens()?.refresh
}

export function hayTokens() {
  const tokens = leerTokens()
  return Boolean(tokens?.access || tokens?.refresh)
}

function expirarSesion() {
  borrarTokens()
  window.dispatchEvent(new Event('studentrank:sesion-expirada'))
}

http.interceptors.request.use((config) => {
  const tokens = leerTokens()
  if (tokens?.access) config.headers.Authorization = `Bearer ${tokens.access}`
  return config
})

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    const tokens = leerTokens()
    // El token recién renovado tampoco sirve: la sesión ya no es válida.
    if (error.response?.status === 401 && config._reintento) expirarSesion()
    if (error.response?.status === 401 && tokens?.refresh && !config._reintento) {
      config._reintento = true
      try {
        const respuesta = await axios.post('/api/auth/refresh/', { refresh: tokens.refresh })
        guardarTokens({ ...tokens, access: respuesta.data.access })
        config.headers.Authorization = `Bearer ${respuesta.data.access}`
      } catch {
        expirarSesion()
        return Promise.reject(error)
      }
      return http(config)
    }
    return Promise.reject(error)
  },
)

const MENSAJES = {
  0: 'No se pudo conectar con el servidor. Revisa tu conexión.',
  400: 'Revisa los datos ingresados.',
  401: 'Debes iniciar sesión.',
  403: 'No tienes permiso para hacer esto.',
  404: 'No se encontró lo que buscabas.',
}

const ETIQUETAS_ERROR = {
  apellidos: 'Apellidos',
  codigo: 'Código',
  comentario: 'Comentario',
  cursos: 'Cursos',
  duracion_maxima: 'Duración máxima',
  email: 'Correo electrónico',
  elementos: 'Respuestas',
  fecha_fin: 'Fecha de cierre',
  fecha_inicio: 'Fecha de inicio',
  grupo: 'Grupo',
  nombre: 'Nombre',
  nombres: 'Nombres',
  opciones: 'Opciones',
  participantes: 'Participantes',
  password: 'Contraseña',
  puntaje: 'Puntaje',
  puntaje_total: 'Puntaje total',
  preguntas: 'Preguntas',
  publicado: 'Visibilidad',
  respuesta_numerica: 'Respuesta numérica',
  semestre: 'Semestre',
  titulo: 'Título',
}

function etiquetaError(campo) {
  return ETIQUETAS_ERROR[campo] || campo.replace(/_/g, ' ')
}

function listarErrores(valor, ruta = '') {
  if (typeof valor === 'string') return [ruta ? `${ruta}: ${valor}` : valor]
  if (Array.isArray(valor)) {
    return valor.flatMap((item, indice) => listarErrores(
      item,
      typeof item === 'object' && item !== null && ruta ? `${ruta} ${indice + 1}` : ruta,
    ))
  }
  if (valor && typeof valor === 'object') {
    return Object.entries(valor).flatMap(([campo, detalle]) => {
      const nombre = etiquetaError(campo)
      return listarErrores(detalle, ruta ? `${ruta} · ${nombre}` : nombre)
    })
  }
  return []
}

export class ErrorApi extends Error {
  /** `estado` es el código HTTP, o 0 si no hubo respuesta. `datos` es el JSON recibido, o null. */
  constructor(estado, datos = null) {
    const objeto = datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : {}
    const { detail, non_field_errors: generales, ...resto } = objeto
    const erroresCampos = Object.entries(resto)
      .flatMap(([campo, mensajes]) => listarErrores(mensajes, etiquetaError(campo)))
    const mensajeDirecto = typeof datos === 'string' ? datos : null
    const mensajeDetalle = typeof detail === 'string'
      ? detail
      : Array.isArray(detail) ? detail.join(' ') : null
    const mensajeGeneral = Array.isArray(generales)
      ? generales.join(' ')
      : typeof generales === 'string' ? generales : null
    super(
      mensajeDirecto
        ?? mensajeDetalle
        ?? mensajeGeneral
        ?? (erroresCampos.length ? `Revisa los datos: ${erroresCampos.join(' · ')}` : null)
        ?? MENSAJES[estado]
        ?? 'Ocurrió un error. Inténtalo de nuevo.',
    )
    this.name = 'ErrorApi'
    this.estado = estado
    this.datos = datos
    // DRF responde { campo: ['mensaje', ...] }; se deja el primer mensaje de cada campo.
    this.campos = Object.fromEntries(
      Object.entries(resto)
        .filter(([, mensajes]) => typeof mensajes?.[0] === 'string')
        .map(([campo, mensajes]) => [campo, [mensajes].flat()[0]]),
    )
  }
}

// Un 204 o una página de error de Django no traen JSON.
function leerJson(respuesta) {
  const esJson = respuesta.headers['content-type']?.includes('application/json')
  return esJson ? respuesta.data : null
}

async function pedir(method, url, data) {
  try {
    return leerJson(await http.request({ method, url, data }))
  } catch (error) {
    const { response } = error
    throw new ErrorApi(response?.status ?? 0, response ? leerJson(response) : null)
  }
}

export const api = {
  get: (ruta) => pedir('GET', ruta),
  post: (ruta, cuerpo) => pedir('POST', ruta, cuerpo),
  put: (ruta, cuerpo) => pedir('PUT', ruta, cuerpo),
  patch: (ruta, cuerpo) => pedir('PATCH', ruta, cuerpo),
  delete: (ruta) => pedir('DELETE', ruta),
  descargar: async (ruta) => {
    try {
      const response = await http.get(ruta, { responseType: 'blob' })
      return response.data
    } catch (error) {
      const { response } = error
      throw new ErrorApi(response?.status ?? 0, response ? leerJson(response) : null)
    }
  },
}
