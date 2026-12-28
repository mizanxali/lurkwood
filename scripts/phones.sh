# Source this to drive both phones: `source scripts/phones.sh`.
# Everything waits on the game's own log lines, never on a fixed sleep.
source "$(git -C ~/lurkwood rev-parse --show-toplevel)/scripts/env.sh"
P=~/.claude/skills/phone-drive/scripts
ILOG=/tmp/lw-iphone.log
ALOG=/tmp/lw-samsung.log

logs_on() {
  pkill -f "idevicesyslog -u" 2>/dev/null; pkill -f "logcat.*ReactNativeJS" 2>/dev/null
  : > $ILOG; : > $ALOG
  (nohup sh -c "idevicesyslog -u $UDID --no-colors 2>/dev/null | grep --line-buffered -F '[lurk]'" >> $ILOG 2>/dev/null &)
  (nohup sh -c "adb logcat -T 1 -v time ReactNativeJS:V AndroidRuntime:E '*:S'" >> $ALOG 2>/dev/null &)
}

# seen LOG PATTERN SECONDS [FROM_LINE]: prints the first match, or fails.
seen() {
  local end=$((SECONDS + $3)) from=${4:-1} hit
  while ((SECONDS < end)); do
    hit=$(tail -n +$from "$1" | grep -m1 -E "$2") && { echo "$hit" | sed 's/.*\[lurk\] //' | cut -c1-180; return 0; }
    sleep 0.3
  done
  echo "TIMEOUT: '$2' in $1" >&2; return 1
}
mark() { echo $(($(wc -l < "$1") + 1)); }

# Samsung: tap a button by its label. Needs the rig panel, since the forest never idles.
atap() {
  local at
  for _ in 1 2 3 4 5; do
    at=$($P/and-ui.sh | grep -E "^$1 \\||\\| $1 @" | grep -oE '@[0-9]+,[0-9]+' | head -1 | tr -d @)
    [ -n "$at" ] && { adb shell input tap ${at/,/ }; echo "samsung: $1"; return 0; }
  done
  echo "samsung has no '$1'" >&2; return 1
}
itap() { $P/ios.sh tapl "$1"; }

# Samsung rig: tap Act until the fight ends, then print how it ended.
afight() {
  local m at; m=$(mark $ALOG)
  at=$($P/and-ui.sh | grep -m1 "^Act |" | grep -oE '@[0-9]+,[0-9]+' | tr -d @)
  [ -n "$at" ] || { echo "no fight on the samsung" >&2; return 1; }
  for _ in $(seq 40); do
    adb shell input tap "${at%,*}" "${at#*,}"
    seen $ALOG "hunt ended" 1 "$m" 2>/dev/null && return 0
  done
}

# iPhone, real screens: look at each creature of TRAINER in sight and press the
# first BUTTON that is there ("Steal" or "Take it back"). Fails at once if none.
iraid() {
  local xy label m; m=$(mark $ILOG)
  $P/ios.sh tree | grep "Button '$1's level" | grep -oE '@[-0-9]+,[0-9]+' | tr -d @ | awk -F, '$1>40&&$1<353' > /tmp/lw-spots
  while read -r xy; do
    $P/ios.sh tap "${xy%,*}" "${xy#*,}" >/dev/null </dev/null; sleep 0.7
    label=$($P/ios.sh tree </dev/null | grep -E "Button '$2" | grep -v disabled | grep -oE '@[0-9]+,[0-9]+' | head -1 | tr -d @)
    if [ -n "$label" ]; then
      $P/ios.sh tap "${label%,*}" "${label#*,}" >/dev/null </dev/null
      seen $ILOG "hunt [0-9a-f]{16} |toast" 22 "$m"; return
    fi
    $P/ios.sh tap 357 214 >/dev/null </dev/null; sleep 0.5
  done < /tmp/lw-spots
  echo "no '$2' on any creature of $1" >&2; return 1
}
# iPhone: hit until the foe is weak, then throw snares.
ifight() {
  local m hp max; m=$(mark $ILOG)
  for _ in $(seq 14); do
    local i; i=$($P/ios.sh tree | grep -oE "StaticText '[0-9]+/[0-9]+' @[0-9]+" | awk -F@ '$2>250' | head -1 | grep -oE "[0-9]+/[0-9]+")
    hp=${i%/*}; max=${i#*/}
    [ -n "$hp" ] || { echo "no fight on the iphone" >&2; return 1; }
    if ((hp * 2 < max)); then $P/ios.sh tap 196 790 >/dev/null; else $P/ios.sh tap 291 656 >/dev/null; fi
    seen $ILOG "hunt ended" 2 "$m" 2>/dev/null && return 0
  done
  return 1
}
