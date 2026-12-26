#!/bin/bash
# rest.sh <list>: the browser tests of the list not yet passed (goes on where it stopped); results in /tmp/tr2
export CH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome|head -1); cd /home/claude/test; mkdir -p /tmp/tr2
one() { timeout 400 node $1.mjs > /tmp/tr2/$1.log 2>&1; rc=$?; f=$(grep -c "^FAIL" /tmp/tr2/$1.log); [ $rc = 0 ] && [ $f = 0 ] && touch /tmp/tr2/$1.ok || echo "$1 exit=$rc fails=$f" >> /tmp/tr2/bad.txt; }
export -f one
while read t; do [ -e /tmp/tr2/$t.ok ] || echo $t; done < $1 | xargs -P 2 -I{} bash -c 'one {}'
echo done > /tmp/tr2/DONE
