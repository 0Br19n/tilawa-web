#!/bin/bash
# يعيد بناء بيئة العمل كما كانت (المسارات ثابتة في الاختبارات): شغّله من جذر المستودع بعد git clone
#   bash tests/setup.sh
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p /home/claude/app /home/claude/test /home/claude/sdk
# 1) الكود: الويب في web2 والأندرويد في android (build.sh يقرأ ../web2/dist)
rm -rf /home/claude/app/web2 /home/claude/app/android
cp -r "$REPO/source/web" /home/claude/app/web2
cp -r "$REPO/source/android" /home/claude/app/android
sed -i 's#\.\./web/dist#../web2/dist#g' /home/claude/app/android/build.sh
# 2) ملفات المحرك (نماذج Tilawa v2) غير محفوظة في المستودع: تُنزَّل من tilawa.dev كما يسمّيها manifest
V2=/home/claude/app/web2/public/v2; mkdir -p "$V2"
curl -sfL -o "$V2/manifest.json" https://tilawa.dev/v2/manifest.json
for f in $(python3 -c "import json;print(' '.join(x['path'] for x in json.load(open('$V2/manifest.json'))['files']))"); do
  mkdir -p "$V2/$(dirname "$f")"; [ -s "$V2/$f" ] || curl -sfL -o "$V2/$f" "https://tilawa.dev/v2/$f"; done
# 3) الاعتماديات والبناء
(cd /home/claude/app/web2 && npm install --no-audit --no-fund && npm run build)
# 4) أدوات أندرويد (بلا Gradle)
cd /home/claude/sdk
[ -d android-15 ] || { curl -sfLO https://dl.google.com/android/repository/build-tools_r35_linux.zip && unzip -q build-tools_r35_linux.zip; }
[ -d android-35 ] || { curl -sfLO https://dl.google.com/android/repository/platform-35_r02.zip && unzip -q platform-35_r02.zip; }
# 5) الاختبارات
cp -r "$REPO/tests/." /home/claude/test/
(cd /home/claude/test && npm init -y >/dev/null && npm install --no-audit --no-fund playwright-core esbuild && { ls /opt/pw-browsers/chromium-*/chrome-linux*/chrome >/dev/null 2>&1 || npx playwright-core install chromium; })
echo "تم. المفتاح: ضع tilawa.jks في /home/claude/app/android ثم: cd /home/claude/app/android && KS_PASS=... bash build.sh"
