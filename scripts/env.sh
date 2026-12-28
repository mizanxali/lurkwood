# Source this before driving the phones.
# TV Remote.app runs its own adb server on 5038 and claims every phone on USB,
# so when it is running the Samsung answers there and not on the default port.
export ANDROID_SERIAL="${ANDROID_SERIAL:-RZGL70DQVMM}"
if ANDROID_ADB_SERVER_PORT=5038 adb devices 2>/dev/null | grep -q "$ANDROID_SERIAL"; then
  export ANDROID_ADB_SERVER_PORT=5038
fi
export UDID="${UDID:-00008140-0004453A212B001C}"
export APP=com.lurkwood.app
