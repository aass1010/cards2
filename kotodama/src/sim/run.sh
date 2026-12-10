#!/bin/bash
# 代役を2つ立てて、渡された検査を順に回し、終わったら代役を止める。 例: run.sh t12.py t10.py
cd /home/claude
node sim/daiyaku.js 8787 > work/daiyaku.log 2>&1 & P1=$!
node sim/toorimichi.js 8788 > work/toori.log 2>&1 & P2=$!
sleep 1.5
cd /home/claude/game
for t in "$@"; do echo "== $t =="; timeout 900 python3 "$t" 2>&1 | grep -v "agent-proxy\|accounts.google\|Allowed domains\|README.md\|If you need a host" | tail -${TAILN:-120}; done
kill $P1 $P2 2>/dev/null
