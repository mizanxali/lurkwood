#!/usr/bin/env bash
# Builds a release for both plugged-in phones and installs it, one at a time.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh
./scripts/build-android.sh >/dev/null
adb install -r android/app/build/outputs/apk/release/app-release.apk | tail -1
IOS=$(./scripts/build-ios.sh | tail -1)
xcrun devicectl device install app --device "$UDID" "$IOS" | grep bundleID
