#!/bin/bash
# usage: batch.sh <outdir> name[:mode] ...   (two at a time)
export CH=$(ls -d /opt/pw-browsers/chromium-1243/chrome-linux*/chrome|head -1)
out=$1; shift; mkdir -p $out
# item: name[=mode][@follow]   (@follow: the setting "تابع معي")
one(){ x=$1; ex=""; tag=""; case $x in *@follow) x=${x%@follow}; ex='{"jump":"follow"}'; tag=".follow";; esac; n=${x%%=*}; m=${x#*=}; [ "$m" = "$x" ] && m=free; D=$(printf "%.0f" $(ffprobe -v error -show_entries format=duration -of csv=p=0 jump/$n.wav)); TL=2 timeout 600 node ev.mjs $n $((D+3)) $m "$ex" > $out/$n.$(echo $m | tr ':' '_')$tag.txt 2>&1; }
while [ $# -gt 0 ]; do one $1 & [ -n "$2" ] && one $2 & wait; shift; shift 2>/dev/null; done
echo done > $out/DONE
