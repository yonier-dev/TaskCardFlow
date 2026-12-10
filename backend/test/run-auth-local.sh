#!/usr/bin/env bash
# Isolated fixture. Requires PostgreSQL, Node.js and OpenSSL on PATH.
set -euo pipefail
if [[ $# -gt 1 || ( $# -eq 1 && $1 != --postman ) ]]; then
  printf 'Uso: %s [--postman]\n' "$0" >&2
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
psql -X -h "$fixture" -p "$port" -U taskcardflow_fixture_owner -d kan38_isolated \
  -v ON_ERROR_STOP=1 \
  -c 'CREATE ROLE taskcardflow_app NOLOGIN' -f database/schema.sql >/dev/null

export DATABASE_URL="postgresql://taskcardflow_fixture_owner:$(cat "$fixture/pw")@127.0.0.1:$port/kan38_isolated"
export DATABASE_CA_PATH="$fixture/pg/server.crt"
cd backend
if [[ ${1:-} == --postman ]]; then
  node test/serve-postman-local.mjs &
  api_pid=$!
  wait "$api_pid"
else
  npm run test:e2e
fi
