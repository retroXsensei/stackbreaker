#include <iostream>
#include <string>
#include "game/GameEngine.h"

using namespace std;

static int passed = 0;
static int failed = 0;

#define CHECK(cond) do { if (cond) { passed++; } else { failed++; cout << "FAIL " << __LINE__ << ": " << #cond << endl; } } while (0)

static int countEvents(const GameEngine& g, const string& type) {
    int n = 0;
    for (int i = 0; i < g.events().size(); i++) {
        if (g.events()[i].type == type) n++;
    }
    return n;
}

static bool findEvent(const GameEngine& g, const string& type, ScoreEvent& out) {
    for (int i = 0; i < g.events().size(); i++) {
        if (g.events()[i].type == type) {
            out = g.events()[i];
            return true;
        }
    }
    return false;
}

static DynamicArray<int> bestStrike(GameEngine& g) {
    DynamicArray<int> best;
    long long bestValue = -1;
    int n = g.hand().size();
    for (int mask = 1; mask < (1 << n); mask++) {
        int bits = 0;
        for (int i = 0; i < n; i++) {
            if (mask & (1 << i)) bits++;
        }
        if (bits > 5) continue;
        DynamicArray<int> idx;
        for (int i = 0; i < n; i++) {
            if (mask & (1 << i)) idx.pushBack(i);
        }
        HandPreview p;
        if (!g.previewHand(idx, p).ok) continue;
        if (p.strikeDamage > bestValue) {
            bestValue = p.strikeDamage;
            best = idx;
        }
    }
    return best;
}

static void resolveRoom(GameEngine& g) {
    int guard = 0;
    while (guard++ < 200) {
        string ph = g.phase();
        if (ph == "COMBAT") {
            g.playHand(bestStrike(g), "STRIKE");
        } else if (ph == "REWARD") {
            g.claimReward(0, true);
        } else if (ph == "CAMPFIRE") {
            g.campfireAction("REST", -1);
        } else if (ph == "EVENT") {
            g.leaveEvent();
        } else {
            return;
        }
    }
}

static int moveOfType(GameEngine& g, const string& type) {
    DynamicArray<int> moves = g.availableMoves();
    MapView map = g.mapView();
    for (int i = 0; i < moves.size(); i++) {
        if (map.nodes[moves[i]].type == type) return moves[i];
    }
    return -1;
}

static bool travelTo(GameEngine& g, const string& type) {
    int steps = 0;
    while (steps++ < 12) {
        if (g.phase() != "MAP" && g.phase() != "SHOP") return false;
        int target = moveOfType(g, type);
        if (target >= 0) {
            g.moveTo(target);
            return true;
        }
        DynamicArray<int> moves = g.availableMoves();
        if (moves.isEmpty()) return false;
        MapView map = g.mapView();
        int pick = moves[0];
        for (int i = 0; i < moves.size(); i++) {
            if (map.nodes[moves[i]].type != "ELITE" && map.nodes[moves[i]].type != "BOSS") pick = moves[i];
        }
        g.moveTo(pick);
        resolveRoom(g);
    }
    return false;
}

static bool seedWith(GameEngine& g, const string& type, int firstSeed) {
    for (int seed = firstSeed; seed < firstSeed + 60; seed++) {
        g.newGame("TEST", true, seed);
        if (travelTo(g, type)) return true;
    }
    return false;
}

static int handTier(const string& name) {
    const char* order[9] = {"HIGH_CARD", "PAIR",       "TWO_PAIR",       "THREE_OF_A_KIND", "STRAIGHT",
                            "FLUSH",     "FULL_HOUSE", "FOUR_OF_A_KIND", "STRAIGHT_FLUSH"};
    for (int i = 0; i < 9; i++) {
        if (name == order[i]) return i;
    }
    return 0;
}

static DynamicArray<int> highestRankCards(GameEngine& g) {
    const DynamicArray<Card>& hand = g.hand();
    int n = hand.size();
    bool taken[16];
    for (int i = 0; i < 16; i++) taken[i] = false;
    DynamicArray<int> picked;
    while (picked.size() < 5 && picked.size() < n) {
        int best = -1;
        for (int i = 0; i < n; i++) {
            if (taken[i]) continue;
            int rank = isGlitchCard(hand[i]) ? 0 : hand[i].rank;
            int bestRank = best < 0 ? -1 : (isGlitchCard(hand[best]) ? 0 : hand[best].rank);
            if (rank > bestRank) best = i;
        }
        taken[best] = true;
        picked.pushBack(best);
    }
    return picked;
}

static DynamicArray<int> chaseDiscard(GameEngine& g) {
    const DynamicArray<Card>& hand = g.hand();
    int n = hand.size();
    bool keep[16];
    for (int i = 0; i < 16; i++) keep[i] = false;
    int suitCount[4] = {0, 0, 0, 0};
    int rankCount[15];
    for (int r = 0; r < 15; r++) rankCount[r] = 0;
    for (int i = 0; i < n; i++) {
        if (isGlitchCard(hand[i])) continue;
        suitCount[hand[i].suit]++;
        rankCount[hand[i].rank]++;
    }
    int flushSuit = -1;
    for (int s = 0; s < 4; s++) {
        if (suitCount[s] >= 4) flushSuit = s;
    }
    int straightLow = -1;
    for (int low = 2; low <= 10 && flushSuit < 0; low++) {
        int present = 0;
        for (int r = low; r < low + 5; r++) {
            if (rankCount[r] > 0) present++;
        }
        if (present >= 4) straightLow = low;
    }
    bool rankKept[15];
    for (int r = 0; r < 15; r++) rankKept[r] = false;
    for (int i = 0; i < n; i++) {
        if (isGlitchCard(hand[i])) continue;
        int r = hand[i].rank;
        if (flushSuit >= 0) keep[i] = hand[i].suit == flushSuit;
        else if (straightLow >= 0) keep[i] = r >= straightLow && r < straightLow + 5 && !rankKept[r];
        else keep[i] = rankCount[r] >= 2;
        if (keep[i]) rankKept[r] = true;
    }
    DynamicArray<int> toss;
    for (int pass = 0; pass < 15 && toss.size() < 5; pass++) {
        for (int i = 0; i < n && toss.size() < 5; i++) {
            if (keep[i]) continue;
            int r = isGlitchCard(hand[i]) ? 0 : hand[i].rank;
            if (r == pass) toss.pushBack(i);
        }
    }
    return toss;
}

static int intentDamage(const Intent& intent) { return intent.effect == "ARMOR" ? 0 : intent.value; }

static void botCombatTurn(GameEngine& g, bool tactical) {
    if (!tactical) {
        g.playHand(highestRankCards(g), "STRIKE");
        return;
    }
    HandPreview p;
    DynamicArray<int> best = bestStrike(g);
    g.previewHand(best, p);
    Enemy enemy = g.combat().enemy;
    bool lethalStrike = p.strikeDamage >= enemy.hp + enemy.armor;
    while (!lethalStrike && handTier(p.handName) <= 1 && g.combat().discardsLeft > 0) {
        DynamicArray<int> toss = chaseDiscard(g);
        if (toss.isEmpty() || !g.discardCards(toss).ok) break;
        best = bestStrike(g);
        g.previewHand(best, p);
        lethalStrike = p.strikeDamage >= enemy.hp + enemy.armor;
    }
    int incoming = intentDamage(g.nextIntent()) - g.playerShield();
    bool heavy = incoming >= g.playerHp() || incoming * 4 >= g.playerMaxHp();
    g.playHand(best, !lethalStrike && heavy ? "GUARD" : "STRIKE");
}

static int botMove(GameEngine& g) {
    DynamicArray<int> moves = g.availableMoves();
    MapView map = g.mapView();
    if (g.playerHp() * 100 < g.playerMaxHp() * 60) {
        for (int i = 0; i < moves.size(); i++) {
            if (map.nodes[moves[i]].type == "CAMPFIRE") return moves[i];
        }
    }
    for (int i = 0; i < moves.size(); i++) {
        if (map.nodes[moves[i]].type != "ELITE") return moves[i];
    }
    return moves[0];
}

static void botClaimReward(GameEngine& g) {
    const RewardOffer& offer = g.rewardOffer();
    int choice = 0;
    for (int i = 0; i < offer.options.size(); i++) {
        if (offer.options[i].kind == "RELIC") {
            choice = i;
            break;
        }
    }
    if (!g.claimReward(choice, false).ok) g.claimReward(-1, true);
}

void testNewRun() {
    GameEngine g;
    CHECK(g.phase() == "NO_GAME");
    CHECK(!g.moveTo(1).ok);
    CHECK(g.newGame("", true, 1).code == "INVALID_NAME");
    CHECK(g.newGame("Ada", true, 7).ok);
    CHECK(g.phase() == "MAP");
    CHECK(g.act() == 1);
    CHECK(g.playerHp() == 45);
    CHECK(g.playerMaxHp() == 45);
    CHECK(g.playerShield() == 0);
    CHECK(g.masterDeckCount() == 52);
    DynamicArray<DllLink<Relic>> relics = g.relicLinks();
    CHECK(relics.size() == 1);
    CHECK(relics[0].value.id >= 1 && relics[0].value.id <= 6);
    CHECK(relics[0].value.effect != "X_MULT");
    CHECK(relics[0].value.effect != "SMALL_HAND_X");
    CHECK(g.shopItems().size() == 4);
    CHECK(countEvents(g, "GAME_STARTED") == 1);
}

void testStarterRelicVaries() {
    GameEngine g;
    int firstId = -1;
    bool varied = false;
    for (int seed = 1; seed <= 30; seed++) {
        g.newGame("Ada", true, seed);
        int id = g.relicLinks()[0].value.id;
        if (firstId < 0) firstId = id;
        else if (id != firstId) varied = true;
    }
    CHECK(varied);
}

void testSeededMapDeterminism() {
    GameEngine a;
    GameEngine b;
    a.newGame("A", true, 99);
    b.newGame("B", true, 99);
    MapView ma = a.mapView();
    MapView mb = b.mapView();
    CHECK(ma.nodes.size() == mb.nodes.size());
    bool same = ma.edges.size() == mb.edges.size();
    for (int i = 0; i < ma.nodes.size() && i < mb.nodes.size(); i++) {
        if (ma.nodes[i].type != mb.nodes[i].type || ma.nodes[i].label != mb.nodes[i].label) same = false;
    }
    CHECK(same);
    CHECK(a.relicLinks()[0].value.id == b.relicLinks()[0].value.id);
    DynamicArray<ShopItem> sa = a.shopItems();
    DynamicArray<ShopItem> sb = b.shopItems();
    bool sameShop = sa.size() == sb.size();
    for (int i = 0; i < sa.size() && i < sb.size(); i++) {
        if (sa[i].name != sb[i].name) sameShop = false;
    }
    CHECK(sameShop);
}

void testMapsVaryAcrossSeeds() {
    GameEngine g;
    g.newGame("A", true, 1);
    MapView first = g.mapView();
    bool typesDiffer = false;
    bool edgesDiffer = false;
    for (int seed = 2; seed <= 20; seed++) {
        g.newGame("A", true, seed);
        MapView other = g.mapView();
        if (other.edges.size() != first.edges.size()) edgesDiffer = true;
        for (int i = 0; i < other.edges.size() && i < first.edges.size(); i++) {
            if (other.edges[i].from != first.edges[i].from || other.edges[i].to != first.edges[i].to) edgesDiffer = true;
        }
        for (int i = 0; i < other.nodes.size(); i++) {
            if (other.nodes[i].type != first.nodes[i].type) typesDiffer = true;
        }
    }
    CHECK(typesDiffer);
    CHECK(edgesDiffer);
}

void testMapShape() {
    GameEngine g;
    bool sawCampfire = false;
    bool sawEvent = false;
    bool sawTreasure = false;
    bool sawElite = false;
    bool sawShop = false;
    for (int seed = 1; seed <= 40; seed++) {
        g.newGame("Map", true, seed);
        MapView map = g.mapView();
        CHECK(map.act == 1);
        CHECK(map.maxActs == 3);
        CHECK(map.dfsReachable);
        CHECK(map.bfsFound);
        CHECK(map.bfsShortestPath.size() >= 2);
        CHECK(map.bfsShortestPath[0] == map.currentNodeId);
        CHECK(map.bfsShortestPath[map.bfsShortestPath.size() - 1] == map.bossNodeId);
        CHECK(map.nodes[map.bossNodeId].type == "BOSS");
        CHECK(map.nodes[map.currentNodeId].type == "START");
        bool allReach = true;
        int maxLayer = 0;
        bool layersForward = true;
        for (int i = 0; i < map.nodes.size(); i++) {
            if (!map.reachableToBoss[i]) allReach = false;
            if (map.nodes[i].layer > maxLayer) maxLayer = map.nodes[i].layer;
            string t = map.nodes[i].type;
            if (t == "CAMPFIRE") sawCampfire = true;
            if (t == "EVENT") sawEvent = true;
            if (t == "TREASURE") sawTreasure = true;
            if (t == "ELITE") sawElite = true;
            if (t == "SHOP") sawShop = true;
        }
        for (int e = 0; e < map.edges.size(); e++) {
            if (map.nodes[map.edges[e].to].layer <= map.nodes[map.edges[e].from].layer) layersForward = false;
        }
        CHECK(allReach);
        CHECK(map.minFightsToBoss >= 2);
        CHECK(maxLayer == 5);
        CHECK(layersForward);
    }
    CHECK(sawCampfire);
    CHECK(sawEvent);
    CHECK(sawTreasure);
    CHECK(sawElite);
    CHECK(sawShop);
}

void testMoveValidation() {
    GameEngine g;
    g.newGame("Mover", true, 3);
    CHECK(g.moveTo(999).code == "INVALID_NODE");
    MapView map = g.mapView();
    CHECK(g.moveTo(map.bossNodeId).code == "NOT_ADJACENT");
    CHECK(g.playHand(DynamicArray<int>(), "STRIKE").code == "INVALID_PHASE");
    CHECK(g.holdPop().code == "INVALID_PHASE");
}

void testCombatEntry() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    CHECK(g.phase() == "COMBAT");
    CombatView c = g.combat();
    CHECK(c.active);
    CHECK(c.enemy.hp == c.enemy.maxHp);
    CHECK(c.enemy.maxHp > 0);
    CHECK(c.enemy.enrage == 0);
    CHECK(!c.enemy.archetype.empty());
    CHECK(g.hand().size() == g.handLimit());
    CHECK(g.hasNextIntent());
    DynamicArray<PQEntry<Intent>> queued = g.intentsHighestFirst();
    CHECK(queued.size() >= 3);
    CHECK(queued[0].value.id == g.nextIntent().id);
    for (int i = 1; i < queued.size(); i++) CHECK(queued[i - 1].priority > queued[i].priority);
    CHECK(!g.hasActiveDebuff());
    CHECK(g.availableMoves().isEmpty());
}

void testPreviewIsPure() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    DynamicArray<int> idx = bestStrike(g);
    int hpBefore = g.playerHp();
    int handBefore = g.hand().size();
    int enemyBefore = g.combat().enemy.hp;
    int goldBefore = g.gold();
    HandPreview p;
    CHECK(g.previewHand(idx, p).ok);
    CHECK(p.valid);
    CHECK(!p.handName.empty());
    CHECK(p.basePower > 0);
    CHECK(p.strikeDamage == p.basePower);
    CHECK(p.guardShield >= 3 + p.basePower / 7);
    CHECK(p.guardCounter == 0);
    CHECK(p.bonusSpadeDmg == 0);
    CHECK(p.bonusClubShield == 0);
    CHECK(p.bonusDiamondGold == 0);
    CHECK(!p.infix.empty());
    CHECK(g.playerHp() == hpBefore);
    CHECK(g.hand().size() == handBefore);
    CHECK(g.combat().enemy.hp == enemyBefore);
    CHECK(g.gold() == goldBefore);
    DynamicArray<int> bad;
    bad.pushBack(0);
    bad.pushBack(0);
    CHECK(g.previewHand(bad, p).code == "DUPLICATE_INDEX");
    DynamicArray<int> range;
    range.pushBack(99);
    CHECK(g.previewHand(range, p).code == "INVALID_INDEX");
}

void testStrikeMatchesPreview() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    DynamicArray<int> idx = bestStrike(g);
    HandPreview p;
    g.previewHand(idx, p);
    int enemyBefore = g.combat().enemy.hp;
    int armorBefore = g.combat().enemy.armor;
    CHECK(g.playHand(idx, "STRIKE").ok);
    ScoreEvent hit;
    CHECK(findEvent(g, "ENEMY_HIT", hit));
    CHECK(hit.deltaScore == p.strikeDamage);
    long long throughArmor = p.strikeDamage - armorBefore;
    if (throughArmor < 0) throughArmor = 0;
    if (g.phase() == "COMBAT") {
        CHECK(g.combat().enemy.hp == enemyBefore - throughArmor);
    } else {
        CHECK(throughArmor >= enemyBefore);
    }
    ScoreEvent score;
    CHECK(findEvent(g, "SCORE", score));
    CHECK(score.deltaScore == p.basePower);
    CHECK(g.expressionTrace().available);
    CHECK(g.expressionTrace().valid);
    CHECK(g.expressionTrace().matchesIncremental);
}

void testGuardStance() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    DynamicArray<int> one;
    one.pushBack(0);
    CHECK(g.playHand(one, "DEFEND").code == "INVALID_STANCE");
    HandPreview p;
    g.previewHand(one, p);
    int enemyHp = g.combat().enemy.hp;
    int enemyArmor = g.combat().enemy.armor;
    CHECK(g.playHand(one, "GUARD").ok);
    ScoreEvent shield;
    CHECK(findEvent(g, "SHIELD_GAIN", shield));
    CHECK(shield.deltaScore == p.guardShield);
    ScoreEvent hit;
    CHECK(!findEvent(g, "ENEMY_HIT", hit));
    CHECK(g.combat().enemy.hp == enemyHp);
    CHECK(g.combat().enemy.armor >= enemyArmor);
}

static int expectedScoringCards(const string& handName) {
    if (handName == "HIGH_CARD") return 1;
    if (handName == "PAIR") return 2;
    if (handName == "THREE_OF_A_KIND") return 3;
    if (handName == "TWO_PAIR" || handName == "FOUR_OF_A_KIND") return 4;
    return 5;
}

void testOnlyHandCardsScore() {
    GameEngine g;
    bool seen[9];
    for (int i = 0; i < 9; i++) seen[i] = false;
    int mismatches = 0;
    int kickerPulses = 0;
    int plays = 0;
    for (int seed = 1; seed <= 60; seed++) {
        if (!seedWith(g, "COMBAT", seed)) continue;
        for (int turn = 0; turn < 4 && g.phase() == "COMBAT"; turn++) {
            DynamicArray<int> top = highestRankCards(g);
            DynamicArray<Card> before = g.hand();
            HandPreview p;
            g.previewHand(top, p);
            g.playHand(top, "GUARD");
            plays++;
            int pulses = 0;
            for (int e = 0; e < g.events().size(); e++) {
                const ScoreEvent& ev = g.events()[e];
                bool glitch = ev.sourceIndex >= 0 && ev.sourceIndex < before.size() && isGlitchCard(before[ev.sourceIndex]);
                if (ev.type == "CARD" || (ev.type == "CARD_DEBUFFED" && !glitch)) pulses++;
            }
            int glitches = 0;
            for (int i = 0; i < top.size(); i++) {
                if (isGlitchCard(before[top[i]])) glitches++;
            }
            int expected = expectedScoringCards(p.handName);
            if (expected > top.size() - glitches) expected = top.size() - glitches;
            if (pulses != expected) mismatches++;
            if (pulses < top.size() - glitches && expected == 5) kickerPulses++;
            seen[handTier(p.handName)] = true;
        }
    }
    CHECK(plays > 100);
    CHECK(mismatches == 0);
    CHECK(kickerPulses == 0);
    CHECK(seen[0]);
    CHECK(seen[1]);
    CHECK(seen[2]);
}

void testIntentRhythm() {
    GameEngine g;
    int checked = 0;
    for (int seed = 1; seed <= 40 && checked < 10; seed++) {
        if (!seedWith(g, "COMBAT", seed)) continue;
        DynamicArray<PQEntry<Intent>> cycle = g.intentsHighestFirst();
        CHECK(cycle.size() == 3);
        if (cycle.size() != 3) continue;
        int moderate = cycle[0].value.value;
        int spike = cycle[2].value.value;
        CHECK(cycle[0].value.id == 1);
        CHECK(cycle[2].value.effect == "ATTACK");
        CHECK(spike >= moderate * 2);
        DynamicArray<int> one;
        one.pushBack(0);
        for (int turn = 0; turn < 3 && g.phase() == "COMBAT"; turn++) {
            Intent upcoming = g.nextIntent();
            CHECK(upcoming.id == cycle[turn].value.id);
            g.playHand(one, "GUARD");
        }
        checked++;
    }
    CHECK(checked >= 5);
}

void testDiscardsDoNotRefill() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 3));
    CHECK(g.combat().discardsLeft == 3);
    DynamicArray<int> one;
    one.pushBack(0);
    while (g.combat().discardsLeft > 0) CHECK(g.discardCards(one).ok);
    CHECK(g.discardCards(one).code == "NO_DISCARDS");
    for (int turn = 0; turn < 3 && g.phase() == "COMBAT"; turn++) {
        g.playHand(one, "GUARD");
        if (g.phase() == "COMBAT") CHECK(g.combat().discardsLeft == 0);
    }
}

void testShieldResetsEachTurn() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    DynamicArray<int> one;
    one.pushBack(0);
    g.playHand(one, "GUARD");
    if (g.phase() == "COMBAT") {
        int relicShield = 0;
        DynamicArray<DllLink<Relic>> relics = g.relicLinks();
        for (int i = 0; i < relics.size(); i++) {
            if (relics[i].value.effect == "START_SHIELD") relicShield += relics[i].value.value;
            if (relics[i].value.effect == "SHIELD_BASH") relicShield += 8;
        }
        CHECK(g.playerShield() == relicShield);
    }
}

void testEnemyTurnAndEnrage() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    Intent first = g.nextIntent();
    DynamicArray<PQEntry<Intent>> before = g.intentsHighestFirst();
    DynamicArray<int> one;
    one.pushBack(0);
    g.playHand(one, "GUARD");
    if (g.phase() != "COMBAT") return;
    ScoreEvent intentEvent;
    CHECK(findEvent(g, "BOSS_INTENT", intentEvent));
    CHECK(intentEvent.sourceIndex == first.id);
    CHECK(g.nextIntent().id != first.id);
    CHECK(g.combat().enemy.enrage == 1);
    DynamicArray<PQEntry<Intent>> after = g.intentsHighestFirst();
    CHECK(after.size() == before.size());
    for (int i = 0; i < after.size(); i++) {
        Intent now = after[i].value;
        for (int j = 0; j < before.size(); j++) {
            if (before[j].value.id != now.id) continue;
            int step = now.effect == "ARMOR" ? 5 : 1;
            CHECK(now.value == before[j].value.value + step);
            CHECK(now.description.find(to_string(now.value)) != string::npos);
        }
    }
}

void testHoldStackLifo() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    int handSize = g.hand().size();
    CHECK(g.holdPop().code == "HOLD_STACK_EMPTY");
    CHECK(g.holdPush(99).code == "INVALID_INDEX");
    int firstId = g.hand()[0].id;
    CHECK(g.holdPush(0).ok);
    CHECK(g.hand().size() == handSize - 1);
    int secondId = g.hand()[0].id;
    CHECK(g.holdPush(0).ok);
    int thirdId = g.hand()[0].id;
    CHECK(g.holdPush(0).ok);
    CHECK(g.holdStackCards().size() == 3);
    CHECK(g.holdStackCards()[0].id == thirdId);
    CHECK(g.holdPush(0).code == "HOLD_STACK_FULL");
    CHECK(g.hand().size() == handSize - 3);
    CHECK(g.holdPop().ok);
    CHECK(g.hand()[g.hand().size() - 1].id == thirdId);
    CHECK(g.holdPop().ok);
    CHECK(g.hand()[g.hand().size() - 1].id == secondId);
    CHECK(g.holdStackCards().size() == 1);
    CHECK(g.holdStackCards()[0].id == firstId);
}

void testHoldSurvivesTurn() {
    GameEngine g;
    CHECK(seedWith(g, "COMBAT", 1));
    int heldId = g.hand()[0].id;
    g.holdPush(0);
    DynamicArray<int> one;
    one.pushBack(0);
    g.playHand(one, "GUARD");
    if (g.phase() != "COMBAT") return;
    CHECK(g.holdStackCards().size() == 1);
    CHECK(g.holdStackCards()[0].id == heldId);
    CHECK(g.hand().size() == g.handLimit());
}

void testEliteHasDebuffWheel() {
    GameEngine g;
    CHECK(seedWith(g, "ELITE", 1));
    CHECK(g.phase() == "COMBAT");
    CHECK(g.combat().isElite);
    CHECK(g.hasActiveDebuff());
    CHECK(g.bossWheel().size() == 3);
    bool hasRotate = false;
    DynamicArray<PQEntry<Intent>> queued = g.intentsHighestFirst();
    for (int i = 0; i < queued.size(); i++) {
        if (queued[i].value.effect == "ROTATE") hasRotate = true;
    }
    CHECK(hasRotate);
    int wheelBefore = g.activeDebuff().id;
    DynamicArray<int> one;
    one.pushBack(0);
    g.playHand(one, "GUARD");
    if (g.phase() == "COMBAT") {
        CHECK(countEvents(g, "DEBUFF_ROTATE") == 1);
        CHECK(g.activeDebuff().id != wheelBefore || g.bossWheel().size() == 1);
    }
}

void testRewardDraft() {
    GameEngine g;
    bool reached = false;
    for (int seed = 1; seed < 40 && !reached; seed++) {
        g.newGame("Draft", true, seed);
        if (!travelTo(g, "COMBAT")) continue;
        int guard = 0;
        while (g.phase() == "COMBAT" && guard++ < 60) g.playHand(bestStrike(g), "STRIKE");
        if (g.phase() == "REWARD") reached = true;
    }
    CHECK(reached);
    if (!reached) return;
    const RewardOffer& offer = g.rewardOffer();
    CHECK(offer.active);
    CHECK(offer.options.size() >= 2 && offer.options.size() <= 3);
    CHECK(offer.goldEarned > 0);
    CHECK(g.availableMoves().isEmpty());
    CHECK(g.claimReward(9, false).code == "INVALID_INDEX");
    int cardChoice = -1;
    for (int i = 0; i < offer.options.size(); i++) {
        if (offer.options[i].kind == "CARD") cardChoice = i;
    }
    CHECK(cardChoice >= 0);
    int deckBefore = g.masterDeckCount();
    string enhancement = offer.options[cardChoice].card.enhancement;
    CHECK(enhancement == "REINFORCED" || enhancement == "FOIL" || enhancement == "VAMPIRIC");
    CHECK(g.claimReward(cardChoice, false).ok);
    CHECK(g.masterDeckCount() == deckBefore + 1);
    CHECK(g.phase() == "MAP");
    CHECK(g.claimReward(0, false).code == "INVALID_PHASE");
    CHECK(g.maxHeapView().size >= 1);
    CHECK(g.maxHeapView().valid);
    CHECK(g.minHeapView().valid);
}

void testRewardSkip() {
    GameEngine g;
    bool reached = false;
    for (int seed = 1; seed < 40 && !reached; seed++) {
        g.newGame("Skip", true, seed);
        if (!travelTo(g, "COMBAT")) continue;
        int guard = 0;
        while (g.phase() == "COMBAT" && guard++ < 60) g.playHand(bestStrike(g), "STRIKE");
        if (g.phase() == "REWARD") reached = true;
    }
    CHECK(reached);
    if (!reached) return;
    int goldBefore = g.gold();
    int bonus = g.rewardOffer().skipBonusGold;
    int deckBefore = g.masterDeckCount();
    CHECK(g.claimReward(-1, true).ok);
    CHECK(g.gold() == goldBefore + bonus);
    CHECK(g.masterDeckCount() == deckBefore);
}

void testCampfire() {
    GameEngine g;
    CHECK(seedWith(g, "CAMPFIRE", 1));
    CHECK(g.phase() == "CAMPFIRE");
    CHECK(g.campfireState().active);
    CHECK(g.campfireState().healAmount == (g.playerMaxHp() * 30) / 100);
    CHECK(g.moveTo(0).code == "INVALID_PHASE");
    CHECK(g.campfireAction("NAP", -1).code == "INVALID_ACTION");
    CHECK(g.campfireAction("PRUNE", 123456).code == "INVALID_CARD");
    int deckBefore = g.masterDeckCount();
    int victim = g.masterDeckCards()[3].id;
    CHECK(g.campfireAction("PRUNE", victim).ok);
    CHECK(g.masterDeckCount() == deckBefore - 1);
    DynamicArray<Card> deck = g.masterDeckCards();
    bool stillThere = false;
    for (int i = 0; i < deck.size(); i++) {
        if (deck[i].id == victim) stillThere = true;
    }
    CHECK(!stillThere);
    CHECK(g.phase() == "MAP");
}

void testCampfireRest() {
    GameEngine g;
    CHECK(seedWith(g, "CAMPFIRE", 1));
    int hpBefore = g.playerHp();
    int expected = hpBefore + g.campfireState().healAmount;
    if (expected > g.playerMaxHp()) expected = g.playerMaxHp();
    CHECK(g.campfireAction("REST", -1).ok);
    CHECK(g.playerHp() == expected);
    CHECK(g.phase() == "MAP");
}

void testMysteryEvent() {
    GameEngine g;
    CHECK(seedWith(g, "EVENT", 1));
    CHECK(g.phase() == "EVENT");
    const EventEncounter& ev = g.eventEncounter();
    CHECK(ev.active);
    CHECK(!ev.title.empty());
    CHECK(ev.choices.size() == 3);
    CHECK(g.chooseEvent(7).code == "INVALID_INDEX");
    CHECK(g.chooseEvent(2).ok);
    CHECK(g.eventEncounter().resolved);
    CHECK(!g.eventEncounter().resolutionText.empty());
    CHECK(g.chooseEvent(2).code == "ALREADY_RESOLVED");
    CHECK(g.leaveEvent().ok);
    CHECK(g.phase() == "MAP");
}

void testTreasure() {
    GameEngine g;
    bool found = false;
    for (int seed = 1; seed < 80 && !found; seed++) {
        g.newGame("Loot", true, seed);
        int goldBefore = g.gold();
        if (travelTo(g, "TREASURE") && g.phase() == "REWARD") {
            found = true;
            CHECK(g.gold() > goldBefore);
            bool hasRelic = false;
            for (int i = 0; i < g.rewardOffer().options.size(); i++) {
                if (g.rewardOffer().options[i].kind == "RELIC") hasRelic = true;
            }
            CHECK(hasRelic);
        }
    }
    CHECK(found);
}

void testShop() {
    GameEngine g;
    CHECK(seedWith(g, "SHOP", 1));
    CHECK(g.phase() == "SHOP");
    CHECK(g.shopOpen());
    CHECK(g.buy(9).code == "INVALID_SLOT");
    CHECK(!g.availableMoves().isEmpty());
    int deckBefore = g.masterDeckCount();
    int goldBefore = g.gold();
    if (goldBefore >= g.shopPruneCost()) {
        CHECK(g.shopPrune(g.masterDeckCards()[0].id).ok);
        CHECK(g.masterDeckCount() == deckBefore - 1);
        CHECK(g.gold() == goldBefore - g.shopPruneCost());
    }
    DynamicArray<ShopItem> items = g.shopItems();
    int cheapest = -1;
    for (int i = 0; i < items.size(); i++) {
        if (items[i].cost <= g.gold() && (cheapest < 0 || items[i].cost < items[cheapest].cost)) cheapest = i;
    }
    if (cheapest >= 0) {
        int gold = g.gold();
        int cost = items[cheapest].cost;
        CHECK(g.buy(cheapest).ok);
        CHECK(g.gold() == gold - cost);
        CHECK(g.shopItems().size() == 4);
        CHECK(countEvents(g, "RESTOCK") == 1);
    }
    g.newGame("Broke", true, 5);
    CHECK(g.shopPrune(0).code == "NOT_IN_SHOP");
}

static bool isServiceType(const string& t) { return t == "SHOP" || t == "CAMPFIRE" || t == "TREASURE"; }

void testMapGenerationRules() {
    GameEngine g;
    int badLoad = 0, badShape = 0, layer0Fan = 0, fewExits = 0, noIncoming = 0, badEdge = 0, missingRoom = 0;
    int fewElites = 0, combatOut = 0, flatOpener = 0, prepBad = 0, layerRepeat = 0, dupNames = 0, noShortcut = 0;
    int notShorter = 0, bfsSkipsNoShortcut = 0, bossRisk = 0, badRisk = 0, unreachable = 0, fewFights = 0, forcedSame = 0;
    int shortcutMaps[4] = {0, 0, 0, 0};
    for (int act = 1; act <= 3; act++) {
        for (int seed = 1; seed <= 5000; seed++) {
            g.newGame("Rules", true, seed);
            if (act > 1 && !g.loadActMap(act).ok) badLoad++;
            MapView map = g.mapView();
            if (map.act != act) badLoad++;
            int n = map.nodes.size();
            if (n != 14 || map.currentNodeId != 0 || map.bossNodeId != 13) {
                badShape++;
                continue;
            }
            int outNormal[14];
            int inCount[14];
            for (int i = 0; i < n; i++) {
                outNormal[i] = 0;
                inCount[i] = 0;
            }
            int shortcuts = 0;
            for (int e = 0; e < map.edges.size(); e++) {
                MapEdge edge = map.edges[e];
                int la = map.nodes[edge.from].layer;
                int lb = map.nodes[edge.to].layer;
                int ra = la == 0 ? 1 : (la == 5 ? 1 : (edge.from - 1) % 3);
                int rb = lb == 0 ? 1 : (lb == 5 ? 1 : (edge.to - 1) % 3);
                int rowGap = ra > rb ? ra - rb : rb - ra;
                inCount[edge.to]++;
                if (edge.isShortcut) {
                    shortcuts++;
                    if (lb - la != 2 || (la != 1 && la != 2) || rowGap > 1) badEdge++;
                } else {
                    outNormal[edge.from]++;
                    if (lb - la != 1) badEdge++;
                    if (la >= 1 && lb <= 4 && rowGap > 1) badEdge++;
                }
            }
            if (outNormal[0] != 3) layer0Fan++;
            for (int id = 1; id <= 9; id++) {
                if (outNormal[id] < 2) fewExits++;
            }
            for (int id = 1; id <= 13; id++) {
                if (inCount[id] < 1) noIncoming++;
            }
            int shops = 0, camps = 0, events = 0, treasures = 0, elites = 0, combats = 0;
            for (int id = 1; id <= 12; id++) {
                string t = map.nodes[id].type;
                if (t == "SHOP") shops++;
                if (t == "CAMPFIRE") camps++;
                if (t == "EVENT") events++;
                if (t == "TREASURE") treasures++;
                if (t == "ELITE") elites++;
                if (t == "COMBAT") combats++;
                bool risky = t == "ELITE" || t == "TREASURE";
                if (map.nodes[id].riskTier != (risky ? 1 : 0)) badRisk++;
            }
            if (shops < 1 || camps < 1 || events < 1 || treasures < 1) missingRoom++;
            if (elites < 2) fewElites++;
            if (combats < 4 || combats > 5) combatOut++;
            if (map.nodes[1].type == map.nodes[2].type && map.nodes[2].type == map.nodes[3].type) flatOpener++;
            string p0 = map.nodes[10].type, p1 = map.nodes[11].type, p2 = map.nodes[12].type;
            bool prepDistinct = p0 != p1 && p1 != p2 && p0 != p2;
            int prepCamp = (p0 == "CAMPFIRE") + (p1 == "CAMPFIRE") + (p2 == "CAMPFIRE");
            int prepShop = (p0 == "SHOP") + (p1 == "SHOP") + (p2 == "SHOP");
            int prepOdd = (p0 == "EVENT" || p0 == "TREASURE") + (p1 == "EVENT" || p1 == "TREASURE") + (p2 == "EVENT" || p2 == "TREASURE");
            if (!prepDistinct || prepCamp != 1 || prepShop != 1 || prepOdd != 1) prepBad++;
            for (int layer = 1; layer <= 4; layer++) {
                int base = 1 + (layer - 1) * 3;
                for (int i = 0; i < 3; i++) {
                    for (int j = i + 1; j < 3; j++) {
                        string t = map.nodes[base + i].type;
                        if (t == map.nodes[base + j].type && isServiceType(t)) layerRepeat++;
                    }
                }
            }
            for (int i = 0; i < n; i++) {
                for (int j = i + 1; j < n; j++) {
                    if (map.nodes[i].label == map.nodes[j].label) dupNames++;
                }
            }
            if (shortcuts < 1 || shortcuts > 2) noShortcut++;
            else shortcutMaps[shortcuts]++;
            if (!map.bfsFound || map.bfsShortestPath.size() >= 6) notShorter++;
            bool pathUsesShortcut = false;
            for (int k = 0; k + 1 < map.bfsShortestPath.size(); k++) {
                for (int e = 0; e < map.edges.size(); e++) {
                    if (map.edges[e].from == map.bfsShortestPath[k] && map.edges[e].to == map.bfsShortestPath[k + 1] &&
                        map.edges[e].isShortcut) {
                        pathUsesShortcut = true;
                    }
                }
            }
            if (!pathUsesShortcut) bfsSkipsNoShortcut++;
            if (map.nodes[13].riskTier != 0 || map.nodes[0].riskTier != 0) bossRisk++;
            bool allReach = map.dfsReachable;
            for (int i = 0; i < n; i++) {
                if (!map.reachableToBoss[i]) allReach = false;
            }
            if (!allReach) unreachable++;
            if (map.minFightsToBoss < 2) fewFights++;
            for (int id = 1; id <= 9; id++) {
                bool varied = false;
                for (int e = 0; e < map.edges.size(); e++) {
                    if (map.edges[e].from == id && map.nodes[map.edges[e].to].type != map.nodes[id].type) varied = true;
                }
                if (!varied) forcedSame++;
            }
        }
    }
    CHECK(badLoad == 0);
    CHECK(badShape == 0);
    CHECK(layer0Fan == 0);
    CHECK(fewExits == 0);
    CHECK(noIncoming == 0);
    CHECK(badEdge == 0);
    CHECK(missingRoom == 0);
    CHECK(fewElites == 0);
    CHECK(combatOut == 0);
    CHECK(flatOpener == 0);
    CHECK(prepBad == 0);
    CHECK(layerRepeat == 0);
    CHECK(dupNames == 0);
    CHECK(noShortcut == 0);
    CHECK(shortcutMaps[1] > 0);
    CHECK(shortcutMaps[2] > 0);
    CHECK(notShorter == 0);
    CHECK(bfsSkipsNoShortcut == 0);
    CHECK(bossRisk == 0);
    CHECK(badRisk == 0);
    CHECK(unreachable == 0);
    CHECK(fewFights == 0);
    CHECK(forcedSame == 0);
}

void testLoadActMapGuards() {
    GameEngine g;
    g.newGame("Loader", true, 5);
    CHECK(g.loadActMap(0).code == "INVALID_FIELD");
    CHECK(g.loadActMap(4).code == "INVALID_FIELD");
    CHECK(g.loadActMap(3).ok);
    CHECK(g.act() == 3);
    CHECK(g.mapView().nodes[g.mapView().bossNodeId].label == "The Stack Tyrant");
    CHECK(seedWith(g, "COMBAT", 5));
    CHECK(g.phase() == "COMBAT");
    CHECK(g.loadActMap(2).code == "INVALID_PHASE");
}

void testEveryMapHasShopAndCampfire() {
    GameEngine g;
    int missingShop = 0;
    int missingCampfire = 0;
    for (int seed = 1; seed <= 600; seed++) {
        g.newGame("Guarantee", true, seed);
        MapView map = g.mapView();
        int shops = 0;
        int campfires = 0;
        for (int i = 0; i < map.nodes.size(); i++) {
            if (map.nodes[i].type == "SHOP") shops++;
            if (map.nodes[i].type == "CAMPFIRE") campfires++;
        }
        if (shops == 0) missingShop++;
        if (campfires == 0) missingCampfire++;
        CHECK(map.minFightsToBoss >= 2);
    }
    CHECK(missingShop == 0);
    CHECK(missingCampfire == 0);
}

void testExpandedDrawCapped() {
    GameEngine g;
    bool rejected = false;
    for (int seed = 1; seed <= 400 && !rejected; seed++) {
        g.newGame("Cap", true, seed);
        if (!travelTo(g, "SHOP") || g.phase() != "SHOP") continue;
        for (int round = 0; round < 6 && !rejected; round++) {
            DynamicArray<ShopItem> stock = g.shopItems();
            int pick = -1;
            for (int i = 0; i < stock.size(); i++) {
                if (stock[i].kind == "EXTRA_HAND" && stock[i].cost <= g.gold()) pick = i;
            }
            if (pick < 0) break;
            int goldBefore = g.gold();
            ActionResult result = g.buy(pick);
            if (!result.ok) {
                CHECK(result.code == "HAND_FULL");
                CHECK(g.gold() == goldBefore);
                CHECK(g.handLimit() == 10);
                rejected = true;
            }
            CHECK(g.bonusHands() <= 2);
        }
    }
    CHECK(rejected);
}

void testStabilizeCoreMatchesText() {
    GameEngine g;
    bool found = false;
    for (int seed = 1; seed <= 400 && !found; seed++) {
        g.newGame("Evt", true, seed);
        if (!travelTo(g, "EVENT") || g.phase() != "EVENT" || g.eventEncounter().eventId != 4) continue;
        found = true;
        string text = g.eventEncounter().choices[1].description;
        CHECK(text.find("Discard") == string::npos);
        int discards = g.bonusDiscards();
        CHECK(g.chooseEvent(1).ok);
        CHECK(g.bonusDiscards() == discards);
    }
    CHECK(found);
}

void testRelicSwapOrderMatters() {
    GameEngine g;
    g.newGame("Swap", true, 1);
    CHECK(g.swapRelics(0, 0).code == "INVALID_INDEX");
    CHECK(g.swapRelics(0, 5).code == "INVALID_INDEX");
}

void testFullRunsTerminate() {
    GameEngine g;
    int victories = 0;
    int gameOvers = 0;
    int reachedAct2 = 0;
    for (int seed = 1; seed <= 30; seed++) {
        g.newGame("Run", true, seed);
        int steps = 0;
        int maxAct = 1;
        while (steps++ < 3000) {
            string ph = g.phase();
            if (ph == "VICTORY" || ph == "GAME_OVER") break;
            if (ph == "MAP" || ph == "SHOP") {
                DynamicArray<int> moves = g.availableMoves();
                if (moves.isEmpty()) break;
                g.moveTo(moves[seed % moves.size()]);
            } else if (ph == "COMBAT") {
                CHECK(g.playerHp() > 0);
                g.playHand(bestStrike(g), "STRIKE");
            } else if (ph == "REWARD") {
                g.claimReward(0, false);
                if (g.phase() == "REWARD") g.claimReward(-1, true);
            } else if (ph == "CAMPFIRE") {
                g.campfireAction("REST", -1);
            } else if (ph == "EVENT") {
                g.chooseEvent(2);
                g.leaveEvent();
            } else {
                break;
            }
            if (g.act() > maxAct) {
                maxAct = g.act();
                CHECK(g.phase() == "MAP");
                CHECK(g.mapView().act == maxAct);
                CHECK(g.mapView().dfsReachable);
                CHECK(g.mapView().minFightsToBoss >= 2);
            }
            CHECK(g.playerHp() >= 0);
            CHECK(g.playerHp() <= g.playerMaxHp());
        }
        if (g.phase() == "VICTORY") victories++;
        if (g.phase() == "GAME_OVER") {
            gameOvers++;
            CHECK(g.playerHp() == 0);
        }
        if (maxAct >= 2) reachedAct2++;
    }
    CHECK(victories + gameOvers == 30);
    CHECK(reachedAct2 > 0);
    CHECK(gameOvers > 0);
}

void testActScaling() {
    GameEngine g;
    long long hpByAct[4] = {0, 0, 0, 0};
    int countByAct[4] = {0, 0, 0, 0};
    int dmgByAct[4] = {0, 0, 0, 0};
    for (int seed = 1; seed <= 40; seed++) {
        g.newGame("Scale", true, seed);
        int steps = 0;
        while (steps++ < 3000) {
            string ph = g.phase();
            if (ph == "VICTORY" || ph == "GAME_OVER") break;
            if (ph == "MAP" || ph == "SHOP") {
                DynamicArray<int> moves = g.availableMoves();
                if (moves.isEmpty()) break;
                g.moveTo(botMove(g));
                if (g.phase() == "COMBAT" && g.combat().nodeType == "COMBAT") {
                    int a = g.act();
                    hpByAct[a] += g.combat().enemy.maxHp;
                    countByAct[a]++;
                    DynamicArray<PQEntry<Intent>> queued = g.intentsHighestFirst();
                    for (int i = 0; i < queued.size(); i++) {
                        if (queued[i].value.effect == "ATTACK" && queued[i].value.value > dmgByAct[a]) {
                            dmgByAct[a] = queued[i].value.value;
                        }
                    }
                }
            } else if (ph == "COMBAT") {
                botCombatTurn(g, true);
            } else if (ph == "REWARD") {
                botClaimReward(g);
            } else if (ph == "CAMPFIRE") {
                g.campfireAction("REST", -1);
            } else if (ph == "EVENT") {
                g.leaveEvent();
            } else {
                break;
            }
        }
    }
    CHECK(countByAct[1] > 0);
    CHECK(countByAct[2] > 0);
    if (countByAct[1] > 0 && countByAct[2] > 0) {
        CHECK(hpByAct[2] / countByAct[2] > 2 * (hpByAct[1] / countByAct[1]));
        CHECK(dmgByAct[2] > dmgByAct[1]);
    }
    if (countByAct[2] > 0 && countByAct[3] > 0) {
        CHECK(hpByAct[3] / countByAct[3] > hpByAct[2] / countByAct[2]);
        CHECK(dmgByAct[3] > dmgByAct[2]);
    }
}

void testGlitchCardsBlankChips() {
    Card glitch;
    glitch.id = 900;
    glitch.rank = 0;
    glitch.suit = 4;
    glitch.enhancement = "GLITCH";
    CHECK(isGlitchCard(glitch));
    CHECK(cardChips(glitch) == 0);
    CHECK(cardLabel(glitch) == "GLITCH");
    Card foil;
    foil.rank = 14;
    foil.suit = 0;
    foil.enhancement = "FOIL";
    CHECK(cardChips(foil) == 23);
    Card reinforced;
    reinforced.rank = 5;
    reinforced.suit = 1;
    reinforced.enhancement = "REINFORCED";
    CHECK(cardChips(reinforced) == 13);
}

static bool playActOne(GameEngine& g, int seed, bool tactical, int& endHp) {
    g.newGame("Sim", true, seed);
    endHp = 0;
    for (int steps = 0; steps < 4000; steps++) {
        string ph = g.phase();
        if (ph == "GAME_OVER" || ph == "VICTORY") return false;
        if (ph == "MAP" || ph == "SHOP") {
            DynamicArray<int> moves = g.availableMoves();
            if (moves.isEmpty()) return false;
            g.moveTo(botMove(g));
        } else if (ph == "COMBAT") {
            botCombatTurn(g, tactical);
        } else if (ph == "REWARD") {
            if (g.rewardOffer().actCleared) {
                endHp = g.playerHp();
                return true;
            }
            botClaimReward(g);
        } else if (ph == "CAMPFIRE") {
            g.campfireAction("REST", -1);
        } else if (ph == "EVENT") {
            g.leaveEvent();
        } else {
            return false;
        }
    }
    return false;
}

void testMultipliersOnlyFromEliteBossShop() {
    GameEngine g;
    int checkedOffers = 0;
    int earlyMultipliers = 0;
    for (int seed = 1; seed <= 120; seed++) {
        g.newGame("Mult", true, seed);
        string lastRoom;
        for (int steps = 0; steps < 4000; steps++) {
            string ph = g.phase();
            if (ph == "GAME_OVER" || ph == "VICTORY" || g.act() > 1) break;
            if (ph == "MAP" || ph == "SHOP") {
                if (g.availableMoves().isEmpty()) break;
                int target = botMove(g);
                lastRoom = g.mapView().nodes[target].type;
                g.moveTo(target);
            } else if (ph == "COMBAT") {
                botCombatTurn(g, true);
            } else if (ph == "REWARD") {
                if (lastRoom == "COMBAT" || lastRoom == "TREASURE") {
                    checkedOffers++;
                    const RewardOffer& offer = g.rewardOffer();
                    for (int i = 0; i < offer.options.size(); i++) {
                        string effect = offer.options[i].relic.effect;
                        if (offer.options[i].kind == "RELIC" && (effect == "X_MULT" || effect == "SMALL_HAND_X")) earlyMultipliers++;
                    }
                }
                botClaimReward(g);
            } else if (ph == "CAMPFIRE") {
                g.campfireAction("REST", -1);
            } else if (ph == "EVENT") {
                g.leaveEvent();
            } else {
                break;
            }
        }
    }
    CHECK(checkedOffers > 150);
    CHECK(earlyMultipliers == 0);
}

void testActOneBalanceSimulation() {
    GameEngine g;
    const int SEEDS = 200;
    int cleared[2] = {0, 0};
    long long hpSum[2] = {0, 0};
    for (int bot = 0; bot < 2; bot++) {
        for (int seed = 1; seed <= SEEDS; seed++) {
            int endHp = 0;
            if (playActOne(g, seed, bot == 1, endHp)) {
                cleared[bot]++;
                hpSum[bot] += endHp;
            }
        }
    }
    const char* names[2] = {"naive", "tactical"};
    for (int bot = 0; bot < 2; bot++) {
        double rate = 100.0 * cleared[bot] / SEEDS;
        double avgAll = (double)hpSum[bot] / SEEDS;
        double avgCleared = cleared[bot] > 0 ? (double)hpSum[bot] / cleared[bot] : 0.0;
        cout << "SIM act1 " << names[bot] << ": cleared " << cleared[bot] << "/" << SEEDS << " (" << rate
             << "%), avg end HP " << avgAll << " over all runs, " << avgCleared << " over clears (max " << g.playerMaxHp()
             << ")" << endl;
    }
    CHECK(cleared[0] * 2 < SEEDS);
    CHECK(cleared[1] >= cleared[0] + SEEDS / 4);
    CHECK(cleared[1] > 0);
    CHECK(hpSum[1] * 10 <= (long long)cleared[1] * 45 * 8);
}

int main() {
    testNewRun();
    testStarterRelicVaries();
    testSeededMapDeterminism();
    testMapsVaryAcrossSeeds();
    testMapShape();
    testMoveValidation();
    testCombatEntry();
    testPreviewIsPure();
    testStrikeMatchesPreview();
    testGuardStance();
    testShieldResetsEachTurn();
    testEnemyTurnAndEnrage();
    testHoldStackLifo();
    testHoldSurvivesTurn();
    testEliteHasDebuffWheel();
    testRewardDraft();
    testRewardSkip();
    testCampfire();
    testCampfireRest();
    testMysteryEvent();
    testTreasure();
    testShop();
    testEveryMapHasShopAndCampfire();
    testMapGenerationRules();
    testLoadActMapGuards();
    testExpandedDrawCapped();
    testStabilizeCoreMatchesText();
    testRelicSwapOrderMatters();
    testFullRunsTerminate();
    testActScaling();
    testGlitchCardsBlankChips();
    testOnlyHandCardsScore();
    testIntentRhythm();
    testDiscardsDoNotRefill();
    testMultipliersOnlyFromEliteBossShop();
    testActOneBalanceSimulation();
    cout << "passed=" << passed << " failed=" << failed << endl;
    return failed == 0 ? 0 : 1;
}
