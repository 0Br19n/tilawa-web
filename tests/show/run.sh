#!/bin/bash
# run.sh <tag> <settings> <names...>: two at a time, each in real time
export CH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome|head -1)
cd "$(dirname "$0")/.."
tag=$1; set=$2; shift 2
printf '%s\n' "$@" | xargs -P 2 -I@N@ node show.mjs @N@ "$set" "$tag"
echo done > show/out/DONE$tag
