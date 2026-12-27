# StudentRank

Alternativa ligera a Moodle centrada en retos: el profesor publica formularios con fecha de inicio, fecha de fin y duración máxima; cada grupo de estudiantes los resuelve una sola vez y cada reto genera su propio ranking, que se convierte en una nota.

**Stack:** Django + Django REST Framework, PostgreSQL y React + Vite + Tailwind. El backend se despliega en Oracle Cloud Infrastructure y el frontend en Vercel.

**Estado:** en desarrollo. Incluye API autenticada por JWT, gestión de cursos y grupos, actividades, intentos con guardado automático, calificación, publicación independiente de notas y revisión, y exportación. Las reglas funcionales completas están en la wiki.

## Desarrollo local en Windows (sin Docker)

Requiere Python, Node.js y una instancia local de PostgreSQL. Crea la base de datos configurada en `.env` y copia `.env.example` como `.env`; completa `DB_*` y genera `SECRET_KEY`.

Desde la raíz del proyecto, instala las dependencias y aplica las migraciones:

```powershell
py -m venv backend\venv
.\backend\venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
npm install --prefix .\frontend
.\backend\venv\Scripts\python.exe .\backend\manage.py migrate
```

Si todavía no existe una cuenta docente, créala una sola vez:

```powershell
.\backend\venv\Scripts\python.exe .\backend\manage.py createsuperuser
```

Inicia el backend en una terminal y el frontend en otra:

```powershell
.\backend\venv\Scripts\python.exe .\backend\manage.py runserver
```

```powershell
npm run dev --prefix .\frontend
```

El frontend queda en <http://localhost:5173> y el backend en <http://localhost:8000>.

## Documentación

La especificación vive en la [wiki](https://github.com/HelbertAlexeiv/StudentRank/wiki):

- [Contexto y actores](https://github.com/HelbertAlexeiv/StudentRank/wiki/Contexto-y-actores)
- [Requerimientos funcionales](https://github.com/HelbertAlexeiv/StudentRank/wiki/Requerimientos-funcionales)
- [Requisitos no funcionales](https://github.com/HelbertAlexeiv/StudentRank/wiki/Requisitos-no-funcionales)
- [Reglas de ranking y nota](https://github.com/HelbertAlexeiv/StudentRank/wiki/Reglas-de-ranking-y-nota)
- [Modelo de datos](https://github.com/HelbertAlexeiv/StudentRank/wiki/Modelo-de-datos)
- [Despliegue](https://github.com/HelbertAlexeiv/StudentRank/wiki/Despliegue)
