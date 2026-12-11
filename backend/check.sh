#!/usr/bin/env bash
cd "$(dirname "$0")/.." || exit 2
status=0
dirs="backend/dsa backend/game"

banned_headers='#include[[:space:]]*<(vector|list|forward_list|stack|queue|set|map|unordered_map|unordered_set|deque|algorithm|memory)>'
banned_names='(std::)?\b(vector|forward_list|priority_queue|unordered_map|unordered_set|deque|unique_ptr|shared_ptr|make_unique|make_shared)\b|std::(list|stack|queue|set|map|sort)\b|(^|[^A-Za-z0-9_.>:])(list|stack|queue|set|map)[[:space:]]*<|(^|[^A-Za-z0-9_.>:])sort[[:space:]]*\('

hits=$(grep -rnE "$banned_headers" $dirs 2>/dev/null; grep -rnE "$banned_names" $dirs 2>/dev/null)
if [ -n "$hits" ]; then echo "FAIL zero-STL:"; echo "$hits" | head -n 20; status=1; else echo "PASS zero-STL"; fi

comments=$(grep -rnE '//|/\*' $dirs 2>/dev/null)
if [ -n "$comments" ]; then echo "FAIL comment-free:"; echo "$comments" | head -n 20; status=1; else echo "PASS comment-free"; fi

log="$(mktemp)"
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/tests/test_dsa.cpp -o backend/test_dsa.exe > "$log" 2>&1
rc=$?
if [ $rc -ne 0 ] || [ -s "$log" ]; then echo "FAIL build (exit=$rc):"; grep -m 20 -E 'error|warning' "$log"; status=1; else echo "PASS build (0 warnings)"; fi

g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/server/main.cpp backend/game/GameEngine.cpp -lws2_32 -o backend/stackbreaker_server.exe > "$log" 2>&1
src=$?
if [ $src -ne 0 ] || [ -s "$log" ]; then echo "FAIL server build (exit=$src):"; grep -m 20 -E 'error|warning' "$log"; status=1; else echo "PASS server build (0 warnings)"; fi

if [ $rc -eq 0 ]; then
  ./backend/test_dsa.exe > "$log" 2>&1
  trc=$?
  tail -n 15 "$log"
  if [ $trc -ne 0 ]; then echo "FAIL tests (exit=$trc)"; status=1; else echo "PASS tests"; fi
fi

g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/tests/test_game.cpp backend/game/GameEngine.cpp -o backend/test_game.exe > "$log" 2>&1
grc=$?
if [ $grc -ne 0 ] || [ -s "$log" ]; then echo "FAIL engine test build (exit=$grc):"; grep -m 20 -E 'error|warning' "$log"; status=1; else echo "PASS engine test build (0 warnings)"; fi
if [ $grc -eq 0 ]; then
  ./backend/test_game.exe > "$log" 2>&1
  gtrc=$?
  tail -n 15 "$log"
  if [ $gtrc -ne 0 ]; then echo "FAIL engine tests (exit=$gtrc)"; status=1; else echo "PASS engine tests"; fi
fi
rm -f "$log"
exit $status
