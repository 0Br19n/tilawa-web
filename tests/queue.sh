#!/bin/bash
# صف تشغيل للتسجيلات الحقيقية (ev.mjs)، اثنان معاً لا أكثر (الجهاز نواتان والتشغيل بالزمن الحقيقي): queue.sh <ملف المهام>
# كل سطر:  المنفذ|مجلد النتائج|الاسم[=الوضع]|إعدادات JSON|localStorage JSON|مجلد الأحداث الخام|ثوانٍ إضافية
#   مثال:  8766|/tmp/out|bas_p603|{"tier":"lite","pron":true}|{}|/tmp/raw|
#          8766|/tmp/out|wird466=wird:466+467|{"tier":"lite"}|{}||
# النتيجة في <مجلد النتائج>/<الاسم>.<الوضع>.txt، والأحداث الخام (إن طُلبت) JSON يُحلَّل بعد التشغيل.
export CH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome|head -1)
cd "$(dirname "$0")"
while IFS='|' read -r port out x ex ls raw pad; do
  [ -z "$port" ] && continue
  while [ "$(pgrep -fc '^node ev.mjs')" -ge 2 ]; do sleep 2; done
  mkdir -p $out; [ -n "$raw" ] && mkdir -p $raw
  n=${x%%=*}; m=${x#*=}; [ "$m" = "$x" ] && m=free
  D=$(printf "%.0f" $(ffprobe -v error -show_entries format=duration -of csv=p=0 jump/$n.wav))
  ( PORT=$port POS=1 TL=2 LS="$ls" RAW=${raw:+$raw/$n.json} timeout 900 node ev.mjs $n $((D+${pad:-4})) $m "$ex" > $out/$n.$(echo $m | tr ':+' '__').txt 2>&1 ) &
  sleep 3
done < "$1"
wait
echo done > "$1.DONE"
