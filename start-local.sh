#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
_CALLER_USE_EXTERNAL_DB="${SMARTCARE_USE_EXTERNAL_DB:-}"
if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi
if [[ -n "$_CALLER_USE_EXTERNAL_DB" ]]; then
  export SMARTCARE_USE_EXTERNAL_DB="$_CALLER_USE_EXTERNAL_DB"
fi
if [[ -z "${JWT_SECRET:-}" ]]; then
  echo "[SmartCare] ERROR: Set JWT_SECRET in .env (generate with: openssl rand -base64 48)" >&2
  exit 1
fi
# Local dev mode runs Spring Boot services against embedded H2 schemas unless external DB is explicitly requested.
if [[ "${SPRING_PROFILES_ACTIVE:-dev}" == "dev" && "${SMARTCARE_USE_EXTERNAL_DB:-0}" != "1" ]]; then
  unset DB_URL DB_USERNAME DB_PASSWORD
fi
LOG_DIR="${SMARTCARE_LOG_DIR:-/tmp/smartcare-logs}"
mkdir -p "$LOG_DIR"

if [[ -x "/tmp/jdk-17/bin/java" ]]; then
  JAVA_BIN="/tmp/jdk-17/bin/java"
else
  JAVA_BIN="$(command -v java)"
fi

PIDS=()
cleanup() {
  for pid in "${PIDS[@]:-}"; do
    kill "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT INT TERM

start_jar() {
  local name="$1"
  local port="$2"
  local db_name="${3:-}"
  local schema="${4:-}"
  local jar_path=""
  for candidate in "$ROOT_DIR"/backend/"$name"/target/"$name"-*.jar; do
    if [[ "$candidate" != *.original && -f "$candidate" ]]; then
      jar_path="$candidate"
      break
    fi
  done
  if [[ -z "$jar_path" ]]; then
    echo "[SmartCare] ERROR: Missing JAR for $name" >&2
    exit 1
  fi
  echo "[SmartCare] Starting $name on :$port..."
  if [[ -n "$db_name" && "${SPRING_PROFILES_ACTIVE:-dev}" == "dev" && "${SMARTCARE_USE_EXTERNAL_DB:-0}" != "1" ]]; then
    DB_URL="jdbc:h2:mem:${db_name};MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS ${schema}\\;CREATE DOMAIN IF NOT EXISTS ${schema}.TIMESTAMPTZ AS TIMESTAMP WITH TIME ZONE\\;CREATE DOMAIN IF NOT EXISTS PUBLIC.TIMESTAMPTZ AS TIMESTAMP WITH TIME ZONE" \
    DB_USERNAME="sa" \
    DB_PASSWORD="" \
    SERVER_PORT="$port" "$JAVA_BIN" -Xmx256m -jar "$jar_path" >"$LOG_DIR/$name.log" 2>&1 &
  else
    SERVER_PORT="$port" "$JAVA_BIN" -Xmx256m -jar "$jar_path" >"$LOG_DIR/$name.log" 2>&1 &
  fi
  PIDS+=($!)
}

start_jar "user-service" 8081 "smartcare_user_db" "user_service"
start_jar "patient-service" 8082 "smartcare_patient_db" "patient_service"
start_jar "hospital-service" 8083 "smartcare_hospital_db" "hospital_service"
start_jar "caretaker-service" 8084 "smartcare_caretaker_db" "caretaker_service"
start_jar "health-service" 8085 "smartcare_health_db" "health_service"
SPRING_SERVLET_MULTIPART_ENABLED=false start_jar "api-gateway" 8080

echo "[SmartCare] Starting ai-service on :8000..."
(
  cd "$ROOT_DIR/ai-service"
  AI_PYTHON="$ROOT_DIR/ai-service/.venv/bin/python"
  if [[ ! -x "$AI_PYTHON" ]]; then
    AI_PYTHON="python3"
  fi
  PYTHONPATH=. "$AI_PYTHON" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --http h11 >"$LOG_DIR/ai-service.log" 2>&1
) &
PIDS+=($!)

echo "[SmartCare] Starting frontend Vite server on :5173..."
(
  cd "$ROOT_DIR/frontend"
  npm run dev -- --host 0.0.0.0 --port 5173 >"$LOG_DIR/frontend.log" 2>&1
) &
PIDS+=($!)

echo "[SmartCare] Services launched. Logs at $LOG_DIR"
wait
