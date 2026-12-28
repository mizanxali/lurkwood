#!/bin/bash
# One creature, start to finish: run.sh <id> <form> [look|all]. Raw renders go outside the repo.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
raw="${LURKWOOD_RAW:-$HOME/.cache/lurkwood/raw}"
py="${LURKWOOD_PYTHON:-$HOME/.cache/lurkwood/venv/bin/python}"
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
mode="${3:-all}"
set -o pipefail
mkdir -p "$raw"
rm -f "$raw/$1-$2-"*.png
"$blender" -b --factory-startup --python-exit-code 1 --python "$here/build.py" -- "$1" "$2" "$raw" "$mode" \
  | grep -E '^(built|rendered|TOO BIG|lunge)|Error|line [0-9]+' || true
if [ "$mode" = all ]; then "$py" "$here/sheet.py" sheet "$raw" "$1" "$2"
  "$py" "$here/sheet.py" contact "$1" "$2" "$raw/../$1-$2-sheet.png"
else "$py" "$here/sheet.py" look "$raw" "$1" "$2" "$raw/../$1-$2.png"
  "$py" "$here/sheet.py" zoom "$raw" "$1" "$2" 0 "$raw/../$1-$2-big.png"; fi
