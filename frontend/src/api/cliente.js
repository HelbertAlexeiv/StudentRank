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

export class ErrorApi extends Error {
  /** `estado` es el código HTTP, o 0 si no hubo respuesta. `datos` es el JSON recibido, o null. */
  constructor(estado, datos = null) {
    const { detail, non_field_errors: generales, ...resto } = datos ?? {}
    const primerErrorCampo = Object.values(resto)
      .map((mensajes) => (Array.isArray(mensajes) ? mensajes[0] : mensajes))
      .find((mensaje) => typeof mensaje === 'string')
    super(
      detail ?? generales?.[0] ?? primerErrorCampo ?? MENSAJES[estado] ?? 'Ocurrió un error. Inténtalo de nuevo.',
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
