# Constraints

Last reviewed: 2026-12-11.

These rules are non-negotiable. No agent may weaken this file to make a change pass. Tightening is allowed; loosening needs an explicit human decision recorded in Exceptions.

## Project

STACKBREAKER: Balatro x Slay the Spire roguelite. 100% custom C++17 DSA backend. React + Framer Motion + WebGL frontend.

## Floor (always enforced)

### 1. Strict zero-STL rule: `backend/dsa/` and `backend/game/`

Banned (type, header, or bare name under `using namespace std;`):

- `std::vector`, `std::list`, `std::forward_list`
- `std::stack`, `std::queue`, `std::priority_queue`
- `std::set`, `std::map`, `std::unordered_map`, `std::unordered_set`
- `std::deque`
- `std::sort` and anything from `<algorithm>`
- Smart pointers: `unique_ptr`, `shared_ptr` (and `<memory>`)

Allowed:

- C++17 core language: templates, lambdas, structs, classes, references
- `std::string`, `<iostream>`, `<cmath>`, `<chrono>`, `<cstdlib>`
- Raw pointers with `new`, `delete`, `new[]`, `delete[]`

Reason: the project exists to exercise hand-built data structures. One STL container in the core defeats it.

### 2. Code style: `backend/dsa/` and `backend/game/`

- Comment-free C++. No `//` or `/* */`.
- `using namespace std;`, minimal headers, standard loops.
- Every class that owns heap memory obeys the Rule of Three: destructor, copy constructor, copy assignment, each either a correct deep copy or explicitly `= delete`.
- Zero compiler warnings under `-Wall -Wextra`.

### 3. Server boundary: `backend/server/main.cpp`

- Only file allowed to include `../third_party/httplib.h` and `../third_party/json.hpp`.
- Purpose: HTTP routing, CORS + OPTIONS preflight, JSON serialization. Nothing else.
- Zero game logic and zero DSA code inside `main.cpp`. It calls into `backend/game/`.
- `#define _WIN32_WINNT 0x0A00` must appear before `#include "../third_party/httplib.h"`.

### 4. Frontend contract: `frontend/`

- Zero game logic in JavaScript. The client renders state and plays events.
- Every C++ gameplay endpoint returns:
  ```json
  { "ok": true, "state": {}, "events": [ { "shaderIntensity": 0.0 } ], "telemetry": {} }
  ```
- `events[].shaderIntensity` is a number in `[0.0, 1.0]`.

### 5. Third-party code

- `backend/third_party/` is vendored and read-only. Never edit it, never open it into agent context.

## Enforced with commands

| Dimension | Rule | Checked by | Runs at |
|-----------|------|-----------|---------|
| Zero-STL | No banned header, type, or bare name in `backend/dsa/`, `backend/game/` | `bash backend/check.sh` (grep stage) | every backend change |
| Comment-free | No `//` or `/*` in `backend/dsa/`, `backend/game/` | `bash backend/check.sh` (grep stage) | every backend change |
| Warnings | Zero output from `g++ -std=c++17 -Wall -Wextra -O2` | `bash backend/check.sh` (build stage) | every backend change |
| DSA tests | 0 failures in `backend/test_dsa.exe` | `bash backend/check.sh` (test stage) | every backend change |
| Engine tests | `backend/test_game.exe` builds with zero warnings and reports 0 failures | `bash backend/check.sh` (engine test stage) | every backend change |

External opinion: the compiler (`-Wall -Wextra`) is the outside judge. The test suite is project-written; the grep stages are mechanical.

## Build commands (Windows MinGW)

```bash
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/tests/test_dsa.cpp -o backend/test_dsa.exe
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/tests/test_game.cpp backend/game/GameEngine.cpp -o backend/test_game.exe
g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/server/main.cpp backend/game/GameEngine.cpp -lws2_32 -o backend/stackbreaker_server.exe
```

## Guard the bar

At review time, reject any diff that:

- Removes or edits a banned name out of `backend/check.sh`.
- Deletes a test or an assertion from `backend/tests/` without a stated reason.
- Adds a row to Exceptions without a human owner and expiry.

## Exceptions

| ID | Rule | Path | Reason | Owner | Expires |
|----|------|------|--------|-------|---------|
| (none) | | | | | |
