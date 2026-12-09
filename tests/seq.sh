#!/bin/bash
# like batch.sh, but one recording at a time (two at once make the engine load late and lose the recording's start)
export CH=$(ls -d /opt/pw-browsers/chromium-1243/chrome-linux*/chrome|head -1)
out=$1; shift; mkdir -p $out
for x in "$@"; do ex=""; tag=""; case $x in *@follow) x=${x%@follow}; ex='{"jump":"follow"}'; tag=".follow";; esac; n=${x%%=*}; m=${x#*=}; [ "$m" = "$x" ] && m=free; D=$(printf "%.0f" $(ffprobe -v error -show_entries format=duration -of csv=p=0 jump/$n.wav)); TL=2 timeout 600 node ev.mjs $n $((D+3)) $m "$ex" > $out/$n.$(echo $m | tr ':' '_')$tag.txt 2>&1; done
echo done > $out/DONE
