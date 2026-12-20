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
    super(
      detail ?? generales?.[0] ?? MENSAJES[estado] ?? 'Ocurrió un error. Inténtalo de nuevo.',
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
}
