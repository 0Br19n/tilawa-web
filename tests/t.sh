#!/bin/bash
# t.sh <test>…: runs tests one by one and prints what failed
export CH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome|head -1); cd /home/claude/test
for t in "$@"; do node $t.mjs > /tmp/t_$t.log 2>&1; echo "== $t exit=$?"; grep -E "FAIL|Error" /tmp/t_$t.log | cut -c1-420; tail -1 /tmp/t_$t.log | cut -c1-120; done
