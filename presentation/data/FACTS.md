# Facts used in the deck (all captured 2026-12-11 from the live repo)

## backend/check.sh
PASS zero-STL · PASS comment-free · PASS build (0 warnings) · PASS server build (0 warnings)
DSA tests passed=342 failed=0 · engine test build (0 warnings) · engine tests passed=2119 failed=0

## POST /api/xray/benchmark {size:5000} (3 runs, median ms) -> benchmark.json
bubble 113.19 ms, 12,479,922 cmp | insertion 18.34 ms, 6,175,567 cmp | selection 37.78 ms, 12,497,500 cmp
merge 0.84 ms, 54,938 cmp | quick 0.69 ms, 274,115 cmp

## Relic order swing (seed 70, Act I, Rat Alley, Pair, cards idx 1-5) -> relic-swing.json
Frost Spade -> Triple Crown: power 474, STRIKE 490 ; Triple Crown -> Frost Spade: power 378, STRIKE 394 (+16 spade bonus each)
Infix A: (((10 + 10 + 10 + 10 + 5 + 10) * 2 + 2 * 12 * 2) * 3)
Postfix A (ExpressionEngine): 10 10 + 10 + 10 + 5 + 10 + 2 * 2 12 * 2 * + 3 *  = 474

## AVL (Trees tab, +100 preset): n=6, h=3, lastRotation LL, LL=1
## HashTable: 11 buckets, 9 hand rules, 3 collisions (chain 3 at [2], chain 2 at [9]); h = h*31 + c mod 11
## Map seed 70 Act I: 16 rooms, 6 layers, BFS 0 -> 4 -> 11 -> 14 -> 15, DFS verified reachable
## Elite (seed 70, Act II, Null Sentinel, BRUISER) PQ highest-first:
p4 Wheel Spin ROTATE 21 | p3 Crushing Blow ATTACK 30 | p2 Brutal Swipe ATTACK 21 | p1 War Brace ARMOR 70 ; wheel: Faceless Court, Rusted Spades, Dim Diamonds
## Shop (seed 5, Act I) CircularQueue: [Minimalist Ring 7g, Vitality Tonic 4g, Vitality Tonic 4g, Extra Discard 4g]
buy slot 0 -> [Vitality Tonic 4g, Vitality Tonic 4g, Extra Discard 4g, Diamond Lens 5g (restock at rear)]
## Balance sim (HANDOFF.md §9): greedy bot victory 34% (seeds 1-400), 32% (1001-1400)
## Models.h: 21 structs. Engine: 27 distinct error codes.
