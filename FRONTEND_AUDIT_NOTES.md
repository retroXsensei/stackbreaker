# Frontend Audit Notes (read-only pass, 2026-12-11)

From: Claude Code backend audit. Nothing in `frontend/` was edited. Each item below has a file and line, what goes wrong, the backend route or field involved, and a short fix hint.

## Backend changes relevant to frontend

All of them are backward-compatible. No field was removed or renamed.

| Change | Route or field | What the client sees |
|---|---|---|
| New state field `maxHandLimit` (always 10) | every `state` payload | Additive. Lets the shop disable Expanded Draw from a server number (see F1). |
| Buying `EXTRA_HAND` when `handLimit >= maxHandLimit` is now rejected | `POST /api/shop/buy` | HTTP 400 `HAND_FULL`, gold unchanged. Before, the purchase went through and did nothing. |
| Integers that do not fit their type now get a 400 instead of wrapping | every int field, `indices[]`, `seed`, `score` | `nodeId`/`slot`/`index`/etc. above 2^31-1 return `INVALID_FIELD` "… is out of range". `indices` entries return `INVALID_INDEX`. `seed` ≥ 2^63 returns `INVALID_FIELD` (it used to wrap silently to a negative seed). `score` ≥ 2^63 returns `INVALID_SCORE`. |
| A non-boolean `skip` is rejected | `POST /api/reward/claim` | `{ "skip": "yes" }` returns 400 `INVALID_FIELD` "skip must be a boolean." `client.js` always sends a real boolean, so the app is unaffected. |
| Map generator keeps its "≥1 Shop and ≥1 Campfire per act" promise | `telemetry.mapGraph.nodes[].type` | Before, 2.9% of Act 1 maps had no Shop and 0.5% had no Campfire. Maps for seeds that never hit the bug are byte-identical (verified over 20,000 seeds). |
| Event text fix | `state.event.choices[1].description` (Ancient Compiler) | The "Stabilize Core" text no longer promises a permanent Discard the engine never granted. Its `outcomeHint` stays `+16 HP`. |

## Findings

### F1 · Medium · Expanded Draw stays buyable at the hand cap
- **Where:** `frontend/src/components/ShopModal.jsx:78-80`
- **What goes wrong:** `disabled` only checks `busy`, `shop.isOpen`, affordability and relic slots. An `EXTRA_HAND` item that was stocked before you hit the cap stays clickable. Until this audit the server took 6g for nothing. Now it returns `HAND_FULL` and the UI shows an error toast for a button that looked valid.
- **Backend:** `POST /api/shop/buy` → `HAND_FULL`; fields `state.handLimit`, `state.maxHandLimit`.
- **Fix hint:** pass `handLimit` and `maxHandLimit` into `ShopModal` and add `const handCapped = item.kind === 'EXTRA_HAND' && handLimit >= maxHandLimit;` to `disabled`, with a "Hand size maxed" label like the existing "Relic slots full" one.

### F2 · Medium · The end-of-run leaderboard save trusts a typed score and can be repeated
- **Where:** `frontend/src/components/EndgameModal.jsx:16`, `:27-38`, `:127-141`
- **What goes wrong:** the score is a free `type="number"` input, pre-filled from `state.runScore` but editable. The Save button is only gated on `busy`, not on `hasSaved`, so one run can post several entries with any score up to 1e9. That puts gameplay authority in JS, which goes against the "zero game logic in JS" rule.
- **Backend:** `POST /api/leaderboard/save { playerName, score }` accepts any score in `[0, 1e9]`.
- **Fix hint:** in the endgame modal, make the score read-only (`state.runScore`) and disable Save once `hasSaved` is set. Leave the X-Ray AVL demo (`xray/TreesHeapsTab.jsx`) free-form: that tool exists to insert arbitrary keys. The backend-side fix (have the server save `runScore` itself) changes the API, so it is deferred.

### F3 · Low · Large seeds lose precision or now get a 400
- **Where:** `frontend/src/api/client.js:74-77`
- **What goes wrong:** `Number.parseInt` turns any typed seed into a JS double. Seeds above 2^53 get rounded, so `state.seed` no longer matches what the player typed, and seeds ≥ 2^63 now get `INVALID_FIELD` "seed is out of range".
- **Backend:** `POST /api/game/new { seed }`.
- **Fix hint:** validate the input with `/^-?\d{1,15}$/` before sending and show an inline hint instead of a server toast.

### F4 · Low · Name length is counted in UTF-16 units but the server counts UTF-8 bytes
- **Where:** `frontend/src/components/TitleOverlay.jsx:63`, `frontend/src/components/EndgameModal.jsx:119`, `frontend/src/components/xray/TreesHeapsTab.jsx:321` (all `maxLength={24}`)
- **What goes wrong:** names with accents or emoji pass `maxLength` but go over the backend's 24-byte `NAME_MAX` (`GameEngine.cpp` `newGame` and `saveScore`) and come back as `INVALID_NAME`.
- **Backend:** `POST /api/game/new`, `POST /api/leaderboard/save` → `INVALID_NAME`.
- **Fix hint:** add `new TextEncoder().encode(name).length <= 24` to the submit guard, or restrict the input to ASCII.

### F5 · Low · Side effect inside a React state updater
- **Where:** `frontend/src/App.jsx:269-274` (`syncState()` is called inside the `setOffline` updater). Same pattern at `frontend/src/components/xray/ExpressionStackTab.jsx:52-56` (`setPlaying(false)` inside the `setStepIdx` updater).
- **What goes wrong:** React may run updaters more than once (StrictMode does in dev). When the server comes back online, this sends two `GET /api/game/state` calls. That call runs `engine.refresh()`, which clears `telemetry.sort/codex/benchmark`, so a duplicate call can race a user action's response.
- **Fix hint:** keep `wasOffline` in a ref, call `setOffline(false)` and then `if (wasOfflineRef.current) syncState()` outside the updater. In the X-Ray tab, compute `next` first and call `setPlaying(false)` beside the updater, not inside it.

### F6 · Nit · `liveRoundScore` is dead state with a wrong intermediate value
- **Where:** `frontend/src/App.jsx:109`, `:239`, `:458`, `:462`, `:466`, passed at `:949`. `CombatArena.jsx` never reads the prop.
- **What goes wrong:** nothing visible today. But the `SCORE` beat sets it to `base + hand power`, and hand power is not damage (armor absorbs some, GUARD deals only 35% as counter). If someone wires it to a widget later, it will overshoot and then snap back on `ENEMY_HIT`.
- **Backend:** events `SCORE.deltaScore` (power), `ENEMY_HIT.runningScore` (cumulative damage).
- **Fix hint:** delete the state, or update it only on `ENEMY_HIT`.

## Checked and fine

- `VortexBackground.jsx`: R3F owns the renderer. Geometry and material are disposed on unmount, and `webglcontextlost` calls `preventDefault` so the context can be restored. The rAF loop in `CombatArena.jsx:20-52` cancels on cleanup. I found no WebGL or rAF leak.
- Preview race (`App.jsx:635-655`): aborted with `AbortController` and keyed by `selectionKey`. No stale preview shows for a different selection.
- `claimReward` always sends a boolean `skip`. `campfireAction` sends `cardId` only for PRUNE. Event choices send the array index, which equals `choice.id` (0–2).
- `DungeonMap.jsx:302`, `:361` treat the BOSS node's `riskTier: 1` correctly (no detour ring).
