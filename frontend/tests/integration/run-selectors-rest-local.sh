#!/usr/bin/env bash
# Runs the connected ST06 Angular service test against the disposable KAN-33 fixture.
set -euo pipefail
cd -- "$(dirname -- "$0")/../../.."
export KAN33_FIXTURE_PORT="${KAN33_FIXTURE_PORT:-3000}"
if node -e 'const n=require("node:net"); const c=n.connect(Number(process.env.KAN33_FIXTURE_PORT), "127.0.0.1",()=>{c.end();process.exit(0)});c.on("error",()=>process.exit(1));'; then
  printf 'El puerto local %s ya está ocupado.\n' "$KAN33_FIXTURE_PORT" >&2
  exit 1
fi
bash frontend/tests/integration/run-auth-rest-local.sh &
fixture_pid=$!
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
    cd frontend
    KAN33_ST06_CONNECTED=1 TZ=Pacific/Auckland node --import ./tests/audit/load-typescript.mjs \
      --test ./tests/audit/rest-selectors-connected.test.ts
    exit
  fi
  sleep 0.5
done
printf 'El fixture aislado no confirmó disponibilidad.\n' >&2
exit 1
