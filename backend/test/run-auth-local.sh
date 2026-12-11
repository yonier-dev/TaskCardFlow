#!/usr/bin/env bash
# Isolated fixture. Requires PostgreSQL, Node.js and OpenSSL on PATH.
set -euo pipefail
if [[ $# -gt 1 || ( $# -eq 1 && $1 != --postman && $1 != --sql && $1 != --coverage && $1 != --restore && $1 != --upgrade && $1 != --benchmark ) ]]; then
  printf 'Uso: %s [--postman|--sql|--coverage|--restore|--upgrade|--benchmark]\n' "$0" >&2
  exit 2
fi
cd -- "$(dirname -- "$0")/../.."
fixture=$(mktemp -d /tmp/taskcardflow-kan38.XXXXXXXX)
api_pid=
cleanup() {
  if [[ -n "$api_pid" ]]; then
    kill -TERM "$api_pid" 2>/dev/null || true
    wait "$api_pid" || true
  fi
  if [[ -f "$fixture/pg/postmaster.pid" ]]; then
    pg_ctl -D "$fixture/pg" -m fast -w stop >/dev/null || return 1
  fi
  if [[ "$fixture" == /tmp/taskcardflow-kan38.???????? && -d "$fixture" ]]; then
    rm -rf -- "$fixture"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

export NODE_ENV=test KAN38_ISOLATED_TEST=1
unset PGHOST PGPORT PGHOSTADDR PGUSER PGDATABASE PGSERVICE PGSERVICEFILE PGPASSWORD PGOPTIONS PGSSLMODE PGSSLROOTCERT PGSSLCERT PGSSLKEY PGSSLNEGOTIATION
export JWT_SECRET=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')
export CORS_ORIGIN=http://localhost:4200
port=$(node -e 'const server=require("node:net").createServer(); server.listen(0,"127.0.0.1",()=>{console.log(server.address().port);server.close()})')
node -e 'process.stdout.write(require("node:crypto").randomBytes(24).toString("hex"))' > "$fixture/pw"
initdb -D "$fixture/pg" --username=taskcardflow_fixture_owner --auth-local=trust --auth-host=scram-sha-256 --pwfile="$fixture/pw" --encoding=UTF8 --locale=C --no-instructions >/dev/null
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=localhost' \
  -addext 'subjectAltName=IP:127.0.0.1' -keyout "$fixture/pg/server.key" \
  -out "$fixture/pg/server.crt" 2>/dev/null
chmod 600 "$fixture/pg/server.key"
pg_ctl -D "$fixture/pg" -l "$fixture/postgres.log" \
  -o "-h 127.0.0.1 -p $port -k '$fixture' -c ssl=on" -w start >/dev/null
# Keep the fixture owner distinct from the role whose history grants are tested.
createdb -h "$fixture" -p "$port" -U taskcardflow_fixture_owner kan38_isolated
db=(psql -X -h "$fixture" -p "$port" -U taskcardflow_fixture_owner -d kan38_isolated -v ON_ERROR_STOP=1)
"${db[@]}" -c 'CREATE ROLE taskcardflow_app NOLOGIN' >/dev/null
if [[ ${1:-} == --sql ]]; then
  "${db[@]}" -c '
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;
  ' >/dev/null
fi
if [[ ${1:-} == --upgrade ]]; then
  git show ac3053c:database/schema.sql > "$fixture/legacy-schema.sql"
  git show ac3053c:database/seed.sql > "$fixture/legacy-seed.sql"
  "${db[@]}" -f "$fixture/legacy-schema.sql" -f "$fixture/legacy-seed.sql" -f database/migrations/test-upgrade.psql
  exit
fi
"${db[@]}" -f database/schema.sql >/dev/null

if [[ ${1:-} == --sql ]]; then
  "${db[@]}" -f database/seed.sql -f database/tests.sql -f database/tests-release.sql -f database/verify.sql
  exit
fi

if [[ ${1:-} == --benchmark ]]; then
  "${db[@]}" -f database/seed.sql -f database/benchmark-release.sql
  exit
fi

if [[ ${1:-} == --restore ]]; then
  "${db[@]}" -f database/seed.sql >/dev/null
  pg=(--host="$fixture" --port="$port" --username=taskcardflow_fixture_owner)
  pg_dump "${pg[@]}" --dbname=kan38_isolated --format=custom --file="$fixture/backup.dump"
  createdb "${pg[@]}" kan38_restored
  pg_restore "${pg[@]}" --dbname=kan38_restored --exit-on-error "$fixture/backup.dump"
  # Comparar datos ordenados y volver a comprobar los controles del esquema restaurado.
  for database in kan38_isolated kan38_restored; do
    pg_dump "${pg[@]}" --dbname="$database" --data-only --inserts |
      sed -E '/^\\(un)?restrict /d' | LC_ALL=C sort > "$fixture/$database.sql"
  done
  [[ "$(sha256sum < "$fixture/kan38_isolated.sql")" == "$(sha256sum < "$fixture/kan38_restored.sql")" ]]
  psql -X "${pg[@]}" -d kan38_restored -v ON_ERROR_STOP=1 -f database/tests.sql -f database/verify.sql
  printf '%s\n' 'Respaldo y restauración aislados verificados.'
  exit
fi

export DATABASE_URL="postgresql://taskcardflow_fixture_owner:$(cat "$fixture/pw")@127.0.0.1:$port/kan38_isolated"
export DATABASE_CA_PATH="$fixture/pg/server.crt"
cd backend
if [[ ${1:-} == --postman ]]; then
  node test/serve-postman-local.mjs &
  api_pid=$!
  wait "$api_pid"
elif [[ ${1:-} == --coverage ]]; then
  npm run test:e2e -- --coverage --coverage.include="src/**/*.ts" \
    --coverage.exclude="**/*.spec.ts" --coverage.reportsDirectory=coverage/http
else
  npm run test:e2e
fi
