#!/usr/bin/env bash
# Puts assets/ui/icon.png into both native apps.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=assets/ui/icon.png
SET=ios/Lurkwood/Images.xcassets/AppIcon.appiconset
sips -s format png -z 1024 1024 "$SRC" --out "$SET/icon.png" >/dev/null
cat > "$SET/Contents.json" <<'J'
{
  "images": [{ "filename": "icon.png", "idiom": "universal", "platform": "ios", "size": "1024x1024" }],
  "info": { "author": "xcode", "version": 1 }
}
J
RES=android/app/src/main/res
for d in mdpi:48:108 hdpi:72:162 xhdpi:96:216 xxhdpi:144:324 xxxhdpi:192:432; do
  IFS=: read -r name legacy full <<<"$d"
  sips -s format png -z "$legacy" "$legacy" "$SRC" --out "$RES/mipmap-$name/ic_launcher.png" >/dev/null
  cp "$RES/mipmap-$name/ic_launcher.png" "$RES/mipmap-$name/ic_launcher_round.png"
  sips -s format png -z "$full" "$full" "$SRC" --out "$RES/mipmap-$name/ic_launcher_art.png" >/dev/null
done
# Android masks the outer third away, so the art fills the whole layer.
mkdir -p "$RES/mipmap-anydpi-v26"
cat > "$RES/mipmap-anydpi-v26/ic_launcher.xml" <<'J'
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_art" />
    <foreground android:drawable="@android:color/transparent" />
</adaptive-icon>
J
cp "$RES/mipmap-anydpi-v26/ic_launcher.xml" "$RES/mipmap-anydpi-v26/ic_launcher_round.xml"
