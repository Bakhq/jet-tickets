#!/bin/bash
set -euo pipefail
test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY" || exit 1
export VITE_NATIVE=1
cp src/main.jsx mobile/original.tmp
trap 'mv mobile/original.tmp src/main.jsx' EXIT
echo "import '../mobile/native.js'" >src/main.jsx
cat mobile/original.tmp >>src/main.jsx
npx vite build
cp mobile/capacitor.config.json .
npx cap add ios
java -Djava.awt.headless=true mobile/Brand.java ios
python3 - <<'PY'
import plistlib
from pathlib import Path
p=Path('ios/App/App/Info.plist')
info=plistlib.loads(p.read_bytes())
info['NSCameraUsageDescription']='Камера нужна для проверки QR-кодов билетов.'
p.write_bytes(plistlib.dumps(info))
PY
test -f ios/App/App.xcodeproj/project.pbxproj
test -f ios/App/App/public/index.html
mkdir -p preview
cp -R ios package.json package-lock.json capacitor.config.json scripts/IOS.md preview/
