#!/bin/bash
# Build + run all unit and browser tests; prints a summary. Usage: runtests.sh [nobuild]
cd /home/claude/app/web2
if [ "$1" != "nobuild" ]; then
  # SRCDIR: build another copy of src (a snapshot), then put the working src back
  if [ -n "$SRCDIR" ]; then rm -rf /tmp/src.work; mv src /tmp/src.work; cp -r "$SRCDIR" src; fi
  npx tsc -p . --noUnusedLocals --noUnusedParameters && npm run build >/tmp/build.log 2>&1; ok=$?
  if [ -n "$SRCDIR" ]; then rm -rf src; mv /tmp/src.work src; fi
  [ $ok = 0 ] || { tail -20 /tmp/build.log; echo "BUILD FAILED"; exit 1; }
fi
cd /home/claude/test
export CH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome | head -1)
# (7.51) The app's additions over the engine are off as it comes; the tests of what they do run with them all on
# (preload.mjs sets the app's test hook in every page). ADDS=off runs the suite on the app as it comes instead: the
# tests of the additions fail then, and only they should.
if [ "$ADDS" != "off" ]; then export PRE="--import=/home/claude/test/preload.mjs"; else export PRE=""; fi
pkill -f coi_server.py; (COI=1 nohup python3 coi_server.py /home/claude/app/web2/dist 8766 >/dev/null 2>&1 &)
sleep 1
mkdir -p /tmp/tr /tmp/qpcfonts; rm -f /tmp/tr/*
(cd unit && npx esbuild entry.ts --bundle --format=esm --platform=node --outfile=bundle.mjs '--define:import.meta.env={}' '--define:__APP_VERSION__="t"' --log-level=error)
ufail=""
for t in plan round738 review743 quiz gate restore thabit revreps rules review khatmdays fuzz farfill juzrev player near727 zero729 words; do
  (cd unit && NODE_OPTIONS="$PRE" timeout 900 node $t.test.mjs >/tmp/tr/u_$t.log 2>&1); rc=$?; echo "u_$t exit=$rc :: $(tail -1 /tmp/tr/u_$t.log)"; [ $rc = 0 ] || ufail="$ufail $t"
done
run() { t=$1; NODE_OPTIONS="$PRE" timeout 480 node $t.mjs >/tmp/tr/$t.log 2>&1; echo "$t exit=$? :: $(tail -1 /tmp/tr/$t.log | cut -c1-150)"; }
export -f run
echo tasmee widget widgetdone quizask pick walk gateui thabitui rev652 rev652b rev652c rev652d feat5 look plainwird notwird mem2 mem3 mem4 memfirst drill talqin chip recshare cue2 inject overlap scrub wk ab tour hz702 plan703 feat704 ix705 v707 dock710 corrupt vmode712 lahn713 fix716 rows718 requiz720 v722 examskip722 v723 land723 v724 scroll724 log724 ayah726 look726 keep726 seam727 pageend727 touch727 stop728 zero729 hub729 quiz729 lock729 listen730 talqin730 multi731 v732 v733 v734 v736 v737a v737b v737c v738a v738b v738c v738d v739 gap740 gapless741 review743 talqin745 adds751 | tr ' ' '\n' | xargs -P ${P:-4} -I{} bash -c 'run {}'
echo "--- serial re-run of failures"
for f in /tmp/tr/*.log; do t=$(basename $f .log); case $t in u_*) continue;; esac
  if ! tail -1 $f | grep -qE "all passed|no page errors|no errors|ALL OK|^plan:|^memorized:|^bump|^quiz cue|من تطبيق|^note:" || grep -q "FAIL" $f; then run $t; fi; done
echo "--- unit failures:${ufail:- none}"
