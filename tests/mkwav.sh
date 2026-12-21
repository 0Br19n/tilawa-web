#!/bin/bash
# تسجيل اختبار من تلاوات EveryAyah: mkwav.sh <اسم> <مجلد القارئ> SSSAAA|GAP|LEAD ...   →  jump/<اسم>.wav (16 kHz mono)
#   SSSAAA: سورة وآية بثلاث خانات (001001 = البسملة)، GAP: 10 ثوانٍ ضجيج خافت (وقفة)، LEAD: 14 ثانية قبل البداية
#   (المحرك يحتاج ثواني ليجهز، فما يُقرأ في أول التسجيل يضيع: ابدأ بـLEAD إن كان أول التسجيل هو المقصود).
#   مثال: ./mkwav.sh bas_zumar_ghafir Alafasy_128kbps 039074 039075 001001 040001 040002 040003
#   NOISY=1 يضيف سرعة 1.18 وصدى وضجيجاً (تقريب لصوت جوال): jump/<اسم>_n.wav
set -e
here=$(cd "$(dirname "$0")" && pwd); tmp=${TMPDIR:-/tmp}/ea; out=$1; rec=$2; shift; shift; mkdir -p $tmp/$rec
[ -s $tmp/gap10.wav ] || ffmpeg -v error -y -f lavfi -i "anoisesrc=color=pink:amplitude=0.002:sample_rate=16000:duration=10" -ac 1 $tmp/gap10.wav
[ -s $tmp/lead14.wav ] || ffmpeg -v error -y -f lavfi -i "anoisesrc=color=pink:amplitude=0.002:sample_rate=16000:duration=14" -ac 1 $tmp/lead14.wav
lst=$tmp/$out.txt; : > $lst
for a in "$@"; do
  case $a in
    GAP) echo "file '$tmp/gap10.wav'" >> $lst;;
    LEAD) echo "file '$tmp/lead14.wav'" >> $lst;;
    *) f=$tmp/$rec/$a.mp3; [ -s $f ] || curl -s -m 60 -o $f https://everyayah.com/data/$rec/$a.mp3; [ -s $f ] || { echo "MISSING $a"; exit 1; }
       ffmpeg -v error -y -i $f -ar 16000 -ac 1 $tmp/$rec/$a.wav; echo "file '$tmp/$rec/$a.wav'" >> $lst;;
  esac
done
ffmpeg -v error -y -f concat -safe 0 -i $lst -ar 16000 -ac 1 $here/jump/$out.wav
[ -n "$NOISY" ] && ffmpeg -v error -y -i $here/jump/$out.wav -filter_complex "[0:a]atempo=1.18,aecho=0.8:0.7:40:0.25[a];anoisesrc=color=pink:amplitude=0.012:sample_rate=16000[n];[a][n]amix=inputs=2:duration=first:normalize=0[o]" -map "[o]" -ar 16000 -ac 1 $here/jump/${out}_n.wav
echo "$out $(ffprobe -v error -show_entries format=duration -of csv=p=0 $here/jump/$out.wav | cut -c1-5)s"
