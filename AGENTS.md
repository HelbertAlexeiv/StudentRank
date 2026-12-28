# AGENTS.md

Guía para los agentes de código que trabajan en este repositorio.

## Estado del proyecto

La especificación completa (RF-01..RF-47, RNF-01..RNF-05) está en la wiki, clonada en `StudentRank.wiki/` (repo git aparte, ignorado por este). Lee las páginas de la wiki que apliquen antes de implementar cualquier cosa (índice en `StudentRank.wiki/Home.md`), cita los IDs de requerimiento (ej. `RF-27`) cuando aplique, y actualiza este archivo con los comandos nuevos a medida que se agreguen. El backend usa Django REST Framework con JWT; los módulos de autenticación, cursos, grupos, actividades, intentos, calificación, rankings y exportación están en `backend/`. El frontend (`frontend/`) consume `/api` mediante `src/api/cliente.js` y la sesión por roles se controla en `src/auth.jsx`.

## Backend: configuración y comandos

El proyecto Django está en `backend/` (proyecto `backend`, apps `cuentas`, `cursos`, `retos`, `intentos`, `rankings`), con su entorno virtual en `backend/venv`. Ejecuta los comandos desde `backend/`:

```
venv\Scripts\activate            # o: venv/Scripts/python.exe ...
pip install -r requirements.txt
python manage.py runserver
python manage.py test            # una app: python manage.py test retos
```

La configuración sensible se lee con `django-environ` desde el `.env` de la raíz del repo (ignorado por git). Copia `.env.example` y genera la clave con `python -c "from django.core.management.utils import get_random_secret_key as g; print(g())"`. Variables: `SECRET_KEY`, `DEBUG` (por defecto `False`), `ALLOWED_HOSTS` (lista separada por comas), `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` y la configuración SMTP (`EMAIL_*`) para habilitar el correo de recuperación en producción. El backend usa el correo de consola por defecto en desarrollo.

Cerrar sesión revoca el token de renovación en la lista negra de simplejwt; `python manage.py flushexpiredtokens` borra los tokens ya vencidos.

Base de datos: PostgreSQL con el driver `psycopg` 3 (`django.db.backends.postgresql`); no se usa SQLite.

Docker (desde la raíz del repo, donde está `compose.yaml`): levanta `db` (postgres:18-alpine, volumen `postgres_data`, expuesto en el puerto 5432 del host) y `backend` (runserver en :8000, con el código montado para recarga automática) y `frontend` (Vite en :5173, con recarga en caliente). `db` y `backend` leen ese mismo `.env`; dentro de Compose, `DB_HOST` se sobreescribe a `db`, mientras que fuera de Docker se usa `localhost`.

```
docker compose up -d --build
docker compose exec backend python manage.py <comando>   # ej. migrate, test
docker compose logs -f backend
docker compose up -d --build -V frontend                  # tras cambiar package.json
```

El contenedor `frontend` usa sus propios `node_modules` (volumen anónimo), separados de los de Windows; `-V` los renueva.

Frontend sin Docker (desde `frontend/`): `npm install`, `npm run dev`, `npm run build`, `npm run lint`.

Verificación focalizada: desde `backend/`, `venv\Scripts\python.exe manage.py check` y `venv\Scripts\python.exe manage.py test rankings`.

## Producción

El backend va en OCI y el frontend en Vercel; los pasos están en `StudentRank.wiki/Despliegue.md`.

```
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml exec studentrank-api python manage.py <comando>
bash deploy/backup.sh                                     # copia de la base (RNF-05)
```

- `compose.prod.yaml` no publica puertos: un Caddy externo, en la red `edge`, reenvía a `studentrank-api:8000`. Los estáticos de `/admin` los sirve WhiteNoise.
- `frontend/vercel.json` reenvía `/api` al dominio del backend; si ese dominio cambia, hay que cambiarlo ahí.
- `main` es la rama de producción.

## Frontend: estructura y convenciones

- JavaScript, React Router y Tailwind 4 con componentes propios; iconos de `lucide-react`. El alias `@` apunta a `frontend/src`.
- `src/routes.jsx` define todas las rutas; `src/layouts/` tiene la barra compartida y los layouts de profesor, grupo y pantallas sin barra; `src/pages/{publico,profesor,grupo}/` tiene una pantalla por ruta. Las que faltan usan `PantallaPendiente`.
- `src/components/` tiene los componentes compartidos: `Boton`, `Campo`, `Tarjeta`, `Modal`, `Tabla` y `EtiquetaEstado`. Cada archivo empieza con un ejemplo de uso; reutilízalos antes de crear otros.
- Los colores, fuentes, radios y tamaños de texto se definen en `@theme` de `src/index.css` (`bg-primary`, `text-on-surface-variant`, `text-title-lg`). Usa esas clases en lugar de valores sueltos. Solo hay tema claro.
- `Campo` conserva la validación HTML (required, email, longitudes y rangos) y `AvisoAccion` mantiene errores/mensajes fijos en pantalla hasta que se cierre o se navegue; `ErrorApi.message` resume todos los errores de campo en español.
- `src/auth.jsx` protege las rutas por rol (RF-06); el cliente guarda tokens JWT durante la pestaña y renueva el token de acceso.
- `src/api/cliente.js` es el único lugar que usa `axios` (el cliente HTTP del proyecto; no uses `fetch`): las pantallas llaman a `api.get/post/put/patch/delete/descargar` y los fallos llegan como `ErrorApi` (`message` y `campos`, a partir de los errores de DRF).
- El navegador siempre llama a `/api` en su mismo dominio, por lo que no se usa CORS.
- Vite reenvía `/api` a `API_PROXY_TARGET` (por defecto `http://localhost:8000`; en Compose, `http://backend:8000`).

## Modelos: convenciones y decisiones

- Las FK entre apps se declaran como texto (`ForeignKey('cuentas.Grupo')`). Para el usuario se usa `settings.AUTH_USER_MODEL`. `rankings` no tiene modelos: calcula ranking, nota y Excel a partir de las otras apps.
- `cuentas.Usuario` inicia sesión con **correo** (`USERNAME_FIELD = 'email'`, sin `username`) y tiene `rol` PROFESOR/GRUPO. Un constraint impide un segundo profesor; la cuenta del profesor se crea con `createsuperuser`. El correo se guarda sin espacios y en minúsculas (`Usuario.save`), y el inicio de sesión no distingue mayúsculas; `QuerySet.update` y `bulk_create` se saltan esa normalización.
- Un participante solo puede estar en un grupo (RF-03): `Participante.clave` (nombre sin mayúsculas, tildes ni espacios sobrantes) es única en la base. Guarda participantes con `save()`/`create()`; `bulk_create` y `QuerySet.update` no calculan la clave.
- `Intento` cuelga de `RetoCurso` (no de `Reto`), porque el ranking es por reto y por curso.
- **No se usa formato Cloze**: las preguntas se arman de forma visual en el frontend, sin sintaxis que escribir; una `Pregunta` tiene un `enunciado` en texto plano y uno o varios `CampoRespuesta` ordenados por `orden`, cada uno con su `tipo`. El `puntaje` de la pregunta se reparte entre sus campos según `peso`.
- `Reto.publicado = False` equivale a borrador. `estado_por_fechas` solo resuelve borrador/programado/abierto/cerrado; calificado y ranking publicado se calculan por `RetoCurso`.
- `Respuesta.pregunta` y `RespuestaElemento.campo` usan `on_delete=RESTRICT`: no se puede borrar una pregunta ya respondida, pero sí el reto completo en cascada.

## Stack previsto

- Backend: Django + Django REST Framework
- Frontend: React + Vite + Tailwind (responsive; sin app móvil nativa)
- Despliegue: backend en Oracle Cloud Infrastructure y frontend en Vercel, servidos por HTTPS
- La ruta `/demo` (RF-46/47) funciona solo en el frontend con datos simulados, sin cuenta ni backend; permite cambiar entre vista de profesor y grupo y se reinicia al recargar.

## Esenciales del dominio

- **Solo dos roles**: Profesor y Grupo (RF-06). Hay una única cuenta de profesor, creada al desplegar; no hay autorregistro de profesores (RF-07).
- **El Grupo es la cuenta de usuario.** Los participantes son solo nombres (nombres y apellidos en campos separados) dentro de un grupo y no tienen login. Los nombres de grupo son únicos en toda la plataforma (RF-03).
- **Curso**: máximo 15 grupos inscritos; al llegar a 15, el código de invitación deja de aceptar inscripciones (RF-11). El código se puede regenerar o desactivar.
- **Reto**: se puede asignar a varios cursos; tiene una ventana de inicio/fin y una duración máxima del intento obligatoria. Estados: borrador → programado → abierto → cerrado → calificado → ranking publicado (RF-19). El docente cambia la visibilidad desde la lista; solo puede ocultar un reto antes de que exista algún intento. Las preguntas quedan bloqueadas en cuanto un grupo lo inicia (RF-17).
- **Preguntas**: se crean de forma visual (sin sintaxis Cloze); tipos numérica con tolerancia, selección única, selección múltiple y abierta (calificada a mano). El puntaje total va de 1 a 100 y se reparte entre las preguntas; el sistema avisa si la suma no coincide (RF-23).
- **Intento**: exactamente uno por grupo y por reto, sin reinicio por el grupo (RF-27). Mientras el reto siga abierto y no se hayan publicado revisión ni ranking, el docente puede reabrir el intento de un grupo específico; se conservan sus respuestas, se reinicia su tiempo (limitado por el cierre del reto) y se invalidan sus calificaciones/comentarios, sin afectar a los demás grupos. Las respuestas se guardan automáticamente; el tiempo sigue corriendo en el servidor aunque se caiga la conexión. Tiempo restante = mín(inicio vigente + duración máxima, fin del reto). Envío automático al agotarse el tiempo. La fecha y hora de envío registrada por el servidor es el criterio de desempate del ranking.

## Reglas de ranking y nota (críticas para el negocio)

El ranking es por reto **y por curso** (RF-37):
1. Grupos que enviaron con puntaje > 0, de mayor a menor puntaje.
2. A igual puntaje, va primero quien envió antes según la hora del servidor.
3. Al final, los que no enviaron o sacaron 0 puntos, con nota 0.00.

Nota para la posición `p`, con `N` = número de grupos **inscritos en el curso** (no el número de envíos):

```
nota = round(5 - 1.5 * (p-1)/(N-1), 2)   # N == 1 → 5.00
```

La fórmula solo se aplica a grupos con puntaje > 0; los demás reciben 0.00. `StudentRank.wiki/Reglas-de-ranking-y-nota.md` trae un ejemplo resuelto (6 inscritos, 5 envíos) que sirve como caso de prueba.

- El ranking está oculto para los grupos hasta que el profesor lo publica. El botón de publicar solo se habilita con el reto cerrado y todos los envíos calificados (RF-38/39).
- Los grupos nunca ven nombres de participantes en los rankings (RF-41). La revisión de respuestas (respuestas correctas y comentarios del profesor en preguntas abiertas) solo está disponible después de publicar (RF-42).

## Otras restricciones

- Todas las fechas usan el reloj del servidor en `America/Bogota` (RNF-01). Nunca confíes en la hora del cliente para inicio, envío o vencimiento.
- Debe soportar 15 grupos resolviendo un reto al mismo tiempo (RNF-04).
- El único correo que envía el sistema es el de recuperación de contraseña. La exportación a Excel (RF-44/45) tiene una hoja por actividad, con columnas nombre completo | nota y una fila por participante actual en orden de ranking, incluidos los grupos con 0.00.
- Fuera de alcance: cuentas individuales por estudiante, subida de archivos, entregas tardías o segundos intentos, medidas antitrampa e integración con Moodle.
