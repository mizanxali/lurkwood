#!/bin/sh
# Rebuilds every scenery, item and UI file (several minutes), then checks them.
set -e
cd "$(dirname "$0")"
log=$(mktemp)
for s in items ui forest battle den; do
  ./run.sh "$s.py" >"$log" 2>&1 || { tail -20 "$log"; echo "$s.py failed"; exit 1; }
  grep "\.webp" "$log"
done
"${BLENDER_PYTHON:-/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13}" verify.py
