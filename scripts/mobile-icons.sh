#!/bin/bash
# Desde la raíz en macOS, ejecutar bash scripts/mobile-icons.sh design/iconos/3-clasico.png
set -eu
source_icon="${1:?Indica un PNG cuadrado con fondo negro}"
ios=ios/App/App/Assets.xcassets
android=android/app/src/main/res
export_png() {
  sips -z "$1" "$1" "$source_icon" --out "$3" >/dev/null
  if [ "$1" != "$2" ]; then
    sips -p "$2" "$2" --padColor 000000 "$3" >/dev/null
  fi
}
export_png 1024 1024 "$ios/AppIcon.appiconset/AppIcon-512@2x.png"
for splash in "$ios"/Splash.imageset/*.png; do
  export_png 512 2732 "$splash"
done
for pair in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  size=${pair#*:}
  dir="$android/mipmap-${pair%:*}"
  export_png "$size" "$size" "$dir/ic_launcher.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
  export_png "$((size*3/2))" "$((size*9/4))" "$dir/ic_launcher_foreground.png"
done
