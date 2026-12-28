#!/usr/bin/env bash
# Builds the iPhone app. Release by default, so it runs without Metro.
set -euo pipefail
cd "$(dirname "$0")/.."
CONFIG="${1:-Release}"
xcodebuild -workspace "$PWD/ios/Lurkwood.xcworkspace" -scheme Lurkwood -configuration "$CONFIG" \
  -destination 'generic/platform=iOS' -derivedDataPath "$PWD/ios/build/dd" \
  -allowProvisioningUpdates build > /tmp/lw-ios.log 2>&1 \
  || { grep -E "error:|BUILD FAILED" /tmp/lw-ios.log | sort -u | head -30; exit 1; }
echo "$PWD/ios/build/dd/Build/Products/$CONFIG-iphoneos/Lurkwood.app"
