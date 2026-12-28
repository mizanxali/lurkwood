#!/usr/bin/env bash
# Builds the Android app. Release by default, signed with the debug key.
set -euo pipefail
cd "$(dirname "$0")/../android"
TASK="assemble${1:-Release}"
./gradlew "$TASK" --console=plain > /tmp/lw-android.log 2>&1 \
  || { grep -E "error:|FAILURE|What went wrong|e: " -A4 /tmp/lw-android.log | head -40; exit 1; }
find "$PWD/app/build/outputs/apk" -name '*.apk' -newer gradlew | tail -1
