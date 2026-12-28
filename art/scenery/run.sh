#!/bin/sh
# Runs one of the scripts here in its own headless Blender: run.sh items.py [args]
cd "$(dirname "$0")" || exit 1
s=$1; shift
exec "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python "$s" -- "$@"
