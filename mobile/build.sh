#!/bin/bash
set -euo pipefail
platform="$1"
test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY" || exit 1
export VITE_NATIVE=1
npx vite build
cp mobile/capacitor.config.json .
npx cap add "$platform"
mkdir -p preview
if [[ "$platform" == android ]]; then
  (cd android && ./gradlew assembleDebug --no-daemon)
  cp android/app/build/outputs/apk/debug/app-debug.apk preview/Jetuna-debug.apk
else
  xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/build CODE_SIGNING_ALLOWED=NO build
  ditto -c -k --keepParent ios/build/Build/Products/Debug-iphonesimulator/App.app preview/Jetuna-simulator.zip
fi
