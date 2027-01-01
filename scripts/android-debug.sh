#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if command -v brew >/dev/null; then
  prefix=$(brew --prefix)
  export JAVA_HOME="${JAVA_HOME:-$prefix/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}"
  if [ -z "${ANDROID_HOME:-}" ]; then
    if [ -d "$HOME/Library/Android/sdk/platforms/android-36" ]; then
      export ANDROID_HOME="$HOME/Library/Android/sdk"
    else
      export ANDROID_HOME="${ANDROID_SDK_ROOT:-$prefix/share/android-commandlinetools}"
    fi
  fi
fi
if [ ! -f "${ANDROID_HOME:-}/platforms/android-36/android.jar" ]; then
  echo 'Falta Android 36. Comprueba ANDROID_HOME y las licencias del SDK.' >&2
  exit 1
fi
# La APK usa el mismo servicio de debates y porras que la web publicada.
export VITE_DEBATES_LIVE="${VITE_DEBATES_LIVE:-true}"
export VITE_AWARD_PREDICTIONS_LIVE="${VITE_AWARD_PREDICTIONS_LIVE:-true}"
npm run build:mobile -- --target chrome80
./node_modules/.bin/cap sync android
cd android
./gradlew :app:assembleDebug
echo 'APK generado en android/app/build/outputs/apk/debug/app-debug.apk'
