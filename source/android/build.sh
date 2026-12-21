#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
SDK=/home/claude/sdk
BT=$SDK/android-15
JAR=$SDK/android-35/android.jar
rm -rf build && mkdir -p build/classes build/dex assets
# the Madina mushaf's fonts and the full listening model are downloaded in the app when wanted, not shipped in it;
# the engine's word verifier (2.5) is not used at all (see VERIFIER in engine.ts)
rm -rf assets/www && cp -r ../web/dist assets/www && rm -f assets/www/v1/manifest.json && rm -rf assets/www/v3/models/tilawa-v3-full-c16-l256-int8 assets/www/v3/models/tilawa-v5-word-microscope-int8

$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A assets \
  --auto-add-overlay build/res.zip
# a compile error must stop the build (it once hid a missing class behind "|| true")
javac -source 8 -target 8 -nowarn -bootclasspath "$JAR" -d build/classes $(find src -name '*.java')
for c in MainActivity Reminder Wird WirdRows Done; do [ -f build/classes/app/tilawa/hifz/$c.class ] || { echo "missing $c.class"; exit 1; }; done
$BT/d8 --release --min-api 26 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q -0 ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
[ -f tilawa.jks ] || keytool -genkeypair -keystore tilawa.jks -storepass ${KS_PASS:?set KS_PASS} -keypass ${KS_PASS:?set KS_PASS} \
  -alias tilawa -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Tilawa, O=Tilawa" 2>/dev/null
$BT/apksigner sign --ks tilawa.jks --ks-pass pass:${KS_PASS:?set KS_PASS} --out build/tasmee.apk build/aligned.apk
$BT/apksigner verify --print-certs build/tasmee.apk | head -3
ls -la build/tasmee.apk
