<div align="center">

# STACKBREAKER

**A poker-scoring roguelite built on a 100% custom C++17 data structures engine and a live WebGL telemetry client.**

[![C++17](https://img.shields.io/badge/C%2B%2B-17-00599C?style=flat-square&logo=cplusplus&logoColor=white)](backend/)
[![Zero STL](https://img.shields.io/badge/Core_STL_Containers-0-dc2626?style=flat-square)](CONSTRAINTS.md)
[![DSA Tests](https://img.shields.io/badge/DSA_Assertions-337_passing-16a34a?style=flat-square)](backend/tests/test_dsa.cpp)
[![React 19](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white)](frontend/)
[![Three.js](https://img.shields.io/badge/WebGL-React_Three_Fiber-000000?style=flat-square&logo=threedotjs&logoColor=white)](frontend/src/components/VortexBackground.jsx)

[Architecture](#architecture) · [Custom data structures](#custom-data-structures) · [DSA X-Ray Inspector](#dsa-x-ray-inspector) · [API reference](#api-reference) · [Getting started](#getting-started)

</div>

STACKBREAKER pairs Balatro-style poker hand multiplication with Slay the Spire dungeon routing. Every game mechanic runs on a hand-written C++17 data structure in `backend/dsa/`, with zero STL containers in the core engine. The React frontend has no game logic: it sends player actions over HTTP, plays back ordered scoring events, drives a GLSL vortex shader from backend intensity values, and opens a live DSA X-Ray drawer to inspect the running C++ structures.

## Engineering constraints

[`backend/check.sh`](backend/check.sh) enforces the project rules from [`CONSTRAINTS.md`](CONSTRAINTS.md) on every backend change:

| Constraint | Enforcement |
|---|---|
| Zero STL containers | `backend/dsa/` and `backend/game/` ban `vector`, `list`, `forward_list`, `stack`, `queue`, `priority_queue`, `set`, `map`, `unordered_map`, `unordered_set`, `deque`, `<algorithm>`, and smart pointers (`<memory>`). Containers manage heap memory with `new`/`delete` and implement the Rule of Three (destructor, copy constructor, copy assignment, or `= delete`). |
| Comment-free core | `backend/dsa/` and `backend/game/` contain no `//` or `/*` comments. |
| Strict server boundary | Only [`backend/server/main.cpp`](backend/server/main.cpp) includes vendored `cpp-httplib` and `nlohmann/json`. It handles HTTP routing, CORS, a request mutex, and JSON serialization with no game rules or DSA code inside. |
| Zero JS game logic | The React client never calculates hand types, scores, or legal moves. Every gameplay endpoint returns `{ ok, state, events, telemetry }`. |
| Clean builds & tests | `test_dsa.exe` and `stackbreaker_server.exe` compile with zero warnings under `g++ -std=c++17 -Wall -Wextra -O2`, and the DSA suite runs 337 assertions. |

## Architecture

```mermaid
flowchart LR
    UI["React 19 + Framer Motion Client"] -->|HTTP JSON| API["C++17 HTTP Adapter (main.cpp)"]
    API -->|Mutex-serialized calls| Engine["GameEngine (backend/game/)"]
    Engine --> DSA["14 Custom DSA Headers (backend/dsa/)"]
    API -->|"{ state, events, telemetry }"| UI
    UI -->|shaderIntensity 0.0..1.0| Shader["GLSL Vortex Shader (Three.js / R3F)"]
    UI -->|Live telemetry JSON| XRay["DSA X-Ray Viva Inspector (5 Tabs)"]
    UI -->|Event playback| Synth["Web Audio API Synth"]
```

When a player submits a hand (`POST /api/hand/play`), `GameEngine` looks up the hand rule in its separate-chaining `HashTable`, evaluates card chips and left-to-right `DoublyLinkedList` relics, builds the full mathematical expression string, converts it to postfix and prefix via `ArrayStack`, verifies that stack evaluation matches the incremental score, records the hand in `MaxHeap` and `MinHeap`, and returns an ordered `events` array. The frontend steps through each event sequentially, animating the card or relic at `sourceIndex`, pulsing the WebGL shader with `shaderIntensity`, and triggering procedural audio tones.

## Custom data structures

All 14 data structures and algorithm modules live as header-only C++17 implementations in [`backend/dsa/`](backend/dsa/):

| Header | Structure / Algorithm | Gameplay & Telemetry Role |
|---|---|---|
| [`DynamicArray.h`](backend/dsa/DynamicArray.h) | Resizable contiguous array | Active 8-card hand, relic catalog, dungeon room/edge lists, event log, sort benchmark buffers |
| [`SinglyLinkedList.h`](backend/dsa/SinglyLinkedList.h) | Singly linked list | 52-card draw deck shuffled per combat and drawn from the head |
| [`DoublyLinkedList.h`](backend/dsa/DoublyLinkedList.h) | Doubly linked list | Relic shelf (max 6) evaluated left to right; pointer-link swaps change scoring math |
| [`CircularLinkedList.h`](backend/dsa/CircularLinkedList.h) | Circular linked list | Rotating boss debuff wheel that advances after every non-winning hand |
| [`ArrayStack.h`](backend/dsa/ArrayStack.h) | Array-backed stack | Infix-to-postfix/prefix conversion and stack evaluation that audits every hand score |
| [`LinkedStack.h`](backend/dsa/LinkedStack.h) | Node-backed LIFO stack | Combat discard pile, with the top 5 discarded cards exposed to the UI |
| [`CircularQueue.h`](backend/dsa/CircularQueue.h) | Fixed-ring FIFO queue | 4-slot shop stock that dequeues purchased items and enqueues restocks |
| [`PriorityQueue.h`](backend/dsa/PriorityQueue.h) | Priority queue | Boss intent scheduler cycling `Fortify`, `Drain`, `Siphon`, and `Shatter` |
| [`BinarySearchTree.h`](backend/dsa/BinarySearchTree.h) | Binary search tree | Item Codex supporting Inorder, Preorder, and Postorder traversals plus min/max cost queries |
| [`AVLTree.h`](backend/dsa/AVLTree.h) | Self-balancing AVL tree | Run leaderboard tracking node heights, balance factors, and `LL`/`RR`/`LR`/`RL` rotation counts |
| [`Heap.h`](backend/dsa/Heap.h) | Binary `MaxHeap` & `MinHeap` | Tracks best and worst hands of the current run in heap-array order |
| [`Graph.h`](backend/dsa/Graph.h) | Directed adjacency graph | 7-node dungeon floor map with DFS boss reachability and live BFS shortest path from the current node |
| [`HashTable.h`](backend/dsa/HashTable.h) | Separate-chaining hash table | 11-bucket table storing all 9 poker hand rules (`HIGH_CARD` to `STRAIGHT_FLUSH`) with collision chains |
| [`Sorting.h`](backend/dsa/Sorting.h) | 5 instrumented sorts | Bubble, Insertion, Selection, Merge, and Quick sort for hand ordering and live timing benchmarks |

### Why relic ordering matters

Relics live in a `DoublyLinkedList` and execute from head to tail on the running hand score. In a seeded run (`seed: 42`), placing `Whetstone` (`+40 Chips`) before `Triple Crown` (`x3 Mult`) scores 1143 on a Three of a Kind; putting `Triple Crown` first scores 903. Dragging a relic in the shelf calls `POST /api/relic/swap`, updating the doubly linked list on the server and emitting a `RELIC_SWAP` event.

## Gameplay loop

1. Start at node `0` (`Gate`) and pick adjacent rooms along the directed 7-node map through `COMBAT` (target 300), `SHOP` (4-item FIFO stock), and `ELITE` (target 600) nodes toward node `6` (`The Stack Tyrant`, target 1000).
2. Each fight deals 8 cards from a fresh 52-card deck. Select 1 to 5 cards to play or discard, or sort the hand by rank or suit using Merge Sort or Quick Sort.
3. During the boss fight, a `CircularLinkedList` debuff wheel zeroes chips on matching suits or face cards, while a `PriorityQueue` telegraphs and executes the boss's next intent after every non-winning hand.
4. After victory or defeat, submit the run score to the `AVLTree` leaderboard. The tree starts with 5 seeded entries; saving a score of `100` triggers a root `LL` rotation.

## DSA X-Ray Inspector

Clicking the X-Ray button in the top bar slides open [`XRayDrawer.jsx`](frontend/src/components/XRayDrawer.jsx) on the right side while keeping the game interactive on the left. Five tabs visualize the live `telemetry` payload returned on every action:

| Tab | What it inspects |
|---|---|
| Stack | Full infix, postfix, and prefix expressions for the last hand, step-by-step stack traces, and incremental score parity check |
| Linked | Doubly linked relic nodes (`prevIndex`/`nextIndex`), rotating boss debuff wheel, draw deck size, and discard stack top 5 |
| Trees | Interactive AVL leaderboard tree with node heights, balance factors, rotation counters (`LL`/`RR`/`LR`/`RL`), plus `MaxHeap` and `MinHeap` hand arrays |
| Graph & Hash | Dungeon DAG with live DFS traversal order and BFS shortest path to the boss, alongside all 11 hash buckets showing collision chains |
| Sort Lab | Last in-combat hand sort telemetry plus an on-demand C++ benchmark running Bubble, Insertion, Selection, Merge, and Quick sort on 1 to 10,000 elements |

## Client presentation

[`VortexBackground.jsx`](frontend/src/components/VortexBackground.jsx) runs a custom GLSL fragment shader in React Three Fiber whose swirl speed and heat react to `events[].shaderIntensity`. Shader uniforms read from a mutable React ref so frames update at GPU speed with zero React re-renders.

[`audio/synth.js`](frontend/src/audio/synth.js) synthesizes pitch-escalating combo tones, card snaps, and button clicks directly through the Web Audio API without external audio files. The interface also includes fanned Framer Motion card transitions, a mute toggle, toggleable CRT scanlines, and an offline backend status indicator.

## API reference

The C++ server listens on `http://127.0.0.1:8080` with open CORS for local Vite development.

<details>
<summary>View all 12 HTTP endpoints</summary>

| Method & Path | Body / Query | Allowed Phase | Purpose |
|---|---|---|---|
| `GET /api/health` | none | Always | Liveness check (`{"ok":true,"service":"stackbreaker","port":8080}`) |
| `POST /api/game/new` | `{ "playerName": "Ada", "seed": 42 }` | Always | Starts a new run (`seed` optional for deterministic shuffles) |
| `GET /api/game/state` | none | Always | Returns current `state`, empty `events`, and live `telemetry` |
| `POST /api/map/move` | `{ "nodeId": 1 }` | `MAP`, `SHOP` | Moves to an adjacent node in `state.availableMoves` |
| `POST /api/hand/sort` | `{ "by": "rank"\|"suit", "algo": "merge"\|"quick" }` | `COMBAT` | Sorts hand and populates `telemetry.sort` |
| `POST /api/hand/play` | `{ "indices": [0,1,2,3,4] }` | `COMBAT` | Scores 1 to 5 selected cards and emits ordered scoring events |
| `POST /api/hand/discard` | `{ "indices": [1,4] }` | `COMBAT` | Discards 1 to 5 cards and redraws up to 8 |
| `POST /api/relic/swap` | `{ "indexA": 0, "indexB": 1 }` | Active run | Swaps two relics in the doubly linked list |
| `POST /api/shop/buy` | `{ "slot": 0 }` | `SHOP` | Buys a queued shop item and appends a restock |
| `POST /api/leaderboard/save` | `{ "playerName": "Ada", "score": 1200 }` | Always | Inserts into the AVL leaderboard and records rotations |
| `GET /api/codex/traverse` | `?mode=inorder\|preorder\|postorder` | Always | Traverses the Item Codex BST and returns min/max cost entries |
| `POST /api/xray/benchmark` | `{ "size": 2000 }` (`1..10000`) | Always | Times all 5 C++ sorting algorithms and returns comparisons, swaps, and duration |

Errors return HTTP `400` (or `500`) with `{ "ok": false, "code": "...", "error": "..." }` and leave server state unchanged.

</details>

## Getting started

### Prerequisites

- Windows with MinGW `g++` (C++17 support and `-lws2_32`) and Git Bash for `backend/check.sh`
- Node.js 20+ and `npm`

### 1. Build and verify the C++ backend

Run the full verification gate from the repository root:

```bash
bash backend/check.sh
```

This checks the zero-STL and comment-free rules, compiles `backend/test_dsa.exe` and `backend/stackbreaker_server.exe` with `-Wall -Wextra -O2`, and executes all 337 DSA assertions.

### 2. Install frontend dependencies

```bash
cd frontend
npm install
cd ..
```

### 3. Run the full stack

On Windows PowerShell, use the bundled launcher script:

```powershell
.\dev.ps1
```

`dev.ps1` starts `backend/stackbreaker_server.exe` on `http://127.0.0.1:8080`, waits for `/api/health` to respond, launches the Vite dev server on `http://localhost:5173`, and terminates the C++ server cleanly when you exit.

To run the two processes manually in separate terminals:

```bash
# Terminal 1: C++ backend (port 8080)
./backend/stackbreaker_server.exe

# Terminal 2: React frontend (port 5173)
cd frontend && npm run dev
```

## Project layout

```text
stackbreaker/
├── backend/
│   ├── dsa/              # 14 header-only C++17 data structures (zero STL)
│   ├── game/             # Models.h, GameEngine.h, GameEngine.cpp (zero STL)
│   ├── server/           # main.cpp (HTTP routing, CORS, JSON adapter only)
│   ├── tests/            # test_dsa.cpp (337 assertions)
│   ├── third_party/      # Vendored httplib.h and json.hpp
│   └── check.sh          # Zero-STL, comment-free, warning-free build, and test gate
├── frontend/
│   └── src/
│       ├── api/          # HTTP client and typed ApiError wrapper
│       ├── audio/        # Procedural Web Audio synthesizer
│       └── components/   # CombatArena, DungeonMap, RelicShelf, VortexBackground, XRayDrawer + 5 xray/ tabs
├── CONSTRAINTS.md        # Non-negotiable engineering bar
├── HANDOFF.md            # Full API contract, event schema, and sample payloads
└── dev.ps1               # Windows launcher for backend + Vite dev server
```
