#!/bin/bash
# Renders the game's sounds. The Python environment lives outside the repo:
#   uv venv ~/.cache/lurkwood-sound/venv
#   uv pip install --python ~/.cache/lurkwood-sound/venv/bin/python numpy scipy matplotlib
set -euo pipefail
PY="${LURKWOOD_SOUND_PYTHON:-$HOME/.cache/lurkwood-sound/venv/bin/python}"
cd "$(dirname "$0")"
if [ "${1:-}" = check ]; then shift; exec "$PY" -B check.py "$@"; fi
exec "$PY" -B render.py "$@"
