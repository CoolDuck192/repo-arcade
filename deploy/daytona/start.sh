#!/usr/bin/env bash
set -euo pipefail
cd /home/daytona/arcade
source ./environment.sh
export HF_HUB_OFFLINE=1
exec .venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8000 --no-access-log
