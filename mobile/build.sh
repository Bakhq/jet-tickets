#!/bin/bash
set -euo pipefail
platform="$1"
test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY" || exit 1
export VITE_NATIVE=1
cp src/main.jsx mobile/original.tmp
trap 'mv mobile/original.tmp src/main.jsx' EXIT
echo "import '../mobile/native.js'" >src/main.jsx
cat mobile/original.tmp >>src/main.jsx
npx vite build
cp mobile/capacitor.config.json .
npx cap add "$platform"
java -Djava.awt.headless=true mobile/Brand.java "$platform"
mkdir -p preview
if [[ "$platform" == android ]]; then
  python3 - <<'ANDROID'
from pathlib import Path
p=Path("android/app/src/main/AndroidManifest.xml")
s=p.read_text().replace("</manifest>",'<uses-permission android:name="android.permission.CAMERA" /><uses-feature android:name="android.hardware.camera" android:required="false" /></manifest>')
p.write_text(s.replace('android:allowBackup="true"','android:allowBackup="false"'))
g=Path('android/app/build.gradle')
g.write_text(g.read_text().replace('versionCode 1','versionCode 74').replace('versionName "1.0"','versionName "1.0.74"'))
ANDROID
  if [[ "${STORE_BUILD:-}" == 1 ]]; then
    (cd android && ./gradlew assembleRelease bundleRelease testReleaseUnitTest --no-daemon)
    sdk="$ANDROID_HOME/build-tools/36.0.0"
    apk=android/app/build/outputs/apk/release/app-release-unsigned.apk
    "$sdk/zipalign" -f -P 16 4 "$apk" preview/unsigned.apk
    cp android/app/build/outputs/bundle/release/app-release.aab preview/unsigned.aab
    "$sdk/aapt" dump badging preview/unsigned.apk >preview/manifest.txt
    grep -q "targetSdkVersion:'36'" preview/manifest.txt
    grep -q "name='ru.jetona.app' versionCode='74'" preview/manifest.txt
    "$sdk/zipalign" -c -P 16 4 preview/unsigned.apk
    unzip -tq preview/unsigned.aab
    mkdir -p preview/listing
    cp mobile/listing/*.txt preview/listing/
    (cd preview && sha256sum unsigned.apk unsigned.aab > SHA256SUMS)
    exit 0
  fi
  (cd android && ./gradlew assembleDebug --no-daemon)
  cp android/app/build/outputs/apk/debug/app-debug.apk preview/Jetuna-debug.apk
else
  /usr/libexec/PlistBuddy -c "Add :NSCameraUsageDescription string Камера нужна для проверки QR-кодов билетов." ios/App/App/Info.plist
  xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/build CODE_SIGNING_ALLOWED=NO build
  ditto -c -k --keepParent ios/build/Build/Products/Debug-iphonesimulator/App.app preview/Jetuna-simulator.zip
fi
