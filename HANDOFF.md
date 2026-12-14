# STACKBREAKER Handoff: Tactical Poker-Battler (Option 1)

From: Claude Code, 2026-12-11. Supersedes the Phase 2 handoff of 2026-12-09.

STACKBREAKER is now a 3-act tactical poker-battler. You build poker hands Balatro-style and spend their power Slay-the-Spire-style, as a STRIKE or a GUARD, against enemies that telegraph intents from a `PriorityQueue`. Every rule lives in C++ (`backend/game/`). The React client renders state and plays events.

## 1. Status

| Check | Result |
|---|---|
| `bash backend/check.sh` | All 7 stages pass: zero-STL, comment-free, DSA build (0 warnings), server build (0 warnings), 356/356 DSA assertions, engine test build (0 warnings), engine suite 0 failures (about 2,400 checks, including 15,000 generated maps and the 200-seed Act I bot simulation; the count varies because some checks run per turn of seeded runs) |
| `npm run build` (frontend) | Passes. Only the pre-existing Three.js chunk-size warning |
| Live browser playthroughs | Scripted Chromium runs on seeds 7, 11 and 23 through the real UI: map moves, STRIKE/GUARD, live preview, Hold push/pop, shop prune, reward drafts, campfire, events, act transitions, all three bosses, victory and game-over. 0 console errors, 0 page errors, 0 preview/selection mismatches |
| X-Ray drawer | All 5 tabs open and render during combat; Linked tab shows the master deck chain and the Hold Stack |

## 2. What changed

### Backend (`backend/game/`, `backend/dsa/Graph.h`, `backend/server/main.cpp`)

- **Combat**: player HP 45/45, 3 discards per combat (no refill; the shop's Expanded Discard adds more), Shield that resets every turn, enemies with HP, armor, archetypes (BRUISER, SENTINEL, CORRUPTOR, VAMPIRE, TYRANT), and a telegraphed intent from `PriorityQueue`.
- **Stances**: `POST /api/hand/play` takes `stance: "STRIKE" | "GUARD"`. `POST /api/hand/preview` returns the exact numbers without changing state.
- **Enrage** (new this session): after every enemy turn its damaging intents gain `+act` and its armor intents gain `+5*act`. Intent descriptions are rebuilt from live values, so the telegraph is always accurate. This is what makes slow turtling lose.
- **Wheel Spin intent** (new): Elites and Bosses can spin their debuff wheel an extra notch (`effect: "ROTATE"`).
- **Hold Stack** (`LinkedStack`, 3 slots): push no longer auto-draws a replacement (changed this session). Saving a card costs you a card this turn; your hand refills on the next draw.
- **Procedural maps** (rewritten this session): see section 8.
- **Combat simplification and balance pass** (2026-12-12): only the cards that form the poker hand score; GUARD is pure Shield; the four innate suit passives are gone (suit bonuses come only from relics); enemies attack in a fixed moderate → setup → spike rhythm; multiplier relics are kept out of normal-fight and Treasure drafts. Measured by a committed 200-seed bot simulation: see section 9.
- **Graph::clear()** in `backend/dsa/Graph.h`, now covered by DSA tests.
- **Engine test suite** `backend/tests/test_game.cpp`, wired into `check.sh` as a new stage. This tightens the gate; `CONSTRAINTS.md` records it.

### Frontend (`frontend/src/`)

- `App.jsx`: GUARD now actually sends `stance: "GUARD"` (it used to always play STRIKE). Live preview is fetched with a 90 ms debounce and an `AbortController`, and is only shown when it was computed for the exact current selection. Hold push/pop, reward, campfire, event and shop-prune handlers. HP, Act and Deck chips in the header. During playback the enemy HP bar drops on `ENEMY_HIT`, using the event's `runningScore`.
- New screens: `RewardScreen.jsx`, `CampfireScreen.jsx`, `EventScreen.jsx`, `DeckModal.jsx`, shared `MiniCard.jsx`.
- `ShopModal.jsx`: Card Removal service, CARD and HEAL_POTION items, card previews.
- `DungeonMap.jsx`: any number of layers and rows, Act header, icons for Campfire/Event/Treasure, red dotted ring on detour rooms, edges that skip a layer bow around the rooms they pass, BFS edges drawn on top.
- `CombatArena.jsx`: Enrage chip, Wheel Spin intent styling.
- `FannedHand.jsx`: the fan reserves its edge drop so it never covers the action dock.
- `PlayingCard.jsx`: cards in their exit animation are inert. Before this, clicking a card that was flying away toggled whatever card now held its old index.
- `xray/LinkedStructuresTab.jsx`: Master Deck (SinglyLinkedList) and Hold Stack (LinkedStack) panels; wheel copy now covers Elites.
- Descending rank sort, the resizable split pane and all 5 X-Ray tabs are unchanged and verified working.

## 3. Run it

```bash
bash backend/check.sh                 # stop any running server first: Windows locks the .exe
./backend/stackbreaker_server.exe     # http://127.0.0.1:8080
cd frontend && npm run dev            # http://localhost:5173
```

Or `.\dev.ps1` on PowerShell. The server holds one in-memory game; `POST /api/game/new` replaces it.

## 4. Response contract

Unchanged: every gameplay endpoint returns `{ ok, state, events, telemetry }`, and `events[].shaderIntensity` is clamped to `[0, 1]`. `POST /api/hand/preview` is the one exception: it is read-only and returns `{ ok: true, preview }`. Errors return HTTP 400 with `{ ok: false, code, error }` and change nothing.

Error codes: `INVALID_JSON`, `INVALID_FIELD`, `NO_GAME`, `INVALID_PHASE`, `INVALID_INDEX`, `DUPLICATE_INDEX`, `INVALID_INDICES`, `INVALID_STANCE`, `INVALID_NODE`, `NOT_ADJACENT`, `INVALID_SORT_KEY`, `INVALID_SORT_ALGO`, `NO_DISCARDS`, `HOLD_STACK_FULL`, `HOLD_STACK_EMPTY`, `HAND_FULL`, `NOT_IN_SHOP`, `INVALID_SLOT`, `INSUFFICIENT_GOLD`, `RELIC_SLOTS_FULL`, `DECK_TOO_SMALL`, `INVALID_CARD`, `INVALID_ACTION`, `ALREADY_RESOLVED`, `INSUFFICIENT_HP`, `INVALID_NAME`, `INVALID_SCORE`, `INVALID_MODE`, `INVALID_SIZE`, `INTERNAL_ERROR` (HTTP 500).

Integer fields are range-checked before they reach the engine: a JSON integer that does not fit (an int field above 2^31-1, or `seed`/`score` at or above 2^63) returns `INVALID_FIELD` (`INVALID_INDEX` inside `indices`, `INVALID_SCORE` for `score`) instead of wrapping to a negative number. `skip` on `/api/reward/claim` must be a boolean or absent.

## 5. Endpoints

| Method and path | Body | Phase | Effect |
|---|---|---|---|
| `GET /api/health` | none | always | liveness |
| `POST /api/game/new` | `{ playerName, seed? }` | always | new run: Act 1 map, 45 HP, 12 gold, 1 random flat starter relic (never a multiplier) |
| `GET /api/game/state` | none | always | snapshot, `events: []` |
| `POST /api/map/move` | `{ nodeId }` | `MAP`, `SHOP` | enter an adjacent room |
| `POST /api/hand/sort` | `{ by: "rank"\|"suit", algo: "merge"\|"quick" }` | `COMBAT` | rank sort is descending; sets `sortedThisTurn` |
| `POST /api/hand/preview` | `{ indices }` | `COMBAT` | read-only `preview` (see 6) |
| `POST /api/hand/play` | `{ indices, stance? }` | `COMBAT` | stance defaults to `STRIKE` |
| `POST /api/hand/discard` | `{ indices }` | `COMBAT`, discards > 0 | discard and redraw |
| `POST /api/hand/hold/push` | `{ index }` | `COMBAT` | push a hand card onto the Hold Stack (max 3, no redraw) |
| `POST /api/hand/hold/pop` | `{}` | `COMBAT` | pop the top card into the hand (hand cap 12) |
| `POST /api/relic/swap` | `{ indexA, indexB }` | any run | reorder the relic chain |
| `POST /api/shop/buy` | `{ slot }` | `SHOP` | buy and restock; `EXTRA_HAND` at `handLimit == maxHandLimit` returns `HAND_FULL` |
| `POST /api/shop/prune` | `{ cardId }` | `SHOP` | remove a master-deck card for `shop.pruneCost` (5) gold; deck minimum 15 |
| `POST /api/reward/claim` | `{ choice }` or `{ skip: true }` (`skip` must be boolean) | `REWARD` | take a card or relic, or skip for `skipBonusGold` + `skipBonusHp` |
| `POST /api/campfire/action` | `{ action: "REST" }` or `{ action: "PRUNE", cardId }` | `CAMPFIRE` | heal 30% max HP or prune 1 card |
| `POST /api/event/choose` | `{ choice }` | `EVENT` | resolve a choice once |
| `POST /api/event/leave` | `{}` | `EVENT` | back to the map (allowed before choosing) |
| `POST /api/leaderboard/save` | `{ playerName, score }` | always | AVL insert |
| `GET /api/codex/traverse?mode=` | `inorder\|preorder\|postorder` | always | BST walk |
| `POST /api/xray/benchmark` | `{ size }` (1 to 10000) | always | five-sort benchmark |

## 6. `state` schema (additions in bold)

```ts
type Phase = "NO_GAME" | "MAP" | "COMBAT" | "SHOP" | "REWARD" | "CAMPFIRE" | "EVENT" | "VICTORY" | "GAME_OVER";
type Suit = "SPADES" | "HEARTS" | "DIAMONDS" | "CLUBS" | "CURSE";        // CURSE = Glitch card
interface Card { id; rank; rankLabel; suit: Suit; label; chips; enhancement: "NONE" | "REINFORCED" | "FOIL" | "VAMPIRIC" | "GLITCH" }

interface State {
  runId; seed; playerName; phase: Phase;
  act: 1 | 2 | 3; maxActs: 3;
  playerHp; playerMaxHp; playerShield;
  gold; runScore; roomsCleared; currentNodeId; availableMoves: number[];
  combat: null | {
    nodeId; nodeType: "COMBAT" | "ELITE" | "BOSS"; isBoss; isElite;
    enemy: { name; archetype; subtitle; hp; maxHp; armor; enrage; act; tier };
    targetScore /* = enemy.maxHp */; roundScore /* = damage dealt so far */;
    handsLeft; discardsLeft; round; sortedThisTurn; diamondGoldEarned /* always 0 */;
    activeDebuff: Debuff | null;      // Elites and Bosses
    nextIntent: Intent | null;        // every enemy; effect: ATTACK | ARMOR | CURSE | DRAIN | SIPHON | SHATTER | ROTATE
  };
  hand: Card[]; handLimit /* 8, up to 10 */; maxHandLimit /* 10, new */; holdStack: Card[] /* top first */; holdLimit: 3;
  masterDeck: Card[]; masterDeckCount; deckCount; discardCount; discardTop: Card[];
  relics: Relic[]; relicLimit: 6; bonusHands; bonusDiscards;
  shop: { isOpen; pruneCost; items: { id; kind: "RELIC" | "CARD" | "HEAL_POTION" | "EXTRA_HAND" | "EXTRA_DISCARD"; name; cost; relicId; card; description }[] };
  reward: null | { active; sourceTitle; goldEarned; actCleared; nextAct; skipBonusGold; skipBonusHp;
                   options: { id; kind: "CARD" | "RELIC"; name; description; card; relic; goldAmount }[] };
  event: null | { active; eventId; title; flavor; choices: { id; label; description; outcomeHint }[]; resolved; resolutionText };
  campfire: null | { active; healAmount; used; resultText };
  lastHand: PlayedHand | null;
}

interface Preview { valid; handName; basePower; strikeDamage /* = basePower */; guardShield; guardCounter /* always 0 */;
                    bonusSpadeDmg /* always 0 */; bonusClubShield /* always 0 */; bonusHeartHeal /* Vampiric cards + Blood Chalice */;
                    bonusDiamondGold /* always 0 */; glitchCount; sortedBonusActive; infix }
```

`telemetry.mapGraph` adds `act`, `maxActs`, `nodes[].riskTier` (1 = high-risk/high-reward room: `ELITE` or `TREASURE`; 0 for everything else, Boss included), `edges[].isShortcut` (`true` on skip-layer express edges, `false` otherwise; additive, older clients can ignore it) and `minFightsToBoss`. Node types: `START`, `COMBAT`, `ELITE`, `SHOP`, `CAMPFIRE`, `EVENT`, `TREASURE`, `BOSS`. Every other telemetry key keeps its Phase 2 shape.

## 7. Events

Phase 2 events are unchanged. New or repurposed:

| type | When | Notes |
|---|---|---|
| `SCORE` | play | label `"<HAND> · <STANCE>"`, `deltaScore` = evaluated power |
| `SHIELD_GAIN` / `HEAL` | play | GUARD shield; heal from scoring Vampiric cards and Blood Chalice. `GOLD_BONUS` is no longer emitted |
| `ENEMY_HIT` | STRIKE only (GUARD deals no damage and emits none) | `deltaScore` = damage dealt, `deltaChips` = armor broken, `runningScore` = enemy damage taken so far |
| `BOSS_INTENT` | enemy turn (every enemy, despite the legacy name) | `sourceIndex` = intent id, `deltaChips` = blocked, `deltaScore` = HP change |
| `GLITCH_BURN` | enemy turn | 3 damage per Glitch card held |
| `DEBUFF_ROTATE` | enemy turn, Elite/Boss | new active debuff |
| `BLIND_CLEARED` / `BOSS_DEFEATED` / `REWARD` | enemy killed | then the phase becomes `REWARD` (or `VICTORY` after the Act 3 boss) |
| `HOLD_PUSH` / `HOLD_POP` | hold endpoints | |
| `RESHUFFLE` | draw pile empty | discard shuffled back |
| `REWARD_CLAIM` / `REWARD_SKIP` / `ACT_ADVANCE` | claim | `ACT_ADVANCE` after a boss reward: new map, +25% max HP healed |
| `ENTER_CAMPFIRE` / `CAMPFIRE_REST` / `DECK_PRUNE` | campfire, shop | |
| `ENTER_EVENT` / `EVENT_RESOLVED` / `EVENT_LEAVE` | events | |
| `ENTER_TREASURE` | move | gold, then a reward draft that includes a relic |

`CARD` events still use pre-play hand indices, so snapshot the hand before calling `/hand/play`.

## 8. Rules reference (labels only; never recompute in JS)

**Power** = (hand chips + chips of the scoring cards) x mult, then the relic chain left to right. Only the cards that form the hand score: High Card scores its single highest card, Pair 2, Two Pair 4, Three of a Kind 3, Four of a Kind 4, Straight/Flush/Full House/Straight Flush all 5. Kickers emit no `CARD` event; Glitch cards still emit `CARD_DEBUFFED`. Suit relics and Blood Chalice count scoring cards only. Hand table (chips x mult): High 5x1, Pair 10x2, Two Pair 20x2, Trips 30x3, Straight 30x4, Flush 35x4, Full House 40x4, Quads 60x6, Straight Flush 90x8. Card chips: 2 to 10 at face value, J/Q/K 10, A 11; Reinforced +8, Foil +12, Vampiric +4 (and heals 3 when it scores), Glitch 0.

**STRIKE** deals Power as damage. **GUARD** gains Shield `3 + floor(power / 7)` + Iron Buckler and deals no damage. There are no innate suit effects: suits matter only through relics. Damage hits enemy armor first. Shield resets every turn (Chain Mail and Spiked Bulwark grant start-of-turn shield).

**Enemies** (act a = 1, 2, 3):

| | Normal | Elite | Boss |
|---|---|---|---|
| HP | 260 / 700 / 1300 (+ base/12 per layer, + up to 10% random) | 420 / 1050 / 1900 (+ up to 10%) | 720 / 1500 / 2700 |
| Armor | Sentinels 8 / 20 / 40 | 16 / 40 / 80 | 16 / 40 / 80 |
| Moderate / setup / spike hit | 8 / 3 / 16, 10 / 5 / 20, 15 / 8 / 30 | moderate +2, spike +4 | moderate +3, spike +6 (Tyrant spike +4 more) |
| Debuff wheel | none | 3 debuffs | 4 debuffs |

Every enemy opens with its moderate hit, then a setup beat (armor, Glitch curse, discard drain, hand shatter, siphon), then a telegraphed spike; Elites and Bosses add a Wheel Spin beat. Siphon heals the enemy 15a. Enrage adds `+a` to every damaging intent and `+5a` to armor intents after each enemy turn. Elite and Boss Corruptors also put Glitch curses into the persistent deck; normal ones only into the fight's discard pile.

**Map generator** (per act, seeded, `generateActLayout` + `layoutIsValid`): a fixed 1-3-3-3-3-1 grid (14 nodes, ids ordered by layer then row). START links to all 3 Layer 1 rooms. Every room in Layers 1–3 has at least 2 forward edges to rows at most 1 away (edge rows always take their own row and the middle; the middle row takes 2 or 3 targets), so every row of the next layer has an incoming edge. Layer 4 feeds the Boss. 1–2 express shortcut edges (`isShortcut`) jump 2 layers: a Layer 1 Combat to a Layer 3 Elite, or a Layer 2 fight (fed only by Layer 1 fights) to a Layer 4 prep room, so BFS always finds a 4-hop route against the 5-hop step-by-step one. Rooms: Layer 1 is 2 Combats plus an Event (65%) or Treasure; Layer 4 is a shuffled Campfire, Shop and whichever of Event/Treasure Layer 1 lacks; Layers 2–3 hold 5–6 fights (2–3 Elites, more Elites in later acts) plus at most one Shop/Campfire/Event/Treasure. Each act therefore has at least 1 Shop, 1 Campfire, 1 Event, 1 Treasure, 2 Elites and 4–5 plain Combats. The one-service limit in Layers 2–3 follows from the fight floor: every route must still contain at least 2 fights, so the generator puts that room outside the Layer 1 Event's downstream cone. Names come from per-act pools for each room type, and no name repeats within an act. `layoutIsValid` rejects a layout if any route has fewer than 2 fights, BFS is not shorter than 5 hops, a layer repeats a Shop/Campfire/Treasure, a room's exits all lead to its own type, or a room cannot reach the Boss. It re-rolls up to 256 times; the measured average is 1.4–2.8 rolls. `GameEngine::loadActMap(act)` (MAP/NO_GAME phase only, not routed by the server) rebuilds a given act's map so tests can check Acts II and III directly.(the fallback placement never overwrites the only Shop or Campfire). A DP over the DAG rejects any layout where some route has fewer than 2 fights (up to 32 re-rolls; in testing it always succeeds).

**Rewards**: gold 6+2a (normal), 10+3a (elite), 16+5a (boss). The draft offers 2–3 options; Elites, Bosses and Treasure always include a relic. Multiplier relics (Twin Mirror, Triple Crown, Minimalist Ring) only appear in Elite and Boss drafts and the shop. Relic candidates come from the BST codex in-order walk, with a cost floor that rises with act and with the MaxHeap's best hand. Skip: +4 gold (+6 after Elites and Bosses) and +8 HP.

**Relics**: 18 in the pool. The starter is one random flat pick of Whetstone (+10 Chips), Iron Buckler (+6 Guard Shield), or a suit relic (+6 Chips per scoring Heart/Spade/Club/Diamond). Archetypes: suit chips, shield-bash (Spiked Bulwark, Chain Mail, Iron Buckler), lifesteal (Blood Chalice + Vampiric cards), Hold Stack synergy (LIFO Capacitor), sorted-hand (QuickSort Blade), gold scaling (Midas Ledger), multipliers (Lucky Clover, Twin Mirror, Triple Crown, Minimalist Ring).

## 9. Balance evidence

`testActOneBalanceSimulation` in `backend/tests/test_game.cpp` plays Act I on seeds 1–200 with two bots and prints the result on every `check.sh` run. Both bots share the same map policy (head for a Campfire below 60% HP, otherwise avoid Elites) and reward policy (take a relic if offered, else the first card).

- **Naive**: never discards or holds, always STRIKEs with the 5 highest-rank cards.
- **Tactical**: picks the best subset via `previewHand`, discards toward pairs/flushes/straights while its best hand is Pair or worse, and GUARDs when the telegraphed hit (after Shield) is lethal or at least a quarter of max HP, unless the STRIKE kills first.

| Bot (seeds 1–200) | Act I cleared | Avg HP at Act I boss kill (of 45) |
|---|---|---|
| Naive | 1% | 21 (2 clears) |
| Tactical | 87% | 26 |

The test asserts that naive loses the majority, tactical clears at least 25 points more, and tactical clears still average at most 80% HP. A scratch harness (not committed) ran full runs with the tactical bot. Taking no upgrades (always skip rewards): 70% clear Act I, 0% clear Act II. Taking relics/cards: 87% clear Act I, 51% clear Act II, 21% win. A bot that picks its best hand but never discards or guards clears Act I in 18% of runs. The tuning knobs are the `NORMAL_HP`, `ELITE_HP`, `BOSS_HP`, `MODERATE_HIT`, `SETUP_HIT`, `SPIKE_HIT`, `ARMOR_SETUP`, `GUARD_BASE_SHIELD` and `GUARD_POWER_DIVISOR` constants at the top of `GameEngine.cpp`.

## 10. Known gaps and next steps

- Audit pass (2026-12-11): see `FRONTEND_AUDIT_NOTES.md` for the frontend follow-ups (shop Expanded Draw gating, endgame score input, seed/name validation).

- Player HP updates at the end of hand playback, not on the `BOSS_INTENT` beat; only enemy HP animates live.
- The expression ribbon keeps showing the previous fight's last hand until you select cards in the new fight (it is labelled "last hand").
- Engine check counts vary between runs because some assertions run once per turn of seeded runs; failures, not totals, are what matter.
- The frontend has no automated tests. The Playwright scripts used for the playthroughs are in the session scratchpad, not the repo; committing them under `frontend/e2e/` with `@playwright/test` would be a reasonable next step.
- Frontend copy still shows removed bonuses as zeros: `CombatArena.jsx` renders `Guard {guardShield} + {guardCounter}` (now `+ 0`) and `FannedHand.jsx` renders `GUARD (+X BLK · 0 DMG)`. The suit-bonus chips hide themselves at 0. Worth a small frontend pass.

## 11. Constraints (from `CONSTRAINTS.md`)

- Zero STL containers and zero comments in `backend/dsa/` and `backend/game/`.
- `backend/server/main.cpp` stays an HTTP and JSON adapter with no rules in it.
- Zero game logic in JS. The client may disable buttons from server numbers (for example gold versus cost), but every rule and number comes from C++.
- Never open or edit `backend/third_party/`.
