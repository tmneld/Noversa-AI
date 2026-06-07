#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
pip install -q -r requirements.txt
exec gunicorn main:app -w 2 -k uvicorn.workers.UvicornWorker --bind "0.0.0.0:${PORT:-8001}"
