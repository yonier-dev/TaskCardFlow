#!/usr/bin/env bash
# Fixture Angular–NestJS para pruebas locales de KAN-33.
set -euo pipefail
cd -- "$(dirname -- "$0")/../../.."
test -f backend/dist/app.module.js || {
  printf 'Compile primero el backend con npm run build.\n' >&2
  exit 1
}

fixture=$(mktemp -d /tmp/taskcardflow-kan33.XXXXXXXX)
api_pid=
cleanup() {
  if [[ -n "$api_pid" ]]; then
    kill -TERM "$api_pid" 2>/dev/null || true
    wait "$api_pid" || true
  fi
  if [[ -f "$fixture/pg/postmaster.pid" ]]; then
    pg_ctl -D "$fixture/pg" -m fast -w stop >/dev/null || return 1
  fi
  if [[ "$fixture" == /tmp/taskcardflow-kan33.???????? && -d "$fixture" ]]; then
    rm -rf -- "$fixture"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

unset PGHOST PGPORT PGHOSTADDR PGUSER PGDATABASE PGSERVICE PGSERVICEFILE PGPASSWORD
unset PGOPTIONS PGSSLMODE PGSSLROOTCERT PGSSLCERT PGSSLKEY PGSSLNEGOTIATION
port=$(node -e 'const s=require("node:net").createServer(); s.listen(0,"127.0.0.1",()=>{console.log(s.address().port); s.close()})')
owner_password=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(24).toString("hex"))')
printf '%s\n' "$owner_password" > "$fixture/pw"
initdb -D "$fixture/pg" --username=taskcardflow_fixture_owner --auth-local=trust --auth-host=scram-sha-256 \
  --pwfile="$fixture/pw" --encoding=UTF8 --locale=C --no-instructions >/dev/null
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=localhost' \
  -addext 'subjectAltName=IP:127.0.0.1' -keyout "$fixture/pg/server.key" \
  -out "$fixture/pg/server.crt" 2>/dev/null
chmod 600 "$fixture/pg/server.key"
pg_ctl -D "$fixture/pg" -l "$fixture/postgres.log" \
  -o "-h 127.0.0.1 -p $port -k '$fixture' -c ssl=on" -w start >/dev/null

# Comprobar que el socket recién creado pertenece al directorio exclusivo antes de escribir.
db=(psql -X -h "$fixture" -p "$port" -U taskcardflow_fixture_owner -v ON_ERROR_STOP=1)
[[ "$("${db[@]}" -d postgres -Atc 'show data_directory')" == "$fixture/pg" ]]
createdb -h "$fixture" -p "$port" -U taskcardflow_fixture_owner kan33_isolated
password=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(24).toString("hex"))')
KAN33_APP_PASSWORD="$password" "${db[@]}" -d kan33_isolated >/dev/null <<'SQL'
\getenv app_password KAN33_APP_PASSWORD
CREATE ROLE taskcardflow_app LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'app_password';
SQL
"${db[@]}" -d kan33_isolated -f database/schema.sql >/dev/null
"${db[@]}" -d kan33_isolated >/dev/null <<'SQL'
-- Permisos de esta instalación desechable. El DDL cubre sesiones e historial.
GRANT USAGE ON SCHEMA public TO taskcardflow_app;
GRANT SELECT, INSERT, UPDATE ON usuarios, tableros, listas, tarjetas TO taskcardflow_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON miembros_tablero, etiquetas, checklists, items_checklist TO taskcardflow_app;
GRANT SELECT, INSERT, DELETE ON asignaciones, tarjetas_etiquetas TO taskcardflow_app;
GRANT SELECT, INSERT ON comentarios TO taskcardflow_app;
SQL

jwt=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')
cd backend
# Aislar la configuración del proceso de cualquier .env o base heredada.
env -i PATH="$PATH" KAN33_FIXTURE_PORT="${KAN33_FIXTURE_PORT:-3000}" NODE_ENV=test CORS_ORIGIN=http://localhost:4200 \
  DATABASE_URL="postgresql://taskcardflow_app:$password@127.0.0.1:$port/kan33_isolated" \
  DATABASE_CA_PATH="$fixture/pg/server.crt" JWT_SECRET="$jwt" \
  node --input-type=module - <<'NODE' &
import { NestFactory } from '@nestjs/core';
import { AppModule } from './dist/app.module.js';
import { configureHttp } from './dist/http.js';
import { DatabaseService } from './dist/database/database.service.js';

const app = await NestFactory.create(AppModule, { bodyParser: false, logger: false });
configureHttp(app);
app.getHttpAdapter().get('/__kan33_fixture', (_request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.json({ fixture: 'kan33-local', database: 'kan33_isolated' });
});
app.enableShutdownHooks();
const port = Number(process.env.KAN33_FIXTURE_PORT);
await app.init();
const { rows: [connection] } = await app.get(DatabaseService).getPool().query(
  'SELECT current_user AS role, ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()',
);
if (connection?.role !== 'taskcardflow_app' || connection.ssl !== true) {
  await app.close();
  throw new Error('El fixture requiere PostgreSQL con TLS y el rol restringido de la aplicación.');
}
await app.listen(port, '127.0.0.1');
console.log('Fixture KAN-33 aislado en puerto ' + port + ' (kan33_isolated).');
NODE
api_pid=$!
wait "$api_pid"
