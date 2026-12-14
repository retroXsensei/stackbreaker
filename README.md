<div align="center">

# STACKBREAKER

**A poker-scoring roguelite built on a 100% custom C++17 data structures engine and a live WebGL telemetry client.**

[![C++17](https://img.shields.io/badge/C%2B%2B-17-00599C?style=flat-square&logo=cplusplus&logoColor=white)](backend/)
[![Zero STL](https://img.shields.io/badge/Core_STL_Containers-0-dc2626?style=flat-square)](CONSTRAINTS.md)
[![DSA Tests](https://img.shields.io/badge/DSA_Assertions-342_passing-16a34a?style=flat-square)](backend/tests/test_dsa.cpp)
[![Engine Tests](https://img.shields.io/badge/Engine_Checks-2100%2B_passing-16a34a?style=flat-square)](backend/tests/test_game.cpp)
[![React 19](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white)](frontend/)
[![Three.js](https://img.shields.io/badge/WebGL-React_Three_Fiber-000000?style=flat-square&logo=threedotjs&logoColor=white)](frontend/src/components/VortexBackground.jsx)

[Architecture](#architecture) · [Custom data structures](#custom-data-structures) · [DSA X-Ray Inspector](#dsa-x-ray-inspector) · [API reference](#api-reference) · [Getting started](#getting-started)

</div>

STACKBREAKER is a tactical poker-battler: you build poker hands Balatro-style, then spend their power Slay-the-Spire-style, either as a STRIKE or as a GUARD, against enemies who telegraph their next move. Every game mechanic runs on a hand-written C++17 data structure in `backend/dsa/`, with zero STL containers in the core engine. The React frontend has no game logic: it sends player actions over HTTP, plays back ordered scoring events, drives a GLSL vortex shader from backend intensity values, and opens a live DSA X-Ray drawer to inspect the running C++ structures.

## Engineering constraints

[`backend/check.sh`](backend/check.sh) enforces the project rules from [`CONSTRAINTS.md`](CONSTRAINTS.md) on every backend change:

| Constraint | Enforcement |
|---|---|
| Zero STL containers | `backend/dsa/` and `backend/game/` ban `vector`, `list`, `forward_list`, `stack`, `queue`, `priority_queue`, `set`, `map`, `unordered_map`, `unordered_set`, `deque`, `<algorithm>`, and smart pointers (`<memory>`). Containers manage heap memory with `new`/`delete` and implement the Rule of Three (destructor, copy constructor, copy assignment, or `= delete`). |
| Comment-free core | `backend/dsa/` and `backend/game/` contain no `//` or `/*` comments. |
| Strict server boundary | Only [`backend/server/main.cpp`](backend/server/main.cpp) includes vendored `cpp-httplib` and `nlohmann/json`. It handles HTTP routing, CORS, a request mutex, and JSON serialization with no game rules or DSA code inside. |
| Zero JS game logic | The React client never calculates hand types, scores, or legal moves. Every gameplay endpoint returns `{ ok, state, events, telemetry }`. |
| Clean builds & tests | `test_dsa.exe`, `test_game.exe` and `stackbreaker_server.exe` compile with zero warnings under `g++ -std=c++17 -Wall -Wextra -O2`. The DSA suite runs 342 assertions; the engine suite drives seeded runs through every mechanic (2,100+ checks). |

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

When a player selects cards, `POST /api/hand/preview` returns the detected hand and the exact STRIKE damage and GUARD shield without changing state. When they commit (`POST /api/hand/play` with a `stance`), `GameEngine` looks up the hand rule in its separate-chaining `HashTable`, evaluates card chips and left-to-right `DoublyLinkedList` relics, builds the full mathematical expression string, converts it to postfix and prefix via `ArrayStack`, verifies that stack evaluation matches the incremental score, applies the stance and suit bonuses, runs the enemy's telegraphed intent, records the hand in `MaxHeap` and `MinHeap`, and returns an ordered `events` array. The frontend steps through each event sequentially, animating the card or relic at `sourceIndex`, pulsing the WebGL shader with `shaderIntensity`, and triggering procedural audio tones.

## Custom data structures

All 14 data structures and algorithm modules live as header-only C++17 implementations in [`backend/dsa/`](backend/dsa/):

| Header | Structure / Algorithm | Gameplay & Telemetry Role |
|---|---|---|
| [`DynamicArray.h`](backend/dsa/DynamicArray.h) | Resizable contiguous array | Active 8-card hand, relic catalog, dungeon room/edge lists, event log, sort benchmark buffers |
| [`SinglyLinkedList.h`](backend/dsa/SinglyLinkedList.h) | Singly linked list | Persistent master deck that survives rooms and acts (drafts and shop cards `insertTail`, prunes `removeById`, enemies inject Glitch curses), plus each fight's shuffled draw pile |
| [`DoublyLinkedList.h`](backend/dsa/DoublyLinkedList.h) | Doubly linked list | Relic chain (1 random starter, max 6, 18 in the pool) evaluated left to right; pointer-link swaps change scoring math |
| [`CircularLinkedList.h`](backend/dsa/CircularLinkedList.h) | Circular linked list | Elite (3) and Boss (4) debuff wheels that advance after every enemy turn |
| [`ArrayStack.h`](backend/dsa/ArrayStack.h) | Array-backed stack | Infix-to-postfix/prefix conversion and stack evaluation that audits every hand score |
| [`LinkedStack.h`](backend/dsa/LinkedStack.h) | Node-backed LIFO stack | 3-slot Hold Stack (push a card to save it for a later turn, pop it back) and the combat discard pile |
| [`CircularQueue.h`](backend/dsa/CircularQueue.h) | Fixed-ring FIFO queue | 4-slot seeded shop stock that dequeues purchased items and enqueues restocks |
| [`PriorityQueue.h`](backend/dsa/PriorityQueue.h) | Priority queue | Every enemy's intent scheduler: the peeked intent is telegraphed, then run and re-queued at the lowest priority |
| [`BinarySearchTree.h`](backend/dsa/BinarySearchTree.h) | Binary search tree | Item Codex (traversals, min/max cost) and the relic pool for post-combat reward drafts |
| [`AVLTree.h`](backend/dsa/AVLTree.h) | Self-balancing AVL tree | Run leaderboard tracking node heights, balance factors, and `LL`/`RR`/`LR`/`RL` rotation counts |
| [`Heap.h`](backend/dsa/Heap.h) | Binary `MaxHeap` & `MinHeap` | Best and worst hands of the run; the MaxHeap peak tiers reward-draft relic quality |
| [`Graph.h`](backend/dsa/Graph.h) | Directed adjacency graph | Seeded 6-layer DAG per act: DFS reachability, BFS shortest route, BFS-derived detour lanes, and a DAG DP that guarantees every route has at least 2 fights |
| [`HashTable.h`](backend/dsa/HashTable.h) | Separate-chaining hash table | 11-bucket table storing all 9 poker hand rules (`HIGH_CARD` to `STRAIGHT_FLUSH`) with collision chains |
| [`Sorting.h`](backend/dsa/Sorting.h) | 5 instrumented sorts | Bubble, Insertion, Selection, Merge, and Quick sort for hand ordering and live timing benchmarks |

### Why relic ordering matters

Relics live in a `DoublyLinkedList` and execute from head to tail on the running hand power. Additive relics (`Whetstone`, suit relics) placed before a multiplier (`Twin Mirror` x2, `Triple Crown` x3) get multiplied; placed after, they do not. Dragging a relic in the shelf calls `POST /api/relic/swap`, updating the doubly linked list on the server and emitting a `RELIC_SWAP` event. The live preview shows the new STRIKE number immediately.

## Gameplay loop

1. A run is 3 acts. Each act is a fresh seeded map (Combat, Elite, Shop, Campfire, Mystery Event, Treasure, Act Boss). You start with 60 HP, 12 gold and 1 random modest relic.
2. Each fight shuffles your persistent deck and deals 8 cards. Select 1 to 5 cards and the C++ preview shows the poker hand, STRIKE damage and GUARD shield. Then choose:
   - **STRIKE**: deal the evaluated power as damage (armor absorbs first).
   - **GUARD**: gain 1.2 x sqrt(power) Shield and deal 35% counter-damage. Shield resets each turn.
   - Suit bonuses on played cards: Spades +8 damage, Clubs +5 Shield, Hearts +1 HP, Diamonds +1 gold (capped per fight).
3. The enemy then runs its telegraphed intent (Attack, Armor, Glitch curse, Drain, Siphon, Shatter or Wheel Spin) and gains Enrage: its intents grow every turn, so slow turtling loses. Elites and Bosses also spin a debuff wheel that zeroes chips on a suit, face cards or odd ranks.
4. Push up to 3 cards onto the Hold Stack to save them for a later turn (your hand stays one short until the next draw); pop the top card back when you need it.
5. Wins open a reward draft: gold plus 1 of 3 enhanced cards (Reinforced, Foil, Vampiric) or relics, or skip for bonus gold and HP. Campfires heal 30% or prune a card; shops sell relics, cards and services and prune for 5 gold.
6. Enemy HP, damage and armor scale sharply per act. A simulated optimal-hand bot with no strategy dies in Act 1 about 4% of the time, in Act 2 about 30%, and wins about a third of runs.
7. After victory or defeat, submit the run score to the `AVLTree` leaderboard. The tree starts with 5 seeded entries; saving a score of `100` triggers a root `LL` rotation.

## DSA X-Ray Inspector

Clicking the X-Ray button in the top bar slides open [`XRayDrawer.jsx`](frontend/src/components/XRayDrawer.jsx) on the right side while keeping the game interactive on the left. Five tabs visualize the live `telemetry` payload returned on every action:

| Tab | What it inspects |
|---|---|
| Stack | Full infix, postfix, and prefix expressions for the last hand, step-by-step stack traces, and incremental score parity check |
| Linked | Doubly linked relic nodes (`prevIndex`/`nextIndex`), the Elite/Boss debuff wheel, the persistent master deck chain, the Hold Stack, draw pile size, and discard stack top 5 |
| Trees | Interactive AVL leaderboard tree with node heights, balance factors, rotation counters (`LL`/`RR`/`LR`/`RL`), plus `MaxHeap` and `MinHeap` hand arrays |
| Graph & Hash | The act's DAG with live DFS traversal order and BFS shortest path to the boss, alongside all 11 hash buckets showing collision chains |
| Sort Lab | Last in-combat hand sort telemetry plus an on-demand C++ benchmark running Bubble, Insertion, Selection, Merge, and Quick sort on 1 to 10,000 elements |

## Client presentation

[`VortexBackground.jsx`](frontend/src/components/VortexBackground.jsx) runs a custom GLSL fragment shader in React Three Fiber whose swirl speed and heat react to `events[].shaderIntensity`. Shader uniforms read from a mutable React ref so frames update at GPU speed with zero React re-renders.

[`audio/synth.js`](frontend/src/audio/synth.js) synthesizes pitch-escalating combo tones, card snaps, and button clicks directly through the Web Audio API without external audio files. The interface also includes fanned Framer Motion card transitions, a mute toggle, toggleable CRT scanlines, and an offline backend status indicator.

## API reference

The C++ server listens on `http://127.0.0.1:8080` with open CORS for local Vite development.

<details>
<summary>View all 20 HTTP endpoints</summary>

| Method & Path | Body / Query | Allowed Phase | Purpose |
|---|---|---|---|
| `GET /api/health` | none | Always | Liveness check (`{"ok":true,"service":"stackbreaker","port":8080}`) |
| `POST /api/game/new` | `{ "playerName": "Ada", "seed": 42 }` | Always | Starts a new run (`seed` optional for deterministic shuffles) |
| `GET /api/game/state` | none | Always | Returns current `state`, empty `events`, and live `telemetry` |
| `POST /api/map/move` | `{ "nodeId": 1 }` | `MAP`, `SHOP` | Moves to an adjacent node in `state.availableMoves` |
| `POST /api/hand/sort` | `{ "by": "rank"\|"suit", "algo": "merge"\|"quick" }` | `COMBAT` | Sorts hand and populates `telemetry.sort` |
| `POST /api/hand/preview` | `{ "indices": [0,1] }` | `COMBAT` | Read-only: detected hand, STRIKE damage, GUARD shield and counter, suit bonuses |
| `POST /api/hand/play` | `{ "indices": [0,1,2,3,4], "stance": "STRIKE"\|"GUARD" }` | `COMBAT` | Plays 1 to 5 cards, resolves the stance and the enemy turn, emits ordered events |
| `POST /api/hand/hold/push` | `{ "index": 0 }` | `COMBAT` | Pushes a hand card onto the 3-slot Hold Stack |
| `POST /api/hand/hold/pop` | `{}` | `COMBAT` | Pops the Hold Stack's top card back into the hand |
| `POST /api/hand/discard` | `{ "indices": [1,4] }` | `COMBAT` | Discards 1 to 5 cards and redraws to the hand limit |
| `POST /api/relic/swap` | `{ "indexA": 0, "indexB": 1 }` | Active run | Swaps two relics in the doubly linked list |
| `POST /api/shop/buy` | `{ "slot": 0 }` | `SHOP` | Buys a queued shop item and appends a restock |
| `POST /api/shop/prune` | `{ "cardId": 12 }` | `SHOP` | Removes a card from the persistent deck for 5 gold |
| `POST /api/reward/claim` | `{ "choice": 0 }` or `{ "skip": true }` | `REWARD` | Claims a drafted card or relic, or skips for gold and HP |
| `POST /api/campfire/action` | `{ "action": "REST" }` or `{ "action": "PRUNE", "cardId": 12 }` | `CAMPFIRE` | Heals 30% or prunes a card |
| `POST /api/event/choose` | `{ "choice": 0 }` | `EVENT` | Resolves a Mystery Event choice |
| `POST /api/event/leave` | `{}` | `EVENT` | Returns to the map |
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

This checks the zero-STL and comment-free rules, compiles `backend/test_dsa.exe`, `backend/test_game.exe` and `backend/stackbreaker_server.exe` with `-Wall -Wextra -O2`, and runs both test suites. Stop a running server first: Windows locks its `.exe`, which makes the server build stage fail.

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
│   ├── tests/            # test_dsa.cpp (342 assertions), test_game.cpp (engine suite)
│   ├── third_party/      # Vendored httplib.h and json.hpp
│   └── check.sh          # Zero-STL, comment-free, warning-free build, and test gate
├── frontend/
│   └── src/
│       ├── api/          # HTTP client and typed ApiError wrapper
│       ├── audio/        # Procedural Web Audio synthesizer
│       └── components/   # CombatArena, DungeonMap, Reward/Campfire/Event screens, ShopModal, XRayDrawer + 5 xray/ tabs
├── CONSTRAINTS.md        # Non-negotiable engineering bar
├── HANDOFF.md            # Full API contract, event schema, and sample payloads
└── dev.ps1               # Windows launcher for backend + Vite dev server
```
