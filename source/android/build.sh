#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
SDK=/home/claude/sdk
BT=$SDK/android-15
JAR=$SDK/android-35/android.jar
rm -rf build && mkdir -p build/classes build/dex assets
# the Madina mushaf's fonts are downloaded in the app when wanted, not shipped in it
rm -rf assets/www && cp -r ../web/dist assets/www && rm -f assets/www/v1/manifest.json

# TRIAL=<suffix>: a copy that installs beside the app, not over it (its own package, name and icon; the app's package id
# itself never changes). TRIAL_NAME is what it is called on the phone.
MAN=AndroidManifest.xml; RES=res; RENAME=()
if [ -n "${TRIAL:-}" ]; then
  PKG=app.tilawa.hifz.$TRIAL; RES=build/res-trial; MAN=build/AndroidManifest.xml; cp -r res $RES
  sed "s/android:authorities=\"app.tilawa.hifz.shared\"/android:authorities=\"$PKG.shared\"/" AndroidManifest.xml > $MAN; grep -q "$PKG.shared" $MAN
  sed -i "s#<string name=\"app_name\">[^<]*<#<string name=\"app_name\">${TRIAL_NAME:?}<#" $RES/values/strings.xml
  python3 trial_icon.py $RES
  RENAME=(--rename-manifest-package $PKG --rename-resources-package $PKG)
fi
$BT/aapt2 compile --dir $RES -o build/res.zip
$BT/aapt2 link -o build/base.apk -I "$JAR" --manifest $MAN "${RENAME[@]}" -A assets \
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
