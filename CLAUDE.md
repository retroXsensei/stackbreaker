# STACKBREAKER

Balatro x Slay the Spire roguelite. 100% custom C++17 DSA backend, React + Framer Motion + WebGL frontend.

Read `CONSTRAINTS.md` before writing code. Do not weaken it to make a change pass.

## Layout

| Path | Role |
|------|------|
| `backend/dsa/` | Header-only custom data structures. Zero STL containers. |
| `backend/game/` | Game engine built only on `backend/dsa/`. Zero STL containers. |
| `backend/server/main.cpp` | HTTP + JSON adapter only (httplib + nlohmann/json). No game logic, no DSA. |
| `backend/tests/` | Assertion suites: `test_dsa.cpp` (data structures), `test_game.cpp` (engine, seeded runs). |
| `backend/third_party/` | Vendored `httplib.h`, `json.hpp`. Never open or edit. |
| `frontend/` | React client. Renders state, plays events. Zero game logic. |

## Commands (Windows, MinGW g++)

```bash
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/tests/test_dsa.cpp -o backend/test_dsa.exe
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/tests/test_game.cpp backend/game/GameEngine.cpp -o backend/test_game.exe
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/server/main.cpp backend/game/GameEngine.cpp -lws2_32 -o backend/stackbreaker_server.exe
bash backend/check.sh
```

`backend/check.sh` is the gate: banned-STL grep, comment grep, warning-free build, full test run. Run it before claiming any backend change is done. Stop a running `stackbreaker_server.exe` first: Windows locks the file and the server build stage fails.

## Agent rules

- Never read files in `backend/third_party/` into context.
- `ponytail` is off for this project: no STL shortcuts, hand-written structures only.
