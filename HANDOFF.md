# STACKBREAKER Handoff: Tactical Poker-Battler (Option 1)

From: Claude Code, 2026-12-11. Supersedes the Phase 2 handoff of 2026-12-09.

STACKBREAKER is now a 3-act tactical poker-battler. You build poker hands Balatro-style and spend their power Slay-the-Spire-style, as a STRIKE or a GUARD, against enemies that telegraph intents from a `PriorityQueue`. Every rule lives in C++ (`backend/game/`). The React client renders state and plays events.

## 1. Status

| Check | Result |
|---|---|
| `bash backend/check.sh` | All 7 stages pass: zero-STL, comment-free, DSA build (0 warnings), server build (0 warnings), 356/356 DSA assertions, engine test build (0 warnings), engine suite 0 failures (about 2,700 to 2,800 checks; the count varies because some checks run per turn of seeded runs) |
| `npm run build` (frontend) | Passes. Only the pre-existing Three.js chunk-size warning |
| Live browser playthroughs | Scripted Chromium runs on seeds 7, 11 and 23 through the real UI: map moves, STRIKE/GUARD, live preview, Hold push/pop, shop prune, reward drafts, campfire, events, act transitions, all three bosses, victory and game-over. 0 console errors, 0 page errors, 0 preview/selection mismatches |
| X-Ray drawer | All 5 tabs open and render during combat; Linked tab shows the master deck chain and the Hold Stack |

## 2. What changed

### Backend (`backend/game/`, `backend/dsa/Graph.h`, `backend/server/main.cpp`)

- **Combat**: player HP 60/60, Shield that resets every turn, enemies with HP, armor, archetypes (BRUISER, SENTINEL, CORRUPTOR, VAMPIRE, TYRANT), and a telegraphed intent from `PriorityQueue`.
- **Stances**: `POST /api/hand/play` takes `stance: "STRIKE" | "GUARD"`. `POST /api/hand/preview` returns the exact numbers without changing state.
- **Enrage** (new this session): after every enemy turn its damaging intents gain `+act` and its armor intents gain `+5*act`. Intent descriptions are rebuilt from live values, so the telegraph is always accurate. This is what makes slow turtling lose.
- **Wheel Spin intent** (new): Elites and Bosses can spin their debuff wheel an extra notch (`effect: "ROTATE"`).
- **Hold Stack** (`LinkedStack`, 3 slots): push no longer auto-draws a replacement (changed this session). Saving a card costs you a card this turn; your hand refills on the next draw.
- **Procedural maps** (rewritten this session): see section 8.
- **Balance pass** (this session), measured with a simulator: see section 9.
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
| `POST /api/game/new` | `{ playerName, seed? }` | always | new run: Act 1 map, 60 HP, 12 gold, 1 random starter relic |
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
    handsLeft; discardsLeft; round; sortedThisTurn; diamondGoldEarned;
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

interface Preview { valid; handName; basePower; strikeDamage; guardShield; guardCounter;
                    bonusSpadeDmg; bonusClubShield; bonusHeartHeal; bonusDiamondGold; glitchCount; sortedBonusActive; infix }
```

`telemetry.mapGraph` adds `act`, `maxActs`, `nodes[].riskTier` (1 = detour) and `minFightsToBoss`. Node types: `START`, `COMBAT`, `ELITE`, `SHOP`, `CAMPFIRE`, `EVENT`, `TREASURE`, `BOSS`. Every other telemetry key keeps its Phase 2 shape.

## 7. Events

Phase 2 events are unchanged. New or repurposed:

| type | When | Notes |
|---|---|---|
| `SCORE` | play | label `"<HAND> · <STANCE>"`, `deltaScore` = evaluated power |
| `SHIELD_GAIN` / `HEAL` / `GOLD_BONUS` | play | Clubs/GUARD shield, Hearts/Vampiric heal, Diamond gold |
| `ENEMY_HIT` | play | `deltaScore` = damage dealt, `deltaChips` = armor broken, `runningScore` = enemy damage taken so far |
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

**Power** = poker hand chips x mult plus card chips, then the relic chain left to right. Hand table (chips x mult): High 5x1, Pair 10x2, Two Pair 18x2, Trips 24x3, Straight 28x3, Flush 30x3, Full House 36x4, Quads 50x5, Straight Flush 75x6. Card chips: 2 to 10 at face value, J/Q/K 10, A 11; Reinforced +8, Foil +12 (and counts double for suit bonuses), Vampiric +4, Glitch 0.

**STRIKE** = power + 8 per Spade, plus a small Club shield (2 per Club). **GUARD** = Shield of `max(6, floor(1.2 * sqrt(power)))` + 5 per Club + Iron Buckler, plus counter-damage of 35% of power + 4 per Spade. Hearts heal 1 each, Vampiric cards 3, Blood Chalice 2 more per Heart. Diamonds give 1 gold each, capped at 6 per fight. Damage hits enemy armor first. Shield resets every turn (Chain Mail and Spiked Bulwark grant start-of-turn shield).

**Enemies** (act a = 1, 2, 3):

| | Normal | Elite | Boss |
|---|---|---|---|
| HP | 320 / 1020 / 1450 (+ layer and random) | 520 / 1500 / 2200 (+ random) | 800 / 2150 / 3100 |
| Armor | Sentinels 20a | 25a | 40 / 80 / 140 |
| Light / heavy hit | 6+6a / 9+9a | +3 | +6 (Tyrant up to +8 more) |
| Debuff wheel | none | 3 debuffs | 4 debuffs |

Enrage adds `+a` to every damaging intent and `+5a` to armor intents after each enemy turn. Elite and Boss Corruptors also put Glitch curses into the persistent deck; normal ones only into the fight's discard pile.

**Map generator** (per act, seeded): layers 0 to 5; widths 1, 3–4, 3–4, 3–4, 2–3, 1. Each node links to its proportional neighbour in the next layer, with a 45% chance of a second branch. Every node gets an incoming edge. One random shortcut edge skips a layer. Rooms on no BFS-shortest route are detours (`riskTier` 1) and are weighted toward Elites and Treasure. Layer 1 is all Combat. Each act has at least one Shop and one Campfire (the fallback placement never overwrites the only Shop or Campfire). A DP over the DAG rejects any layout where some route has fewer than 2 fights (up to 32 re-rolls; in testing it always succeeds).

**Rewards**: gold 6+2a (normal), 10+3a (elite), 16+5a (boss). The draft offers 2–3 options; Elites, Bosses and Treasure always include a relic. Relic candidates come from the BST codex in-order walk, with a cost floor that rises with act and with the MaxHeap's best hand. Skip: +4 gold (+6 after Elites and Bosses) and +8 HP.

**Relics**: 18 in the pool. The starter is one random pick of Whetstone, Iron Buckler, Ember Heart, Frost Spade, Emerald Club or Diamond Lens. Archetypes: suit chips, shield-bash (Spiked Bulwark, Chain Mail, Iron Buckler), lifesteal (Blood Chalice + Vampiric cards), Hold Stack synergy (LIFO Capacitor), sorted-hand (QuickSort Blade), gold scaling (Midas Ledger), multipliers (Lucky Clover, Twin Mirror, Triple Crown, Minimalist Ring).

## 9. Balance evidence

A scratch simulator (not committed; it lives in the session scratchpad) drives `GameEngine` with a greedy bot. The bot tries every card subset through `previewHand`, guards when the telegraphed hit is at least half its HP, always takes relics, and never reorders relics, holds cards or discards.

| Seeds | Died in Act 1 | Died in Act 2 (of arrivals) | Died in Act 3 (of arrivals) | Victory |
|---|---|---|---|---|
| 1–400 | 3.6% | 27% | 51% | 34% |
| 1001–1400 | 4.4% | 33% | 49% | 32% |

Before this session's pass the same bot won 94% of runs and Act 1 fights lasted 2.4 turns; they now last about 3.7. Humans pick hands worse than the bot but can use discards, the Hold Stack and relic ordering, so expect roughly similar or slightly harder outcomes. The tuning knobs are all in `setupEnemyForRoom`, `setupEnemyIntents`, `escalateIntents` and the GUARD formula in `evaluateSelection`.

## 10. Known gaps and next steps

- Audit pass (2026-12-11): see `FRONTEND_AUDIT_NOTES.md` for the frontend follow-ups (shop Expanded Draw gating, endgame score input, seed/name validation).

- Player HP updates at the end of hand playback, not on the `BOSS_INTENT` beat; only enemy HP animates live.
- The expression ribbon keeps showing the previous fight's last hand until you select cards in the new fight (it is labelled "last hand").
- Engine check counts vary between runs because some assertions run once per turn of seeded runs; failures, not totals, are what matter.
- The frontend has no automated tests. The Playwright scripts used for the playthroughs are in the session scratchpad, not the repo; committing them under `frontend/e2e/` with `@playwright/test` would be a reasonable next step.
- Poker hands score every played card's chips, including kickers (unlike Balatro). This is intentional, but worth a design decision if the hand table is revisited.

## 11. Constraints (from `CONSTRAINTS.md`)

- Zero STL containers and zero comments in `backend/dsa/` and `backend/game/`.
- `backend/server/main.cpp` stays an HTTP and JSON adapter with no rules in it.
- Zero game logic in JS. The client may disable buttons from server numbers (for example gold versus cost), but every rule and number comes from C++.
- Never open or edit `backend/third_party/`.
