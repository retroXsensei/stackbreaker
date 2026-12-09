# STACKBREAKER Handoff: Phase 2 Backend, Ready for Phases 3 and 4

For: Antigravity (`agy`) building the React + Framer Motion + WebGL client.
From: Claude Code, 2026-12-09.

You can build the frontend from this file alone. You do not need to read the backend C++.

## 1. Status

| Item | Result |
|------|--------|
| `bash backend/check.sh` | All stages pass: zero-STL, comment-free, DSA test build (0 warnings), server build (0 warnings), 337/337 tests |
| Live smoke test | All 11 endpoints called with curl and a scripted client: 72/72 checks pass, including every 400 path |
| Files added | `backend/game/Models.h`, `backend/game/GameEngine.h`, `backend/game/GameEngine.cpp`, `backend/server/main.cpp` |
| Gate change | `backend/check.sh` now also builds `backend/stackbreaker_server.exe` and fails on any warning |

## 2. Start the backend

Run from the repo root (`D:\Workspace\dsa-project`) in Git Bash with MinGW g++ on PATH:

```bash
bash backend/check.sh
./backend/stackbreaker_server.exe
```

- `check.sh` builds the server. To build it alone, run `g++ -std=c++17 -Wall -Wextra -O2 -Ibackend backend/server/main.cpp backend/game/GameEngine.cpp -lws2_32 -o backend/stackbreaker_server.exe`.
- The server listens on `http://127.0.0.1:8080` and prints `STACKBREAKER server listening on http://127.0.0.1:8080`.
- Liveness check: `curl http://127.0.0.1:8080/api/health` returns `{"ok":true,"service":"stackbreaker","port":8080}`.
- To stop it, press Ctrl+C in its terminal, or run `taskkill //F //IM stackbreaker_server.exe`. A plain `taskkill` without `/F` does not stop it.
- CORS is open (`Access-Control-Allow-Origin: *`), and OPTIONS preflight returns 204. A Vite dev server on any port can call it directly.

Things to know:

- The server holds **one in-memory game** for the whole process. `POST /api/game/new` replaces it. A restart wipes everything, including leaderboard entries saved after startup.
- Requests are serialized by a mutex, so the client cannot race itself.
- Unknown routes return 404 with an **empty body**. Only the routes below return JSON.

## 3. Response contract

### Success (HTTP 200)

```json
{ "ok": true, "state": { }, "events": [ ], "telemetry": { } }
```

- Every gameplay endpoint returns this exact shape, including `GET /api/game/state`.
- `state` and `telemetry` always carry every key listed in sections 5 and 7.
- Keys that do not apply are `null` or an empty array. They are never missing.
- `events` lists only what happened in **this** request, in play order. `GET /api/game/state` always returns `events: []`.

### Error (HTTP 400, or 500 for an unexpected server fault)

```json
{ "ok": false, "code": "INVALID_INDEX", "error": "Index 99 is out of range for a hand of 8 cards." }
```

- `error` is human-readable text you can show as-is.
- Branch on `code`, never on `error` text.
- A failed request changes nothing on the server.

| code | Meaning |
|------|---------|
| `INVALID_JSON` | Body is not a JSON object |
| `INVALID_FIELD` | Field is missing or has the wrong type (for example a string where an integer is expected, or a missing `mode` query parameter) |
| `NO_GAME` | No run started yet. Call `POST /api/game/new` |
| `INVALID_PHASE` | Action not allowed in the current `state.phase` |
| `INVALID_INDEX` | Hand or relic index out of range, or `indexA == indexB` |
| `DUPLICATE_INDEX` | Same hand index sent twice |
| `INVALID_INDICES` | `indices` holds fewer than 1 or more than 5 entries |
| `INVALID_NODE` / `NOT_ADJACENT` | `nodeId` does not exist, or is not a direct child of the current node |
| `INVALID_SORT_KEY` / `INVALID_SORT_ALGO` | `by` is not `rank` or `suit`; `algo` is not `merge` or `quick` |
| `NOT_IN_SHOP` / `INVALID_SLOT` / `INSUFFICIENT_GOLD` / `RELIC_SLOTS_FULL` | Shop failures |
| `NO_DISCARDS` | No discards left this combat |
| `INVALID_NAME` | `playerName` is empty or longer than 24 characters |
| `INVALID_SCORE` | Score is outside `[0, 1000000000]` |
| `INVALID_MODE` | Codex mode is not `inorder`, `preorder` or `postorder` |
| `INVALID_SIZE` | Benchmark size is outside `[1, 10000]` |
| `INTERNAL_ERROR` | HTTP 500. Should not happen; report it |

## 4. Endpoints

All bodies are JSON with `Content-Type: application/json`.

| Method and path | Body | Allowed when | Effect |
|---|---|---|---|
| `POST /api/game/new` | `{ "playerName": "Ada", "seed": 42 }`. `seed` is an optional integer; the same seed gives the same deck shuffles | Always | New run: phase `MAP`, node 0, 8 gold, 3 starting relics |
| `GET /api/game/state` | none | Always (phase `NO_GAME` before the first run) | Read-only snapshot |
| `POST /api/map/move` | `{ "nodeId": 1 }` | Phase `MAP` or `SHOP`, and `nodeId` is in `state.availableMoves` | Enters the node. COMBAT, ELITE and BOSS start a fight. SHOP opens the shop |
| `POST /api/hand/sort` | `{ "by": "rank", "algo": "merge" }` (`by`: `rank` or `suit`; `algo`: `merge` or `quick`) | Phase `COMBAT` | Re-orders `state.hand` and fills `telemetry.sort` |
| `POST /api/hand/play` | `{ "indices": [0,1,2,3,4] }`: 1 to 5 unique indices into `state.hand` | Phase `COMBAT` | Scores the hand and emits the scoring animation events |
| `POST /api/hand/discard` | `{ "indices": [1,4] }`: 1 to 5 unique indices | Phase `COMBAT` and `combat.discardsLeft > 0` | Discards and redraws to 8 |
| `POST /api/relic/swap` | `{ "indexA": 0, "indexB": 1 }` | Any phase except `NO_GAME` | Swaps two relics. Order changes the score math |
| `POST /api/shop/buy` | `{ "slot": 0 }`: index into `state.shop.items` | Phase `SHOP` | Buys the item, removes it from the queue and appends a restock |
| `POST /api/leaderboard/save` | `{ "playerName": "Ada", "score": 1200 }` | Always | Inserts into the AVL leaderboard |
| `GET /api/codex/traverse?mode=inorder` | none (`mode`: `inorder`, `preorder` or `postorder`) | Always | Fills `telemetry.codex` |
| `POST /api/xray/benchmark` | `{ "size": 2000 }`: integer in `[1, 10000]` | Always | Times 5 sorts and fills `telemetry.benchmark` |

## 5. `state` schema

```ts
type Phase = "NO_GAME" | "MAP" | "COMBAT" | "SHOP" | "VICTORY" | "GAME_OVER";
type Suit = "SPADES" | "HEARTS" | "DIAMONDS" | "CLUBS";

interface Card { id: number; rank: number; rankLabel: string; suit: Suit; label: string; chips: number }
// rank 2..14 (14 = Ace). label like "10H", "QS". chips is the card's score value: 2-10 face value, J/Q/K = 10, A = 11.
// id 0..51 is stable for one physical card. Use it as the React key and Framer Motion layoutId.

interface Relic { id: number; name: string; effect: RelicEffect; value: number; suit: Suit | null; cost: number; description: string }
type RelicEffect = "ADD_CHIPS" | "X_MULT" | "ADD_SCORE" | "SUIT_CHIPS" | "ADD_MULT" | "SMALL_HAND_X" | "HELD_CHIPS";

interface ShopItem { id: number; kind: "RELIC" | "EXTRA_HAND" | "EXTRA_DISCARD"; name: string; cost: number; relicId: number | null; description: string }
interface Debuff { id: number; name: string; description: string; suit: Suit | null; faces: boolean }
interface Intent { id: number; name: string; effect: "FORTIFY" | "DRAIN" | "SIPHON" | "SHATTER"; description: string; value: number }
interface PlayedHand { id: number; handName: HandName; score: number; cards: string }   // cards like "7D 10H 10D 10C QH"

interface State {
  runId: number;              // increments on every /game/new
  playerName: string;
  phase: Phase;
  gold: number;
  runScore: number;           // sum of round scores of finished fights
  currentNodeId: number;      // -1 before the first run
  availableMoves: number[];   // legal nodeIds for /map/move; [] outside MAP/SHOP
  combat: null | {
    nodeId: number; nodeType: "COMBAT" | "ELITE" | "BOSS"; isBoss: boolean;
    targetScore: number; roundScore: number;
    handsLeft: number; discardsLeft: number; round: number;
    activeDebuff: Debuff | null;   // boss only: the debuff that applies to the NEXT hand
    nextIntent: Intent | null;     // boss only: what the boss does after your next hand (telegraph this)
  };
  hand: Card[];               // up to 8; indices into this array are what /hand/play and /hand/discard take
  handLimit: 8;
  deckCount: number;
  discardCount: number;
  discardTop: Card[];         // top 5 of the discard stack, newest first
  relics: Relic[];            // left-to-right scoring order
  relicLimit: 6;
  bonusHands: number;         // permanent +hands bought in the shop
  bonusDiscards: number;
  shop: { isOpen: boolean; items: ShopItem[] };   // items stay listed while closed; only buy when isOpen
  lastHand: PlayedHand | null;
}
```

## 6. Events and shader semantics

```ts
interface GameEvent {
  seq: number;              // 0-based play order within this response
  type: EventType;
  op: "BASE" | "ADD_CHIPS" | "ADD_MULT" | "X_MULT" | "ADD_SCORE" | "NONE";
  sourceIndex: number;      // what to highlight (see table); -1 = none
  targetIndex: number;      // only RELIC_SWAP uses it; otherwise -1
  label: string;            // display text: hand name, card label, relic name, node label
  deltaChips: number;
  deltaMult: number;        // ADD_MULT: +N. X_MULT: the factor (3 means x3)
  deltaScore: number;       // score this step added (negative for a purchase cost or a boss Siphon)
  runningScore: number;     // the hand score after this step: animate the counter to this value
  shaderIntensity: number;  // 0.0 to 1.0, always clamped
}
```

| type | Emitted by | sourceIndex points at | shaderIntensity |
|---|---|---|---|
| `GAME_STARTED` | new | node 0 | 0.20 |
| `MOVE` | move | node id | 0.10 |
| `ENTER_COMBAT` / `ENTER_ELITE` / `ENTER_BOSS` | move | node id | 0.30 / 0.45 / 0.70 |
| `ENTER_SHOP` | move | node id | 0.25 |
| `DRAW` | move, play, discard, boss Shatter | -1 (label `"N cards"`) | 0.10 |
| `HAND_SORTED` | sort | -1 | 0.10 |
| `HAND` | play, first event | -1 (label = hand name) | 0.25 |
| `CARD` | play, one per scoring card | **original hand index** of the card | **0.15** |
| `CARD_DEBUFFED` | play, boss fights | original hand index | 0.05 |
| `RELIC` with op `ADD_CHIPS` or `ADD_SCORE` | play | relic index in `state.relics` | 0.30 |
| `RELIC` with op `ADD_MULT` or `X_MULT` | play | relic index | **0.50** |
| `RELIC_IDLE` | play: relic checked but its condition failed | relic index | 0.00 |
| `SCORE` | play: final hand total in `deltaScore` and `runningScore` | -1 | 0.15 to 0.50 for scores up to 300; **0.85 to 1.00 for combos over 300** (reaches 1.0 at 3000) |
| `BLIND_CLEARED` | play: target reached | node id | 0.70 |
| `BOSS_DEFEATED` | play: boss target reached | node id | **1.00** |
| `REWARD` | after a clear | node id (label `"+N gold"`) | 0.20 |
| `BOSS_INTENT` | play, boss fight not yet won | intent id | 0.60 |
| `DEBUFF_ROTATE` | play, boss fight not yet won | new debuff id | 0.35 |
| `GAME_OVER` | play: out of hands | node id | 0.90 |
| `DISCARD` | discard, one per card | original hand index | 0.10 |
| `RELIC_SWAP` | swap | `indexA`; `targetIndex` = `indexB` | 0.20 |
| `PURCHASE` / `RESTOCK` | buy | shop slot / new item's slot | 0.35 / 0.10 |
| `LEADERBOARD_INSERT` | save (label = `lastRotation`) | entry id | 0.40, or 0.75 when a rotation happened |
| `CODEX_TRAVERSE` | codex | -1 | 0.05 |
| `SORT_BENCHMARK` | benchmark, one per algorithm | 0 to 4 | 0.10 to 0.50, scaled by time relative to the slowest algorithm |

Playback guidance:

- Play events in `seq` order.
- Drive the WebGL surge uniform from `shaderIntensity`.
- Tween the score counter to `runningScore`.
- `CARD` events use **pre-play hand indices**. `state.hand` in the same response is already the post-play hand, so snapshot the old hand before you send `/hand/play`.

## 7. `telemetry` schema (the X-Ray panels)

All 12 keys are always present.

```ts
interface Telemetry {
  expressionTrace: {
    available: boolean;              // false until the first hand of the run
    infix: string; postfix: string; prefix: string;
    valid: boolean; result: number; prefixResult: number;
    incrementalScore: number; matchesIncremental: boolean;   // stack result === step-by-step event math
    postfixSteps: TraceStep[]; prefixSteps: TraceStep[]; evaluationSteps: TraceStep[];
  };
  relicList: { size: number; headIndex: number; tailIndex: number;
               links: { index: number; prevIndex: number; nextIndex: number; relic: Relic }[] };  // -1 = null pointer
  bossWheel: { active: boolean; current: Debuff | null; wheel: Debuff[] };   // wheel[0] is the active debuff
  priorityIntents: { priority: number; intent: Intent }[];                   // highest priority first; [0] runs next
  mapGraph: {
    nodes: { id: number; type: "START" | "COMBAT" | "SHOP" | "ELITE" | "BOSS"; label: string; layer: number; reachableToBoss: boolean }[];
    edges: { from: number; to: number }[];     // directed
    currentNodeId: number; bossNodeId: number; visitedPath: number[];
    dfsReachable: boolean; dfsOrder: number[];
    bfsFound: boolean; bfsShortestPath: number[]; bfsVisitOrder: number[];   // recomputed from the current node every response
  };
  avlTree: {
    size: number; height: number; lastRotation: "NONE" | "LL" | "RR" | "LR" | "RL";
    rotationCounts: { LL: number; RR: number; LR: number; RL: number };
    rootIndex: number;                          // 0, or -1 when empty
    nodes: { index: number; id: number; name: string; score: number; height: number; balanceFactor: number;
             depth: number; leftIndex: number; rightIndex: number }[];   // child pointers index into nodes; -1 = none
    ranking: { rank: number; id: number; name: string; score: number }[];   // top 10, highest first
  };
  hashTable: { bucketCount: 11; size: 9; collisionCount: number;
               buckets: { bucket: number; chainLength: number;
                          entries: { key: HandName; chainPosition: number; chips: number; mult: number; timesPlayed: number }[] }[] };
  maxHeap: HeapView;   // best hands this run
  minHeap: HeapView;   // worst hands this run
  sort: SortReport | null;                              // set only by /hand/sort
  codex: null | { mode: string; size: number; entries: CodexEntry[]; minCost: CodexEntry; maxCost: CodexEntry };   // set only by /codex/traverse
  benchmark: null | { size: number; results: SortReport[] };                                                     // set only by /xray/benchmark
}
interface TraceStep { step: number; token: string; action: string; stack: string }   // stack like "[30, 7]"
interface HeapView { order: "max" | "min"; size: number; isValid: boolean; root: PlayedHand | null; items: PlayedHand[] }  // items in heap-array order
interface SortReport { algo: string; by: string; size: number; comparisons: number; swaps: number; durationMs: number; sorted: boolean; midSplitCount: number }
interface CodexEntry { id: number; name: string; kind: "RELIC" | "CONSUMABLE"; cost: number; description: string }
type HandName = "HIGH_CARD" | "PAIR" | "TWO_PAIR" | "THREE_OF_A_KIND" | "STRAIGHT" | "FLUSH" | "FULL_HOUSE" | "FOUR_OF_A_KIND" | "STRAIGHT_FLUSH";
```

## 8. Game rules the UI must show

The backend owns every rule. The list below is for labels and tooltips only; never re-compute any of it in JS.

### Floor map

```
0 Gate (START) -> 1 Rat Alley (COMBAT), 2 Night Market (SHOP)
1 -> 3 Iron Warden (ELITE), 4 Ash Docks (COMBAT)
2 -> 4, 5 Curio Stall (SHOP)
3, 4, 5 -> 6 The Stack Tyrant (BOSS)
```

### Fights

| Node type | Target score | Hands | Discards | Gold on clear |
|---|---|---|---|---|
| COMBAT | 300 | 4 + bonusHands | 3 + bonusDiscards | 6 + hands left |
| ELITE | 600 | same | same | 10 + hands left |
| BOSS | 1000 | same | same | 25 + hands left |

- Each fight shuffles a fresh 52-card deck and deals 8.
- Reaching the target ends the fight. The phase returns to `MAP`, or to `VICTORY` after the boss.
- Running out of hands sets the phase to `GAME_OVER`.

### Hand values (chips x mult)

| Hand | Value |
|---|---|
| High card | 5x1 |
| Pair | 10x2 |
| Two pair | 20x2 |
| Three of a kind | 30x3 |
| Straight | 30x4 |
| Flush | 35x4 |
| Full house | 40x4 |
| Four of a kind | 60x7 |
| Straight flush | 100x8 |

Every played card adds its chips.

### Relics

- Relics apply to the running score, left to right.
- Order matters: in the sample, `Whetstone` (+40 chips) **before** `Triple Crown` (x3) scores **1143**. The same hand with `Triple Crown` first scores 903.
- Starting relics: `Triple Crown`, `Whetstone`, `Ember Heart`. A swap of 0 and 1 is the tutorial moment.

### Boss

- Before each hand, `combat.activeDebuff` zeroes the chips of matching cards. Those cards produce `CARD_DEBUFFED` events.
- After each hand that does not win, the boss runs `combat.nextIntent`, then the debuff wheel rotates.
- Intents cycle in the order Fortify, Drain, Siphon, Shatter.

### Shop

- The shop always shows 4 items.
- Buying one removes it and appends a new item at the end.
- Relics are capped at 6.

### Leaderboard

- The leaderboard is seeded with ARIA 500, BRAM 300, CYRA 800, DUNE 200 and ECHO 400.
- Saving a score of 100 triggers an `LL` rotation at the root, which makes a good demo.

## 9. Sample payloads

These are real responses from the smoke run (`seed: 42`), cut down to one item per array.

### `POST /api/hand/play` `{"indices":[3,4,5,6,7]}`, events excerpt

```json
[
  {"seq":0,"type":"HAND","op":"BASE","sourceIndex":-1,"targetIndex":-1,"label":"THREE_OF_A_KIND","deltaChips":30,"deltaMult":3,"deltaScore":90,"runningScore":90,"shaderIntensity":0.25},
  {"seq":1,"type":"CARD","op":"ADD_CHIPS","sourceIndex":3,"targetIndex":-1,"label":"7D","deltaChips":7,"deltaMult":0,"deltaScore":21,"runningScore":111,"shaderIntensity":0.15},
  {"seq":6,"type":"RELIC","op":"ADD_CHIPS","sourceIndex":0,"targetIndex":-1,"label":"Whetstone","deltaChips":40,"deltaMult":0,"deltaScore":120,"runningScore":351,"shaderIntensity":0.3},
  {"seq":7,"type":"RELIC","op":"X_MULT","sourceIndex":1,"targetIndex":-1,"label":"Triple Crown","deltaChips":0,"deltaMult":3,"deltaScore":702,"runningScore":1053,"shaderIntensity":0.5},
  {"seq":8,"type":"RELIC","op":"ADD_CHIPS","sourceIndex":2,"targetIndex":-1,"label":"Ember Heart","deltaChips":30,"deltaMult":0,"deltaScore":90,"runningScore":1143,"shaderIntensity":0.3}
]
```

The response then continues with `SCORE` (1143, shaderIntensity about 0.897), `BLIND_CLEARED` and `REWARD`.

### `telemetry.expressionTrace` for the same hand

```json
{"available":true,"valid":true,"result":1143.0,"prefixResult":1143.0,"incrementalScore":1143,"matchesIncremental":true,
 "infix":"((((30 + 7 + 10 + 10 + 10 + 10) * 3 + 40 * 3) * 3) + 2 * 15 * 3)",
 "postfix":"30 7 + 10 + 10 + 10 + 10 + 3 * 40 3 * + 3 * 2 15 * 3 * +",
 "prefix":"+ * + * + + + + + 30 7 10 10 10 10 3 * 40 3 3 * * 2 15 3",
 "postfixSteps":[{"step":0,"token":"(","action":"push","stack":"[(]"}],
 "prefixSteps":[{"step":0,"token":")","action":"push","stack":"[)]"}],
 "evaluationSteps":[{"step":0,"token":"30","action":"push","stack":"[30]"}]}
```

### `state` after that hand

```json
{"runId":1,"playerName":"Tester","phase":"MAP","gold":17,"runScore":1143,"currentNodeId":1,"availableMoves":[3,4],
 "combat":null,"hand":[],"handLimit":8,"deckCount":0,"discardCount":5,
 "discardTop":[{"id":31,"rank":7,"rankLabel":"7","suit":"DIAMONDS","label":"7D","chips":7}],
 "relics":[{"id":1,"name":"Whetstone","effect":"ADD_CHIPS","value":40,"suit":null,"cost":5,"description":"+40 Chips, worth 40 x hand Mult at this point in the chain."}],
 "relicLimit":6,"bonusHands":0,"bonusDiscards":0,
 "shop":{"isOpen":false,"items":[{"id":1,"kind":"RELIC","name":"Twin Mirror","cost":7,"relicId":3,"description":"x2 to the running score."}]},
 "lastHand":{"id":1,"handName":"THREE_OF_A_KIND","score":1143,"cards":"7D 10H 10D 10C QH"}}
```

### Telemetry excerpts

```json
{"relicList":{"size":3,"headIndex":0,"tailIndex":2,"links":[{"index":0,"prevIndex":-1,"nextIndex":1,"relic":{"id":1,"name":"Whetstone"}}]},
 "mapGraph":{"currentNodeId":1,"bossNodeId":6,"visitedPath":[0,1],"dfsReachable":true,"dfsOrder":[1,3,6,4],
             "bfsFound":true,"bfsShortestPath":[1,3,6],"bfsVisitOrder":[1,3],
             "nodes":[{"id":0,"type":"START","label":"Gate","layer":0,"reachableToBoss":true}],"edges":[{"from":0,"to":1}]},
 "avlTree":{"size":5,"height":3,"lastRotation":"NONE","rotationCounts":{"LL":0,"RR":0,"LR":0,"RL":0},"rootIndex":0,
            "nodes":[{"index":0,"id":1,"name":"ARIA","score":500,"height":3,"balanceFactor":1,"depth":0,"leftIndex":1,"rightIndex":4}],
            "ranking":[{"rank":1,"id":3,"name":"CYRA","score":800}]},
 "hashTable":{"bucketCount":11,"size":9,"collisionCount":3,
              "buckets":[{"bucket":2,"chainLength":3,"entries":[{"key":"HIGH_CARD","chainPosition":0,"chips":5,"mult":1,"timesPlayed":0},
                                                               {"key":"STRAIGHT","chainPosition":1,"chips":30,"mult":4,"timesPlayed":0},
                                                               {"key":"FOUR_OF_A_KIND","chainPosition":2,"chips":60,"mult":7,"timesPlayed":0}]}]},
 "maxHeap":{"order":"max","size":1,"isValid":true,"root":{"id":1,"handName":"THREE_OF_A_KIND","score":1143,"cards":"7D 10H 10D 10C QH"},"items":[]},
 "bossWheel":{"active":true,"current":{"id":1,"name":"Frozen Hearts","description":"Hearts score 0 Chips this hand.","suit":"HEARTS","faces":false},"wheel":[]},
 "priorityIntents":[{"priority":4,"intent":{"id":1,"name":"Fortify","effect":"FORTIFY","description":"Boss raises the target score by 150.","value":150}}],
 "sort":{"algo":"merge","by":"rank","size":8,"comparisons":16,"swaps":24,"durationMs":0.0007,"sorted":true,"midSplitCount":7},
 "codex":{"mode":"inorder","size":12,"entries":[{"id":102,"name":"Extra Discard","kind":"CONSUMABLE","cost":3,"description":"+1 discard in every combat for the rest of the run."}],
          "minCost":{"id":102,"name":"Extra Discard","cost":3},"maxCost":{"id":2,"name":"Triple Crown","cost":9}},
 "benchmark":{"size":2000,"results":[{"algo":"bubble","by":"rank","size":2000,"comparisons":1997460,"swaps":1008491,"durationMs":4.15,"sorted":true,"midSplitCount":0}]}}
```

Hash buckets 0 to 10 currently have chain lengths `[1,0,3,0,0,0,0,1,1,2,1]`, which gives 3 collisions. Draw buckets with `chainLength > 1` as collision chains.

Benchmark at size 2000 on this machine:

| Algorithm | Time |
|---|---|
| bubble | 4.15 ms |
| insertion | 0.47 ms |
| selection | 5.87 ms |
| merge | 0.11 ms |
| quick | 0.09 ms |

### Error example

```json
{"ok":false,"code":"INVALID_INDEX","error":"Index 99 is out of range for a hand of 8 cards."}
```

## 10. Suggested client flow

1. On boot, call `GET /api/game/state`. If `phase === "NO_GAME"`, show the title screen and then call `POST /api/game/new`.
2. Map screen: draw `telemetry.mapGraph`. Enable only `state.availableMoves`. Highlight `bfsShortestPath`.
3. Combat:
   - Before `/hand/play`, snapshot `state.hand`.
   - Then play `events` in order, using `sourceIndex` to pick the card or relic to animate.
   - Animate the score counter to `runningScore` and drive the shader from `shaderIntensity`.
   - Telegraph `combat.nextIntent` and `combat.activeDebuff`.
4. Relic bar: drag-to-reorder calls `/relic/swap`. Re-render from `state.relics` and do not mutate it locally.
5. Shop: render `state.shop.items` when `state.shop.isOpen` is true.
6. X-Ray drawer: one panel per telemetry key. `sort`, `codex` and `benchmark` are `null` unless that request set them, so cache the last non-null value client-side if a panel should keep showing it.
7. On `VICTORY` or `GAME_OVER`, offer `/leaderboard/save` with `state.runScore` and show `telemetry.avlTree`.

## 11. Constraints to keep (from `CONSTRAINTS.md`)

- Zero game logic in JS. Never compute scores, legal moves or hand types client-side.
- Do not edit anything in `backend/`. If you need a new field, ask in a handoff note; additions will stay backward-compatible.
- Never open or edit `backend/third_party/`.
