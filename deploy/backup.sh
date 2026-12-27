#!/usr/bin/env bash
# Copia diaria de la base de datos (RNF-05) y limpieza de tokens vencidos.
# Uso, desde cualquier carpeta: bash /ruta/al/repo/deploy/backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."

compose() { docker compose -f compose.prod.yaml "$@"; }

# Las copias tienen datos personales: solo las lee quien ejecuta el script.
umask 077
mkdir -p backups
archivo="backups/studentrank-$(TZ=America/Bogota date +%F_%H%M%S).dump"
trap 'rm -f "$archivo.parcial"' EXIT

compose exec -T studentrank-db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$archivo.parcial"
mv "$archivo.parcial" "$archivo"
echo "Copia creada: $archivo"

find backups -name 'studentrank-*.dump' -mtime +30 -delete
compose exec -T studentrank-api python manage.py flushexpiredtokens

# Copia fuera del servidor, si hay una URL de subida configurada.
url="${BACKUP_UPLOAD_URL:-$(sed -n 's/^BACKUP_UPLOAD_URL=//p' .env | tr -d "\"'\r")}"
if [ -n "$url" ]; then
  curl --fail --silent --show-error -T "$archivo" "${url%/}/$(basename "$archivo")"
  echo "Copia subida."
fi
