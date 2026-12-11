#!/usr/bin/env bash
# Ejecuta cada grupo sobre su propio fixture y respeta el limitador de autenticación.
set -euo pipefail
cd -- "$(dirname -- "$0")/../../.."

free_port() {
  node -e 'const s=require("node:net").createServer(); s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()});'
}

with_fixture() (
  export KAN33_FIXTURE_PORT
  KAN33_FIXTURE_PORT=$(free_port)
  bash frontend/tests/integration/run-auth-rest-local.sh &
  local fixture_pid=$!
  cleanup() {
    kill -TERM "$fixture_pid" 2>/dev/null || true
    wait "$fixture_pid" || true
  }
  trap cleanup EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  for ((attempt=0; attempt<60; attempt++)); do
    kill -0 "$fixture_pid"
    if node -e 'fetch("http://127.0.0.1:"+process.env.KAN33_FIXTURE_PORT+"/__kan33_fixture",{redirect:"error"}).then(r=>r.json()).then(x=>{process.exitCode=Number(x.fixture!=="kan33-local"||x.database!=="kan33_isolated")}).catch(()=>{process.exitCode=1})'; then
      "$@"
      exit
    fi
    sleep 0.5
  done
  printf 'El fixture aislado no confirmó disponibilidad.\n' >&2
  exit 1
)

case "${1:-}" in
  --browser)
    : "${KAN33_PLAYWRIGHT_MODULE:?Indique la ruta absoluta del módulo Playwright existente}"
    with_fixture node --test frontend/tests/integration/card-editor-browser.test.mjs
    ;;
  --connected)
    case_angular() {
      cd frontend
      node --import ./tests/audit/load-typescript.mjs --test --test-name-pattern='ST04 conectado' \
        ./tests/audit/rest-profile.test.ts
    }
    export KAN33_ST04_CONNECTED=1
    with_fixture case_angular
    KAN33_FIXTURE_PORT=$(free_port) bash frontend/tests/integration/run-movement-rest-local.sh
    KAN33_FIXTURE_PORT=$(free_port) bash frontend/tests/integration/run-selectors-rest-local.sh
    ;;
  *)
    printf 'Uso: %s [--browser|--connected]\n' "$0" >&2
    exit 2
    ;;
esac
