#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 &
backend=$!
trap 'kill "$backend" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
cd frontend
npm run dev
