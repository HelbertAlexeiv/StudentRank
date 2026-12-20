# StudentRank

Alternativa ligera a Moodle centrada en retos: el profesor publica formularios con fecha de inicio, fecha de fin y duración máxima; cada grupo de estudiantes los resuelve una sola vez y cada reto genera su propio ranking, que se convierte en una nota.

**Stack:** Django + Django REST Framework, PostgreSQL y React + Vite + Tailwind. Despliegue previsto en Oracle Cloud Infrastructure.

**Estado:** en desarrollo. El backend tiene los modelos pero aún no la API, y el frontend tiene la interfaz base.

## Cómo levantarlo

Requiere Docker.

1. Copia `.env.example` como `.env` y cambia `DB_PASSWORD` y `SECRET_KEY`. Para generar la clave:

   ```
   docker compose run --rm --no-deps backend python -c "from django.core.management.utils import get_random_secret_key as g; print(g())"
   ```

2. Levanta los servicios, aplica las migraciones y crea la cuenta del profesor:

   ```
   docker compose up -d --build
   docker compose exec backend python manage.py migrate
   docker compose exec backend python manage.py createsuperuser
   ```

El frontend queda en <http://localhost:5173> y el backend en <http://localhost:8000>.

## Documentación

La especificación vive en la [wiki](https://github.com/HelbertAlexeiv/StudentRank/wiki):

- [Contexto y actores](https://github.com/HelbertAlexeiv/StudentRank/wiki/Contexto-y-actores)
- [Requerimientos funcionales](https://github.com/HelbertAlexeiv/StudentRank/wiki/Requerimientos-funcionales)
- [Requisitos no funcionales](https://github.com/HelbertAlexeiv/StudentRank/wiki/Requisitos-no-funcionales)
- [Reglas de ranking y nota](https://github.com/HelbertAlexeiv/StudentRank/wiki/Reglas-de-ranking-y-nota)
- [Modelo de datos](https://github.com/HelbertAlexeiv/StudentRank/wiki/Modelo-de-datos)
