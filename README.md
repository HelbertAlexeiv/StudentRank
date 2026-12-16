## Contexto, alcance y actores

La plataforma es una alternativa ligera a Moodle centrada en retos: el profesor publica formularios con fecha de inicio, fecha de fin y duración máxima; cada grupo de estudiantes los resuelve una sola vez y cada reto genera su propio ranking, que se convierte en una nota entre 3.50 y 5.00. Stack: Django + DRF (backend), React + Vite + Tailwind (frontend), despliegue en Oracle Cloud Infrastructure.

**Actores**

| Actor | Qué hace en el sistema |
| --- | --- |
| Profesor | Único profesor de la plataforma. Crea cursos, administra grupos, gestiona los retos, califica preguntas abiertas, publica rankings y exporta notas. |
| Grupo | Cuenta que registra un estudiante con el nombre del grupo y sus participantes. Se une a cursos, resuelve retos, revisa sus respuestas y consulta rankings publicados. |
| Visitante (demo) | Prueba una versión solo-frontend con datos simulados, sin cuenta. |

**Glosario**

- **Curso**: espacio de una clase en un semestre (ej. Ingeco J2, Ingeco E2).
- **Grupo**: equipo de estudiantes con nombre único en la plataforma; lo registra uno de sus participantes o lo crea el profesor; un curso tiene como máximo 15.
- **Participante**: estudiante que pertenece a un grupo; se registra con nombres y apellidos y no tiene usuario propio.
- **Reto / actividad**: formulario con preguntas, ventana de fechas, duración máxima y ranking propio.
- **Intento**: la única resolución que un grupo hace de un reto; empieza al abrirlo y termina al enviarlo o al agotarse el tiempo.
- **Ranking**: orden de los grupos en un reto; oculto hasta que el profesor lo publica.

## Requerimientos funcionales

Son 47 requerimientos agrupados en 10 módulos.

### 1. Registro y cuentas

- **RF-01** Un estudiante registra la cuenta del grupo con su nombre, un correo cualquiera y una contraseña.
- **RF-02** En el mismo registro ingresa el nombre del grupo y los demás participantes, cada uno con nombres y apellidos en dos campos separados; quien registra queda como participante. No hay límite de participantes por grupo.
- **RF-03** El sistema rechaza un nombre de grupo que ya exista. Se asume que no habrá participantes con el mismo nombre completo.
- **RF-04** El grupo puede agregar, editar o quitar participantes en cualquier momento después del registro.
- **RF-05** Cualquier usuario inicia y cierra sesión, y recupera su contraseña por correo.
- **RF-06** El sistema maneja dos roles, Profesor y Grupo, y restringe cada vista y endpoint según el rol.
- **RF-07** Existe una sola cuenta de profesor, creada al desplegar el sistema; no hay autorregistro de profesores.

### 2. Cursos y grupos

- **RF-08** El profesor crea, edita y archiva cursos (nombre, semestre, descripción).
- **RF-09** Cada curso tiene un código de invitación que el profesor puede regenerar o desactivar.
- **RF-10** Un grupo se une a un curso ingresando el código.
- **RF-11** Un curso admite como máximo 15 grupos; al llegar a ese número, el código deja de aceptar inscripciones.
- **RF-12** El profesor administra los grupos desde su panel: los crea, consulta, edita (nombre y participantes), elimina y los retira de un curso. Al crear un grupo, el profesor define el correo y la contraseña de su cuenta.
- **RF-13** El grupo ve sus cursos y, dentro de cada uno, sus actividades y rankings.

### 3. Panel de actividades

- **RF-14** El profesor crea, edita, duplica y elimina retos desde un panel.
- **RF-15** Cada reto tiene título, instrucciones, fecha y hora de inicio, fecha y hora de fin y una duración máxima del intento (obligatoria).
- **RF-16** Un reto se asigna a uno o varios cursos y se puede reutilizar en otro semestre copiándolo.
- **RF-17** Las preguntas de un reto quedan bloqueadas para edición en cuanto un grupo lo inicia.
- **RF-18** El profesor ve una vista previa del reto tal como lo verá un grupo.
- **RF-19** Cada reto muestra su estado: borrador, programado, abierto, cerrado, calificado, ranking publicado.

### 4. Preguntas (formato Cloze)

- **RF-20** El profesor agrega preguntas y tipos de respuestas de forma visual
- **RF-21** Tipos soportados: numérica con tolerancia, selección única y selección múltiple, (considerar agregar más tipos si se puede).
- **RF-22** Existe un tipo de pregunta abierta, calificada manualmente por el profesor.
- **RF-23** El profesor define el puntaje total del reto, entre 1 y 100, y asigna a cada pregunta una parte de ese total; el sistema avisa si la suma no coincide.
- **RF-24** Al guardar, el sistema valida la sintaxis, señala errores y muestra la pregunta renderizada.

### 5. Resolución del reto

- **RF-25** El grupo ve los retos de su curso con su estado, fechas y duración máxima.
- **RF-26** El grupo puede iniciar el reto en cualquier momento dentro de la ventana de fechas; el inicio queda registrado.
- **RF-27** Hay un único intento: no se puede reiniciar ni editar después de enviarlo.
- **RF-28** Las respuestas se guardan automáticamente; si se cae la conexión, el grupo retoma donde iba y el tiempo sigue corriendo.
- **RF-29** Se muestra el tiempo restante: lo que ocurra primero entre el fin de la duración máxima y la hora de cierre del reto.
- **RF-30** El sistema pide confirmación antes de enviar.
- **RF-31** Al agotarse el tiempo, el intento se envía automáticamente con lo que lleve respondido.
- **RF-32** El servidor guarda la fecha y hora de envío (campo datetime) de cada intento; es el criterio de desempate del ranking.

### 6. Calificación

- **RF-33** Las preguntas cerradas se califican automáticamente al enviar.
- **RF-34** El profesor ve la lista de envíos de un reto y califica cada pregunta abierta con puntaje y comentario escrito.
- **RF-35** El profesor puede corregir manualmente un puntaje automático.
- **RF-36** El panel muestra el avance de calificación (ej. 12 de 15 envíos calificados).

### 7. Ranking

- **RF-37** Cada reto tiene su propio ranking en cada curso.
- **RF-38** El ranking está oculto para los grupos hasta que el profesor lo publica con el botón de visibilidad (“ojito”); el profesor lo ve siempre.
- **RF-39** El botón de publicar solo se habilita con el reto cerrado y todos los envíos calificados.
- **RF-40** El orden y la nota siguen las reglas de la sección de reglas de negocio.
- **RF-41** Los grupos ven posición, nombre del grupo, puntaje, fecha y hora de envío y nota; nunca los nombres de los participantes.

### 8. Revisión de respuestas

- **RF-42** Con el ranking publicado, el grupo revisa su intento: sus respuestas, cuáles acertó, las respuestas correctas y los comentarios del profesor en las preguntas abiertas.
- **RF-43** Solo las preguntas abiertas llevan comentario del profesor.

### 9. Exportación

- **RF-44** El profesor descarga un Excel por curso con una hoja por actividad; cada hoja tiene dos columnas, nombre completo y nota, con una fila por participante y la nota de su grupo, en orden de ranking.
- **RF-45** La hoja incluye a los participantes actuales de todos los grupos inscritos; los de grupos con nota 0.00 también aparecen.

### 10. Demo pública

- **RF-46** Existe una versión demo que funciona solo en el frontend con datos simulados, sin registro.
- **RF-47** La demo permite cambiar entre vista de profesor y de grupo, y se reinicia al recargar la página.

## Reglas de negocio: ranking y nota

El ranking ordena por puntaje y, cuando hay empate, por fecha y hora de envío. La nota depende solo de la posición: baja de 5.00 hacia 3.50 según el número de grupos inscritos en el curso, y es 0.00 para quien no envía o saca 0 puntos.

**Orden del ranking**

1. Grupos que enviaron el reto con más de 0 puntos, de mayor a menor puntaje (máximo 100).
2. A igual puntaje, va primero el grupo que envió antes, según la fecha y hora de envío que guarda el servidor.
3. Al final, los grupos que no enviaron o que enviaron con 0 puntos, con nota 0.00.

**Nota por posición**

Con N = número de grupos inscritos en el curso y p = posición del grupo en el ranking (1 = el mejor):

```
Nota = 5 - 1.5 * (p-1)/(N-1)
```

La nota se redondea a dos decimales y solo se aplica a los grupos que enviaron con más de 0 puntos; si N = 1, ese grupo obtiene 5.00. Como N cuenta todos los grupos inscritos, el último con puntaje solo llega a 3.50 cuando todos los grupos enviaron con más de 0 puntos. Ejemplo con 6 grupos inscritos y 5 envíos:

| Posición | Grupo | Puntaje | Envío | Nota |
| --- | --- | --- | --- | --- |
| 1 | Alfa | 92 | 10:15:22 | 5.00 |
| 2 | Beta | 85 | 10:20:47 | 4.70 |
| 3 | Gamma | 85 | 10:31:09 | 4.40 |
| 4 | Delta | 70 | 10:18:03 | 4.10 |
| 5 | Épsilon | 40 | 10:44:56 | 3.80 |
| 6 | Zeta | sin entrega | sin entrega | 0.00 |

Beta y Gamma empatan en puntaje; Beta queda arriba porque envió 10 minutos antes.

## Fuera de alcance y requisitos no funcionales

**Fuera de alcance**

- Cuentas individuales por estudiante: los participantes solo existen como nombres dentro de su grupo.
- Subida de archivos.
- Entregas tardías o segundos intentos.
- Medidas antitrampa (barajar preguntas, detectar cambio de pestaña).
- Avisos por correo; el único correo que envía el sistema es el de recuperación de contraseña.
- Integración directa con Moodle o con el sistema de notas de la institución (se entrega el Excel).
- App móvil nativa; la web será responsive.
- Mantenimiento después del semestre de prueba, salvo acuerdo económico aparte.

**Requisitos no funcionales**

- **RNF-01** Todas las fechas usan la hora del servidor en zona America/Bogota.
- **RNF-02** La interfaz funciona en celular y computador.
- **RNF-03** El sitio se sirve por HTTPS y las contraseñas se guardan cifradas (hash).
- **RNF-04** El sistema soporta 15 grupos resolviendo un reto al mismo tiempo, el máximo de un curso.
- **RNF-05** Se hace copia de seguridad diaria de la base de datos durante el semestre de prueba.


# Modelo de datos – Plataforma de retos con ranking

Diagrama entidad-relación derivado de los 47 requerimientos funcionales. Imagen: `diagrama-er.png` / `diagrama-er.svg`.

```mermaid
erDiagram
    USUARIO ||--o| GRUPO : "es la cuenta de"
    GRUPO ||--|{ PARTICIPANTE : "tiene"
    GRUPO ||--o{ INSCRIPCION_CURSO : "se inscribe"
    CURSO ||--o{ INSCRIPCION_CURSO : "admite (max 15)"
    CURSO ||--o{ RETO_CURSO : "recibe"
    RETO ||--o{ RETO_CURSO : "se asigna a"
    RETO |o--o{ RETO : "es copia de"
    RETO ||--|{ PREGUNTA : "contiene"
    PREGUNTA ||--o{ CAMPO_RESPUESTA : "tiene"
    CAMPO_RESPUESTA ||--|{ OPCION_RESPUESTA : "acepta"
    RETO_CURSO ||--o{ INTENTO : "recibe"
    GRUPO ||--o{ INTENTO : "realiza"
    INTENTO ||--o{ RESPUESTA : "incluye"
    PREGUNTA ||--o{ RESPUESTA : "es respondida en"
    RESPUESTA ||--o{ RESPUESTA_ELEMENTO : "detalla"
    CAMPO_RESPUESTA ||--o{ RESPUESTA_ELEMENTO : "es respondido en"

    USUARIO {
        int id PK
        string email UK
        string password_hash
        enum rol "PROFESOR | GRUPO"
        bool activo
        datetime fecha_creacion
    }
    GRUPO {
        int id PK
        int usuario_id FK,UK
        string nombre UK
        datetime fecha_registro
    }
    PARTICIPANTE {
        int id PK
        int grupo_id FK
        string nombres
        string apellidos
        bool es_registrante
    }
    CURSO {
        int id PK
        string nombre
        string semestre
        text descripcion
        string codigo_invitacion UK
        bool codigo_activo
        bool archivado
        datetime fecha_creacion
    }
    INSCRIPCION_CURSO {
        int id PK
        int curso_id FK
        int grupo_id FK
        datetime fecha_inscripcion
    }
    RETO {
        int id PK
        int reto_origen_id FK "nullable"
        string titulo
        text instrucciones
        datetime fecha_inicio
        datetime fecha_fin
        int duracion_maxima_min
        decimal puntaje_total "1 a 100"
        bool es_borrador
        datetime fecha_creacion
    }
    RETO_CURSO {
        int id PK
        int reto_id FK
        int curso_id FK
        bool ranking_publicado
        datetime fecha_publicacion "nullable"
    }
    PREGUNTA {
        int id PK
        int reto_id FK
        int orden
        enum tipo "CERRADA | ABIERTA"
        text enunciado "texto con marcadores [[n]]"
        decimal puntaje
    }
    CAMPO_RESPUESTA {
        int id PK
        int pregunta_id FK
        int orden
        enum tipo "SHORTANSWER | NUMERICAL | MULTICHOICE | MULTIRESPONSE"
        decimal puntaje
        text retroalimentacion_general
    }
    OPCION_RESPUESTA {
        int id PK
        int campo_id FK
        int orden
        string texto "o valor si NUMERICAL"
        decimal valor_numerico "solo NUMERICAL"
        decimal tolerancia "solo NUMERICAL"
        decimal porcentaje_credito "0 a 100"
        text retroalimentacion
    }
    INTENTO {
        int id PK
        int grupo_id FK
        int reto_curso_id FK
        datetime fecha_inicio
        datetime fecha_limite
        datetime fecha_envio "nullable, desempate"
        enum estado "EN_CURSO | ENVIADO | AUTOENVIADO"
        decimal puntaje_total
    }
    RESPUESTA {
        int id PK
        int intento_id FK
        int pregunta_id FK
        text texto_abierto "solo ABIERTA"
        decimal puntaje_automatico
        decimal puntaje_final
        bool corregida_manualmente
        bool calificada
        text comentario_profesor "solo ABIERTA"
        datetime fecha_actualizacion
    }
    RESPUESTA_ELEMENTO {
        int id PK
        int respuesta_id FK
        int campo_id FK
        string valor
        decimal credito_obtenido
        bool es_correcta
    }
```

## Entidades y requerimientos que cubren

| Entidad | Para qué existe | RF |
| --- | --- | --- |
| USUARIO | Cuenta de acceso (modelo de usuario de Django). Rol PROFESOR (una sola cuenta) o GRUPO. | RF-01, 05, 06, 07 |
| GRUPO | Equipo con nombre único; una cuenta de usuario por grupo. | RF-02, 03, 12 |
| PARTICIPANTE | Estudiante sin usuario propio: nombres y apellidos en campos separados. | RF-02, 04, 44 |
| CURSO | Clase de un semestre con código de invitación regenerable o desactivable. | RF-08, 09 |
| INSCRIPCION_CURSO | Relación N:M grupo–curso. Único (curso, grupo); máximo 15 por curso. | RF-10, 11, 12 |
| RETO | Formulario con ventana de fechas, duración máxima y puntaje total. `reto_origen_id` registra de qué reto se duplicó. | RF-14, 15, 16 |
| RETO_CURSO | Asignación N:M reto–curso. Aquí vive la publicación del ranking, porque cada reto tiene un ranking por curso. | RF-16, 37, 38, 39 |
| PREGUNTA | Pregunta cerrada (enunciado con marcadores [[n]] donde van los campos) o abierta, armada en el editor visual. | RF-20, 22, 23 |
| CAMPO_RESPUESTA | Cada campo que el profesor agrega en el editor (respuesta corta, numérica, selección única o múltiple) con su puntaje. | RF-20, 21, 24 |
| OPCION_RESPUESTA | Opciones o respuestas aceptadas de un campo, con crédito parcial, tolerancia y retroalimentación. | RF-21, 23 |
| INTENTO | Única resolución de un grupo en un reto de un curso. Único (grupo, reto_curso). | RF-26 a 32 |
| RESPUESTA | Respuesta a una pregunta: puntaje automático, puntaje final (corregible), comentario del profesor en abiertas. Único (intento, pregunta). | RF-28, 33 a 36, 42, 43 |
| RESPUESTA_ELEMENTO | Lo que el grupo escribió o marcó en cada campo y si acertó. | RF-33, 42 |
