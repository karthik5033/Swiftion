#!/usr/bin/env sh
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

PYTHON="python3"
if [ -x "$ROOT/backend/.venv/bin/python" ]; then
  PYTHON="$ROOT/backend/.venv/bin/python"
elif [ -x "$ROOT/.venv/bin/python" ]; then
  PYTHON="$ROOT/.venv/bin/python"
elif ! command -v python3 >/dev/null 2>&1; then
  PYTHON="python"
fi

BACKEND_PID=""
cleanup() {
  if [ -n "$BACKEND_PID" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "Stopping RushLess backend..."
    kill "$BACKEND_PID" 2>/dev/null || true
    wait "$BACKEND_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "Starting RushLess backend on http://localhost:8000 ..."
(
  cd "$ROOT/backend"
  exec "$PYTHON" -m uvicorn app:app --reload --port 8000
) &
BACKEND_PID=$!

echo "Starting RushLess web dev server on http://localhost:5173 ..."
cd "$ROOT/web"
npm run dev
