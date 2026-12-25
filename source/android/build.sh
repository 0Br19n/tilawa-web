#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
SDK=/home/claude/sdk
BT=$SDK/android-15
JAR=$SDK/android-35/android.jar
rm -rf build && mkdir -p build/classes build/dex assets
# the Madina mushaf's fonts and the full listening model are downloaded in the app when wanted, not shipped in it
# (the engine's word verifier, 2.3 MB, is shipped: it is a switch of «وضع القراءة», off unless turned on)
rm -rf assets/www && cp -r ../web/dist assets/www && rm -f assets/www/v1/manifest.json && rm -rf assets/www/v3/models/tilawa-v3-full-c16-l256-int8

$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A assets \
  --auto-add-overlay build/res.zip
# a compile error must stop the build (it once hid a missing class behind "|| true")
javac -source 8 -target 8 -nowarn -bootclasspath "$JAR" -d build/classes $(find src -name '*.java')
for c in MainActivity Reminder Wird WirdRows Done Listening ListenService; do [ -f build/classes/app/tilawa/hifz/$c.class ] || { echo "missing $c.class"; exit 1; }; done
$BT/d8 --release --min-api 26 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q -0 ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
# (review 12-24) No key: stop. A new key made here in silence gives an APK that no phone installs over the app it has.
[ -f tilawa.jks ] || { echo "tilawa.jks is missing: the app's own signing key is needed (a new one cannot update installed copies)" >&2; exit 1; }
$BT/apksigner sign --ks tilawa.jks --ks-pass pass:${KS_PASS:?set KS_PASS} --out build/tasmee.apk build/aligned.apk
$BT/apksigner verify --print-certs build/tasmee.apk | head -3
ls -la build/tasmee.apk
