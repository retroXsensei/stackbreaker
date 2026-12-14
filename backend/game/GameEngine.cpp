#include "GameEngine.h"
#include <chrono>
#include <cmath>
#include <cstdlib>

using namespace std;

static const int BASE_HAND_LIMIT = 8;
static const int MAX_HAND_LIMIT = 10;
static const int RELIC_LIMIT = 6;
static const int HOLD_LIMIT = 3;
static const int SHOP_SLOTS = 4;
static const int SHOP_PRUNE_COST = 5;
static const int HAND_RULE_BUCKETS = 11;
static const int MAX_PLAY = 5;
static const int BASE_DISCARDS = 3;
static const int START_HP = 45;
static const int START_GOLD = 12;
static const int BENCHMARK_MAX = 10000;
static const int NAME_MAX = 24;
static const long long SCORE_MAX = 1000000000LL;
static const int EXTRA_HAND_ID = 101;
static const int EXTRA_DISCARD_ID = 102;
static const int HEAL_POTION_ID = 103;
static const int MAX_ACTS = 3;
static const int GUARD_BASE_SHIELD = 3;
static const int GUARD_POWER_DIVISOR = 7;
static const int SIPHON_HEAL_PER_ACT = 15;
static const int NORMAL_HP[3] = {260, 700, 1300};
static const int ELITE_HP[3] = {420, 1050, 1900};
static const int BOSS_HP[3] = {720, 1500, 2700};
static const int MODERATE_HIT[3] = {8, 10, 15};
static const int SETUP_HIT[3] = {3, 5, 8};
static const int SPIKE_HIT[3] = {16, 20, 30};
static const int ARMOR_SETUP[3] = {16, 40, 80};

GameEngine::GameEngine()
    : handRules(HAND_RULE_BUCKETS), nextLeaderId(1), currentRunId(0), currentSeed(0), phaseName("NO_GAME"),
      currentAct(1), hp(START_HP), maxHp(START_HP), shield(0), goldCount(0), totalScore(0), extraHands(0),
      extraDiscards(0), clearedCount(0), nextCardId(1), rngState(88172645463325252ULL), currentNode(-1), bossNode(-1),
      bossReachable(false), combatActive(false), combatNode(-1), targetScore(0), roundScore(0), handsLeft(0),
      discardsLeft(0), combatRound(0), sortedThisTurn(false), lowestIntentPriority(0),
      shopStock(SHOP_SLOTS), nextShopItemId(1), shopPrunedHere(false), nextPlayedId(1), lastHandAvailable(false),
      sortAvailable(false) {
    seedHandRules();
    seedRelicCatalog();
    seedCodex();
    seedLeaderboard();
    buildActMap(1);
}

GameEngine::~GameEngine() {}

int GameEngine::relicLimit() const { return RELIC_LIMIT; }

int GameEngine::handLimit() const {
    int lim = BASE_HAND_LIMIT + extraHands;
    return lim > MAX_HAND_LIMIT ? MAX_HAND_LIMIT : lim;
}

int GameEngine::maxHandLimit() const { return MAX_HAND_LIMIT; }

int GameEngine::holdLimit() const { return HOLD_LIMIT; }

int GameEngine::shopPruneCost() const { return SHOP_PRUNE_COST; }

void GameEngine::seedHandRules() {
    const char* names[9] = {"HIGH_CARD", "PAIR",       "TWO_PAIR",       "THREE_OF_A_KIND", "STRAIGHT",
                            "FLUSH",     "FULL_HOUSE", "FOUR_OF_A_KIND", "STRAIGHT_FLUSH"};
    int chips[9] = {5, 10, 20, 30, 30, 35, 40, 60, 90};
    int mult[9] = {1, 2, 2, 3, 4, 4, 4, 6, 8};
    for (int i = 0; i < 9; i++) {
        HandRule rule;
        rule.name = names[i];
        rule.chips = chips[i];
        rule.mult = mult[i];
        rule.timesPlayed = 0;
        handRules.insert(rule.name, rule);
    }
}

void GameEngine::seedRelicCatalog() {
    struct Spec {
        const char* name;
        const char* effect;
        int value;
        int suit;
        int cost;
        const char* text;
    };
    Spec specs[18] = {
        {"Whetstone", "ADD_CHIPS", 10, -1, 5, "+10 Chips added to every evaluated poker hand."},
        {"Iron Buckler", "GUARD_BONUS", 6, -1, 5, "+6 bonus Shield whenever you choose GUARD."},
        {"Ember Heart", "SUIT_CHIPS", 6, 1, 5, "+6 Chips for every scoring Heart."},
        {"Frost Spade", "SUIT_CHIPS", 6, 0, 5, "+6 Chips for every scoring Spade."},
        {"Emerald Club", "SUIT_CHIPS", 6, 3, 5, "+6 Chips for every scoring Club."},
        {"Diamond Lens", "SUIT_CHIPS", 6, 2, 5, "+6 Chips for every scoring Diamond."},
        {"Lucky Clover", "ADD_MULT", 2, -1, 6, "+2 Mult applied to every Chip scored so far."},
        {"Gilded Coin", "ADD_SCORE", 55, -1, 5, "+55 flat Power added directly to the chain."},
        {"Minimalist Ring", "SMALL_HAND_X", 2, -1, 7, "x2 Power when playing 3 or fewer cards."},
        {"Pocket Watch", "HELD_CHIPS", 8, -1, 6, "+8 Chips for every card remaining in your hand."},
        {"Spiked Bulwark", "SHIELD_BASH", 2, -1, 8, "+8 Start Shield per turn; adds 2x current Shield to Power."},
        {"Blood Chalice", "VAMPIRIC_SURGE", 3, 1, 8, "Scoring Hearts heal 2 HP each and grant +3 Mult."},
        {"LIFO Capacitor", "HOLD_STACK_SYNERGY", 22, -1, 7, "+22 Chips for every card stored in your Hold Stack."},
        {"QuickSort Blade", "SORTED_BONUS", 3, -1, 7, "+3 Mult if you sorted your hand this turn."},
        {"Midas Ledger", "GOLD_POWER", 3, -1, 7, "+3 Chips for every 5 Gold you currently hold."},
        {"Chain Mail", "START_SHIELD", 10, -1, 6, "Automatically gain +10 Shield at the start of every turn."},
        {"Twin Mirror", "X_MULT", 2, -1, 10, "x2 to the running Expression Stack Power."},
        {"Triple Crown", "X_MULT", 3, -1, 14, "x3 to the running Expression Stack Power."}};
    relicCatalog.clear();
    for (int i = 0; i < 18; i++) {
        Relic relic;
        relic.id = i + 1;
        relic.name = specs[i].name;
        relic.effect = specs[i].effect;
        relic.value = specs[i].value;
        relic.suit = specs[i].suit;
        relic.cost = specs[i].cost;
        relic.description = specs[i].text;
        relicCatalog.pushBack(relic);
    }
}

void GameEngine::seedCodex() {
    DynamicArray<CodexEntry> all;
    for (int i = 0; i < relicCatalog.size(); i++) {
        CodexEntry entry;
        entry.id = relicCatalog[i].id;
        entry.name = relicCatalog[i].name;
        entry.kind = "RELIC";
        entry.cost = relicCatalog[i].cost;
        entry.description = relicCatalog[i].description;
        all.pushBack(entry);
    }
    CodexEntry hand;
    hand.id = EXTRA_HAND_ID;
    hand.name = "Expanded Draw";
    hand.kind = "CONSUMABLE";
    hand.cost = 6;
    hand.description = "+1 max hand size in combat (up to 10 cards).";
    all.pushBack(hand);
    CodexEntry discard;
    discard.id = EXTRA_DISCARD_ID;
    discard.name = "Extra Discard";
    discard.kind = "CONSUMABLE";
    discard.cost = 4;
    discard.description = "+1 discard charge in every combat for the rest of the run.";
    all.pushBack(discard);
    CodexEntry potion;
    potion.id = HEAL_POTION_ID;
    potion.name = "Vitality Tonic";
    potion.kind = "CONSUMABLE";
    potion.cost = 4;
    potion.description = "Restore +20 HP immediately.";
    all.pushBack(potion);

    int order[21] = {10, 4, 15, 1, 7, 13, 17, 0, 2, 5, 8, 11, 14, 16, 18, 3, 6, 9, 12, 19, 20};
    for (int i = 0; i < 21; i++) codexTree.insert(all[order[i]]);
}

void GameEngine::seedLeaderboard() {
    const char* names[5] = {"ARIA", "BRAM", "CYRA", "DUNE", "ECHO"};
    long long scores[5] = {500, 300, 800, 200, 400};
    for (int i = 0; i < 5; i++) {
        LeaderEntry entry;
        entry.id = nextLeaderId++;
        entry.name = names[i];
        entry.score = scores[i];
        leaderboard.insert(entry);
    }
    leaderboard.lastRotation = "NONE";
}

unsigned long long GameEngine::nextRandom() {
    rngState ^= rngState << 13;
    rngState ^= rngState >> 7;
    rngState ^= rngState << 17;
    return rngState;
}

int GameEngine::randomBelow(int bound) {
    if (bound <= 1) return 0;
    return (int)(nextRandom() % (unsigned long long)bound);
}

static const int MIN_ROUTE_FIGHTS = 2;
static const int MAP_LAYERS = 6;
static const int MAP_ROWS = 3;
static const int MAP_ATTEMPTS = 256;
static const int MIDDLE_SLOTS = 6;

static const char* const COMBAT_NAMES[3][8] = {
    {"Rat Alley", "Rust Kennel", "Ash Docks", "Scrap Pit", "Copper Foundry", "Backstreet Brawl", "Smelter Row",
     "Sewer Junction"},
    {"Shard Spire", "Echo Hall", "Null Trench", "Cinder Gate", "Glitch Crypt", "Obsidian Steps", "Static Marsh",
     "Mirror Maze"},
    {"Void Bridge", "Core Conduit", "Entropy Ward", "Apex Spire", "Data Abyss", "Crown Rampart", "Kernel Breach",
     "Overflow Gate"}};
static const char* const ELITE_NAMES[3][5] = {
    {"Iron Warden", "Gilded Brute", "Pointer Hound", "Rivet Ogre", "Furnace Knight"},
    {"Null Sentinel", "Corrupt Weaver", "Heap Colossus", "Hash Wraith", "Shard Matriarch"},
    {"AVL Executioner", "Cycle Reaper", "Stack Leviathan", "Deadlock Twins", "Segfault Hydra"}};
static const char* const SHOP_NAMES[3][4] = {
    {"Night Market", "Scrap Bazaar", "Tinker Stall", "Pawn Cellar"},
    {"Curio Exchange", "Prism Emporium", "Echo Bazaar", "Glass Broker"},
    {"Black Cache", "Void Exchange", "Last Arcade", "Core Commissary"}};
static const char* const CAMP_NAMES[3][4] = {
    {"Ember Camp", "Boiler Nook", "Lantern Rest", "Furnace Hearth"},
    {"Safe Checkpoint", "Crystal Grotto", "Quiet Terminal", "Prism Bonfire"},
    {"Stasis Pod", "Null Haven", "Last Light", "Cold Boot Shelter"}};
static const char* const EVENT_NAMES[3][5] = {
    {"Shrine Signal", "Rusted Oracle", "Pipe Whisper", "Junk Seer", "Flicker Booth"},
    {"Glitch Rift", "Echo Chamber", "Mirror Pool", "Broken Beacon", "Shard Choir"},
    {"Lost Archive", "Void Whisper", "Core Dump", "Recursion Well", "Kernel Panic"}};
static const char* const TREASURE_NAMES[3][5] = {
    {"Cache Vault", "Copper Vault", "Smuggler Chest", "Rust Lockbox", "Brass Strongbox"},
    {"Relic Chest", "Crystal Hoard", "Prism Coffer", "Shard Trove", "Echo Safe"},
    {"Gilded Node", "Void Reliquary", "Crown Hoard", "Apex Treasury", "Root Vault"}};
static const char* const BOSS_NAMES[3] = {"The Iron Compiler", "The Null Sovereign", "The Stack Tyrant"};
static const char* const GATE_NAMES[3] = {"Act I Gate", "Act II Gate", "Act III Gate"};

static bool isFightType(const string& type) { return type == "COMBAT" || type == "ELITE"; }

static bool isUniquePerLayer(const string& type) { return type == "SHOP" || type == "CAMPFIRE" || type == "TREASURE"; }

void GameEngine::buildActMap(int actNum) {
    for (int attempt = 0; attempt < MAP_ATTEMPTS; attempt++) {
        generateActLayout(actNum);
        if (layoutIsValid()) return;
    }
}

ActionResult GameEngine::loadActMap(int actNum) {
    if (phaseName != "MAP" && phaseName != "NO_GAME") return fail("INVALID_PHASE", "Act maps can only be loaded on the map");
    if (actNum < 1 || actNum > MAX_ACTS) return fail("INVALID_FIELD", "Act must be between 1 and 3");
    currentAct = actNum;
    buildActMap(currentAct);
    return ActionResult();
}

int GameEngine::minFightsToBoss(int from) const {
    int n = rooms.size();
    if (n == 0 || from < 0 || from >= n || bossNode < 0) return 0;
    const int UNREACHABLE = 1000000;
    DynamicArray<int> best(n);
    for (int i = 0; i < n; i++) best.pushBack(UNREACHABLE);
    best[bossNode] = 0;
    for (int id = n - 1; id >= 0; id--) {
        if (id == bossNode) continue;
        DynamicArray<int> next = floorMap.neighbors(id);
        int bestNext = UNREACHABLE;
        for (int i = 0; i < next.size(); i++) {
            if (best[next[i]] < bestNext) bestNext = best[next[i]];
        }
        if (bestNext == UNREACHABLE) continue;
        best[id] = bestNext + (isFightType(rooms[id].type) ? 1 : 0);
    }
    return best[from] >= UNREACHABLE ? 0 : best[from];
}

bool GameEngine::layerRepeatsUniqueRoom(int layer) const {
    for (int i = 0; i < rooms.size(); i++) {
        if (rooms[i].layer != layer || !isUniquePerLayer(rooms[i].type)) continue;
        for (int j = i + 1; j < rooms.size(); j++) {
            if (rooms[j].layer == layer && rooms[j].type == rooms[i].type) return true;
        }
    }
    return false;
}

bool GameEngine::layoutIsValid() const {
    int n = rooms.size();
    if (n == 0 || currentNode < 0 || bossNode < 0) return false;
    if (minFightsToBoss(currentNode) < MIN_ROUTE_FIGHTS) return false;
    if (floorMap.bfsShortestPath(currentNode, bossNode).size() >= MAP_LAYERS) return false;
    for (int layer = 1; layer < MAP_LAYERS - 1; layer++) {
        if (layerRepeatsUniqueRoom(layer)) return false;
    }
    for (int id = 0; id < n; id++) {
        if (!floorMap.dfsReachable(id, bossNode)) return false;
        if (id == currentNode || id == bossNode) continue;
        DynamicArray<int> next = floorMap.neighbors(id);
        bool varied = false;
        for (int i = 0; i < next.size(); i++) {
            if (rooms[next[i]].type != rooms[id].type) varied = true;
        }
        if (!varied) return false;
    }
    return true;
}

void GameEngine::generateActLayout(int actNum) {
    floorMap.clear();
    rooms.clear();
    mapEdges.clear();
    visited.clear();

    int a = actNum - 1;
    if (a < 0) a = 0;
    if (a > 2) a = 2;

    int widths[MAP_LAYERS] = {1, MAP_ROWS, MAP_ROWS, MAP_ROWS, MAP_ROWS, 1};
    int layerStart[MAP_LAYERS];
    for (int layer = 0; layer < MAP_LAYERS; layer++) {
        layerStart[layer] = rooms.size();
        for (int i = 0; i < widths[layer]; i++) {
            RoomNode room;
            room.id = floorMap.addNode("");
            room.layer = layer;
            rooms.pushBack(room);
        }
    }
    int startId = 0;
    int endBoss = rooms.size() - 1;
    auto at = [&](int layer, int row) -> int { return layerStart[layer] + row; };

    auto link = [&](int from, int to, bool shortcut) {
        if (floorMap.neighbors(from).indexOf(to) >= 0) return;
        floorMap.addEdge(from, to);
        MapEdge edge;
        edge.from = from;
        edge.to = to;
        edge.isShortcut = shortcut;
        mapEdges.pushBack(edge);
    };

    for (int row = 0; row < MAP_ROWS; row++) link(startId, at(1, row), false);
    for (int layer = 1; layer < MAP_LAYERS - 2; layer++) {
        link(at(layer, 0), at(layer + 1, 0), false);
        link(at(layer, 0), at(layer + 1, 1), false);
        int middleShape = randomBelow(4);
        if (middleShape != 1) link(at(layer, 1), at(layer + 1, 0), false);
        if (middleShape != 3) link(at(layer, 1), at(layer + 1, 1), false);
        if (middleShape != 0) link(at(layer, 1), at(layer + 1, 2), false);
        link(at(layer, 2), at(layer + 1, 1), false);
        link(at(layer, 2), at(layer + 1, 2), false);
    }
    for (int row = 0; row < MAP_ROWS; row++) link(at(MAP_LAYERS - 2, row), endBoss, false);

    auto shuffleTypes = [&](string* items, int count) {
        for (int i = count - 1; i > 0; i--) {
            int j = randomBelow(i + 1);
            string held = items[i];
            items[i] = items[j];
            items[j] = held;
        }
    };

    rooms[startId].type = "START";
    rooms[endBoss].type = "BOSS";

    string openerOdd = randomBelow(100) < 65 ? "EVENT" : "TREASURE";
    string prepThird = openerOdd == "EVENT" ? "TREASURE" : "EVENT";
    string prep[MAP_ROWS] = {"CAMPFIRE", "SHOP", prepThird};
    shuffleTypes(prep, MAP_ROWS);
    for (int row = 0; row < MAP_ROWS; row++) rooms[at(MAP_LAYERS - 2, row)].type = prep[row];

    string opener[MAP_ROWS] = {"COMBAT", "COMBAT", openerOdd};
    shuffleTypes(opener, MAP_ROWS);
    int oddRow = 0;
    for (int row = 0; row < MAP_ROWS; row++) {
        rooms[at(1, row)].type = opener[row];
        if (opener[row] == openerOdd) oddRow = row;
    }

    bool inOddCone[MIDDLE_SLOTS];
    for (int slot = 0; slot < MIDDLE_SLOTS; slot++) inOddCone[slot] = false;
    for (int row = 0; row < MAP_ROWS; row++) {
        if (floorMap.neighbors(at(1, oddRow)).indexOf(at(2, row)) >= 0) inOddCone[row] = true;
    }
    for (int row = 0; row < MAP_ROWS; row++) {
        for (int prev = 0; prev < MAP_ROWS; prev++) {
            if (inOddCone[prev] && floorMap.neighbors(at(2, prev)).indexOf(at(3, row)) >= 0) inOddCone[MAP_ROWS + row] = true;
        }
    }
    int freeSlots[MIDDLE_SLOTS];
    int freeCount = 0;
    for (int slot = 0; slot < MIDDLE_SLOTS; slot++) {
        if (!inOddCone[slot]) freeSlots[freeCount++] = slot;
    }
    int restSlot = -1;
    if (freeCount > 0 && randomBelow(100) < 85) restSlot = freeSlots[randomBelow(freeCount)];

    int fightSlots = restSlot >= 0 ? MIDDLE_SLOTS - 1 : MIDDLE_SLOTS;
    int middleElites = 3;
    if (fightSlots < MIDDLE_SLOTS && randomBelow(10) >= 3 + 2 * a) middleElites = 2;
    string fights[MIDDLE_SLOTS];
    for (int i = 0; i < fightSlots; i++) fights[i] = i < middleElites ? "ELITE" : "COMBAT";
    shuffleTypes(fights, fightSlots);
    const char* restTypes[4] = {"SHOP", "CAMPFIRE", "EVENT", "TREASURE"};
    int nextFight = 0;
    for (int slot = 0; slot < MIDDLE_SLOTS; slot++) {
        int id = at(2 + slot / MAP_ROWS, slot % MAP_ROWS);
        rooms[id].type = slot == restSlot ? restTypes[randomBelow(4)] : fights[nextFight++];
    }

    const int MAX_SHORTCUTS = 2 * MAP_ROWS * MAP_ROWS;
    int shortFrom[MAX_SHORTCUTS];
    int shortTo[MAX_SHORTCUTS];
    int shortCount = 0;
    for (int row = 0; row < MAP_ROWS; row++) {
        for (int target = 0; target < MAP_ROWS; target++) {
            if (row - target > 1 || target - row > 1) continue;
            if (rooms[at(1, row)].type == "COMBAT" && rooms[at(3, target)].type == "ELITE") {
                shortFrom[shortCount] = at(1, row);
                shortTo[shortCount++] = at(3, target);
            }
            int source = at(2, row);
            if (!isFightType(rooms[source].type)) continue;
            bool fedByFights = true;
            for (int prev = 0; prev < MAP_ROWS; prev++) {
                int feeder = at(1, prev);
                if (floorMap.neighbors(feeder).indexOf(source) >= 0 && !isFightType(rooms[feeder].type)) fedByFights = false;
            }
            if (fedByFights) {
                shortFrom[shortCount] = source;
                shortTo[shortCount++] = at(4, target);
            }
        }
    }
    int wanted = 1 + randomBelow(2);
    while (wanted > 0 && shortCount > 0) {
        int pick = randomBelow(shortCount);
        int from = shortFrom[pick];
        int to = shortTo[pick];
        link(from, to, true);
        wanted--;
        int kept = 0;
        for (int i = 0; i < shortCount; i++) {
            if (shortFrom[i] == from || shortTo[i] == to) continue;
            shortFrom[kept] = shortFrom[i];
            shortTo[kept++] = shortTo[i];
        }
        shortCount = kept;
    }

    auto labelTaken = [&](const string& name) -> bool {
        for (int id = 0; id < rooms.size(); id++) {
            if (rooms[id].label == name) return true;
        }
        return false;
    };
    auto pickLabel = [&](const char* const* pool, int size) -> string {
        int open = 0;
        for (int i = 0; i < size; i++) {
            if (!labelTaken(pool[i])) open++;
        }
        int skip = randomBelow(open);
        for (int i = 0; i < size; i++) {
            if (labelTaken(pool[i])) continue;
            if (skip == 0) return pool[i];
            skip--;
        }
        return pool[0];
    };

    for (int id = 0; id <= endBoss; id++) {
        string type = rooms[id].type;
        if (type == "START") rooms[id].label = GATE_NAMES[a];
        else if (type == "BOSS") rooms[id].label = BOSS_NAMES[a];
        else if (type == "SHOP") rooms[id].label = pickLabel(SHOP_NAMES[a], 4);
        else if (type == "CAMPFIRE") rooms[id].label = pickLabel(CAMP_NAMES[a], 4);
        else if (type == "EVENT") rooms[id].label = pickLabel(EVENT_NAMES[a], 5);
        else if (type == "TREASURE") rooms[id].label = pickLabel(TREASURE_NAMES[a], 5);
        else if (type == "ELITE") rooms[id].label = pickLabel(ELITE_NAMES[a], 5);
        else rooms[id].label = pickLabel(COMBAT_NAMES[a], 8);
        rooms[id].riskTier = (type == "ELITE" || type == "TREASURE") ? 1 : 0;
    }

    currentNode = startId;
    visited.pushBack(startId);
    bossNode = endBoss;
    bossReachable = floorMap.dfsReachable(startId, bossNode);
}

ActionResult GameEngine::fail(const string& code, const string& message) const {
    ActionResult result;
    result.ok = false;
    result.code = code;
    result.error = message;
    return result;
}

ActionResult GameEngine::requireRun() const {
    if (phaseName == "NO_GAME") return fail("NO_GAME", "No active run. POST /api/game/new first.");
    return ActionResult();
}

ActionResult GameEngine::validateIndices(const DynamicArray<int>& indices, int minCount, int maxCount) const {
    int n = indices.size();
    if (n < minCount || n > maxCount) {
        return fail("INVALID_INDICES",
                    "indices must contain " + to_string(minCount) + " to " + to_string(maxCount) + " entries.");
    }
    for (int i = 0; i < n; i++) {
        if (indices[i] < 0 || indices[i] >= handCards.size()) {
            return fail("INVALID_INDEX", "Index " + to_string(indices[i]) + " is out of range for a hand of " +
                                             to_string(handCards.size()) + " cards.");
        }
        for (int j = 0; j < i; j++) {
            if (indices[j] == indices[i]) {
                return fail("DUPLICATE_INDEX", "Index " + to_string(indices[i]) + " appears more than once.");
            }
        }
    }
    return ActionResult();
}

void GameEngine::emit(const string& type, const string& op, int sourceIndex, const string& label, long long deltaChips,
                      long long deltaMult, long long deltaScore, long long running, double intensity) {
    ScoreEvent event;
    event.type = type;
    event.op = op;
    event.sourceIndex = sourceIndex;
    event.label = label;
    event.deltaChips = deltaChips;
    event.deltaMult = deltaMult;
    event.deltaScore = deltaScore;
    event.runningScore = running;
    if (intensity < 0.0) intensity = 0.0;
    if (intensity > 1.0) intensity = 1.0;
    event.shaderIntensity = intensity;
    eventLog.pushBack(event);
}

void GameEngine::beginAction() {
    eventLog.clear();
    sortAvailable = false;
    codex = CodexView();
    benchmark = BenchmarkView();
}

void GameEngine::seedMasterDeck() {
    masterDeck.clear();
    nextCardId = 0;
    for (int suit = 0; suit < 4; suit++) {
        for (int rank = 2; rank <= 14; rank++) {
            Card card;
            card.id = nextCardId++;
            card.rank = rank;
            card.suit = suit;
            card.enhancement = "NONE";
            masterDeck.insertTail(card);
        }
    }
}

Card GameEngine::makeEnhancedCard(const string& enhancement) {
    Card card;
    card.id = nextCardId++;
    card.suit = randomBelow(4);
    card.rank = 9 + randomBelow(6);
    card.enhancement = enhancement;
    return card;
}

Card GameEngine::makeGlitchCard() {
    Card card;
    card.id = nextCardId++;
    card.rank = 0;
    card.suit = 4;
    card.enhancement = "GLITCH";
    return card;
}

DynamicArray<Card> GameEngine::masterDeckCards() const {
    DynamicArray<Card> out;
    masterDeck.traverse([&](const Card& c) { out.pushBack(c); });
    return out;
}

void GameEngine::resetRun() {
    currentAct = 1;
    maxHp = START_HP;
    hp = START_HP;
    shield = 0;
    goldCount = START_GOLD;
    totalScore = 0;
    extraHands = 0;
    extraDiscards = 0;
    clearedCount = 0;
    seedMasterDeck();
    drawDeck.clear();
    handCards.clear();
    discardPile.clear();
    holdStack.clear();
    relics.clear();
    int starterId = 1 + randomBelow(6);
    relics.insertTail(relicById(starterId));
    combatActive = false;
    combatNode = -1;
    activeEnemy = Enemy();
    targetScore = 0;
    roundScore = 0;
    handsLeft = 0;
    discardsLeft = 0;
    combatRound = 0;
    sortedThisTurn = false;
    debuffWheel.clear();
    intents.clear();
    lowestIntentPriority = 0;
    shopStock = CircularQueue<ShopItem>(SHOP_SLOTS);
    shopPrunedHere = false;
    reward = RewardOffer();
    currentEvent = EventEncounter();
    campfire = CampfireState();
    bestHands = MaxHeap<PlayedHand>();
    worstHands = MinHeap<PlayedHand>();
    lastHandAvailable = false;
    lastPlayed = PlayedHand();
    expression = ExpressionReport();
    seedHandRules();
    buildActMap(1);
    refreshShopStock();
}

ActionResult GameEngine::newGame(const string& name, bool hasSeed, long long seed) {
    beginAction();
    if (name.empty() || (int)name.size() > NAME_MAX) {
        return fail("INVALID_NAME", "playerName must be 1 to " + to_string(NAME_MAX) + " characters.");
    }
    long long chosenSeed = hasSeed ? seed : (long long)(chrono::steady_clock::now().time_since_epoch().count() & 0x7FFFFFFFLL);
    currentSeed = chosenSeed;
    rngState = ((unsigned long long)chosenSeed) ^ 0x9E3779B97F4A7C15ULL;
    if (rngState == 0) rngState = 88172645463325252ULL;
    currentRunId++;
    player = name;
    resetRun();
    phaseName = "MAP";
    emit("GAME_STARTED", "NONE", currentNode, player, 0, 0, 0, 0, 0.2);
    return ActionResult();
}

ActionResult GameEngine::refresh() {
    beginAction();
    return ActionResult();
}

void GameEngine::buildCombatDeck() {
    DynamicArray<Card> cards = masterDeckCards();
    for (int i = cards.size() - 1; i > 0; i--) cards.swap(i, randomBelow(i + 1));
    drawDeck.clear();
    for (int i = 0; i < cards.size(); i++) drawDeck.insertTail(cards[i]);
}

void GameEngine::reshuffleDiscardIntoDeck() {
    if (discardPile.isEmpty()) return;
    DynamicArray<Card> recycled;
    while (!discardPile.isEmpty()) recycled.pushBack(discardPile.pop());
    for (int i = recycled.size() - 1; i > 0; i--) recycled.swap(i, randomBelow(i + 1));
    for (int i = 0; i < recycled.size(); i++) drawDeck.insertTail(recycled[i]);
    emit("RESHUFFLE", "NONE", -1, "Deck reshuffled (" + to_string(recycled.size()) + ")", 0, 0, 0, roundScore, 0.15);
}

void GameEngine::drawCards(int count) {
    int drawn = 0;
    for (int i = 0; i < count; i++) {
        if (drawDeck.isEmpty()) reshuffleDiscardIntoDeck();
        if (drawDeck.isEmpty()) break;
        Card card = drawDeck.getAt(0);
        drawDeck.removeAt(0);
        handCards.pushBack(card);
        drawn++;
    }
    if (drawn > 0) emit("DRAW", "NONE", -1, to_string(drawn) + " cards", 0, 0, 0, roundScore, 0.1);
}

void GameEngine::drawToLimit() {
    int need = handLimit() - handCards.size();
    if (need > 0) drawCards(need);
}

DynamicArray<int> GameEngine::descendingIndices(const DynamicArray<int>& indices) const {
    DynamicArray<int> ordered(indices);
    insertionSort(ordered, [](int a, int b) { return a > b; });
    return ordered;
}

void GameEngine::removeFromHand(const DynamicArray<int>& indices) {
    DynamicArray<int> ordered = descendingIndices(indices);
    for (int i = 0; i < ordered.size(); i++) {
        discardPile.push(handCards[ordered[i]]);
        handCards.removeAt(ordered[i]);
    }
}

void GameEngine::setupDebuffWheel(int count) {
    const char* names[6] = {"Frozen Hearts", "Rusted Spades", "Faceless Court",
                            "Dim Diamonds",  "Cracked Clubs", "Odd Parity"};
    const char* texts[6] = {"Hearts score 0 Chips this turn.",
                            "Spades score 0 Chips this turn.",
                            "J, Q and K score 0 Chips this turn.",
                            "Diamonds score 0 Chips this turn.",
                            "Clubs score 0 Chips this turn.",
                            "Odd ranks (3,5,7,9) score 0 Chips this turn."};
    int suits[6] = {1, 0, -1, 2, 3, -1};
    bool faces[6] = {false, false, true, false, false, false};
    bool odds[6] = {false, false, false, false, false, true};

    DynamicArray<int> pool(6);
    for (int i = 0; i < 6; i++) pool.pushBack(i);
    for (int i = pool.size() - 1; i > 0; i--) pool.swap(i, randomBelow(i + 1));

    debuffWheel.clear();
    int limit = count < 6 ? count : 6;
    for (int i = 0; i < limit; i++) {
        int idx = pool[i];
        Debuff debuff;
        debuff.id = idx + 1;
        debuff.name = names[idx];
        debuff.description = texts[idx];
        debuff.suit = suits[idx];
        debuff.faces = faces[idx];
        debuff.oddRanks = odds[idx];
        debuffWheel.add(debuff);
    }
}

void GameEngine::setupEnemyForRoom(const RoomNode& room) {
    Enemy enemy;
    enemy.act = currentAct;
    enemy.tier = room.type;
    enemy.armor = 0;

    if (room.type == "BOSS") {
        enemy.name = room.label;
        if (currentAct == 1) {
            enemy.archetype = "SENTINEL";
            enemy.subtitle = "Act I Boss · Forged Guard & Debuff Wheel";
            enemy.maxHp = BOSS_HP[0];
            enemy.armor = ARMOR_SETUP[0];
        } else if (currentAct == 2) {
            enemy.archetype = "CORRUPTOR";
            enemy.subtitle = "Act II Boss · Injects Persistent Glitches";
            enemy.maxHp = BOSS_HP[1];
            enemy.armor = ARMOR_SETUP[1];
        } else {
            enemy.archetype = "TYRANT";
            enemy.subtitle = "Final Boss · Escalating Assault & Siphon";
            enemy.maxHp = BOSS_HP[2];
            enemy.armor = ARMOR_SETUP[2];
        }
    } else if (room.type == "ELITE") {
        enemy.name = room.label;
        int roll = randomBelow(3);
        if (roll == 0) {
            enemy.archetype = "BRUISER";
            enemy.subtitle = "Elite Bruiser · Heavy Strikes & Debuff Wheel";
        } else if (roll == 1) {
            enemy.archetype = "CORRUPTOR";
            enemy.subtitle = "Elite Corruptor · Glitch Injection & Debuff Wheel";
        } else {
            enemy.archetype = "SENTINEL";
            enemy.subtitle = "Elite Sentinel · Fortifies Armor & Strikes";
        }
        enemy.maxHp = ELITE_HP[currentAct - 1] + randomBelow(ELITE_HP[currentAct - 1] / 10);
        enemy.armor = ARMOR_SETUP[currentAct - 1];
    } else {
        const char* archs[4] = {"BRUISER", "SENTINEL", "CORRUPTOR", "VAMPIRE"};
        const char* subs[4] = {"Heavy Strike Archetype", "Armored Defender Archetype", "Glitch Injector Archetype",
                               "Draining Striker Archetype"};
        int roll = randomBelow(4);
        enemy.name = room.label;
        enemy.archetype = archs[roll];
        enemy.subtitle = subs[roll];
        int baseHp = NORMAL_HP[currentAct - 1];
        enemy.maxHp = baseHp + room.layer * (baseHp / 12) + randomBelow(baseHp / 10);
        enemy.armor = roll == 1 ? ARMOR_SETUP[currentAct - 1] / 2 : 0;
    }
    enemy.hp = enemy.maxHp;
    activeEnemy = enemy;
}

string GameEngine::describeIntent(const Intent& intent) const {
    string v = to_string(intent.value);
    if (intent.effect == "ATTACK") return "Attacks you for " + v + " damage.";
    if (intent.effect == "ARMOR") return "Gains " + v + " Armor.";
    if (intent.effect == "CURSE") {
        string where = activeEnemy.tier == "COMBAT" ? "your discard pile" : "your persistent deck";
        return "Injects a Glitch card into " + where + " and deals " + v + " damage.";
    }
    if (intent.effect == "DRAIN") return "Removes 1 discard charge and deals " + v + " damage.";
    if (intent.effect == "SIPHON") return "Attacks for " + v + " and heals itself by " + to_string(SIPHON_HEAL_PER_ACT * currentAct) + ".";
    if (intent.effect == "SHATTER") return "Burns 1 card from your hand and attacks for " + v + ".";
    if (intent.effect == "ROTATE") return "Spins the Debuff Wheel an extra notch and deals " + v + " damage.";
    return v;
}

void GameEngine::setupEnemyIntents(const Enemy& enemy) {
    intents.clear();
    int a = currentAct - 1;
    bool boss = enemy.tier == "BOSS";
    bool elite = enemy.tier == "ELITE";
    int moderate = MODERATE_HIT[a] + (boss ? 3 : (elite ? 2 : 0));
    int spike = SPIKE_HIT[a] + (boss ? 6 : (elite ? 4 : 0));
    int light = SETUP_HIT[a];
    int armorGain = ARMOR_SETUP[a] + (boss ? ARMOR_SETUP[a] : (elite ? ARMOR_SETUP[a] / 2 : 0));

    DynamicArray<Intent> list;
    auto pushIntent = [&](int id, const string& name, const string& effect, int val) {
        Intent in;
        in.id = id;
        in.name = name;
        in.effect = effect;
        in.value = val;
        in.description = describeIntent(in);
        list.pushBack(in);
    };

    if (enemy.archetype == "TYRANT") {
        pushIntent(1, "Stack Cleave", "ATTACK", moderate);
        pushIntent(2, "Corrupt Heap", "CURSE", light);
        pushIntent(3, "Iron Compiler", "ARMOR", armorGain);
        pushIntent(4, "Null Siphon", "ATTACK", spike + 4);
    } else if (enemy.archetype == "CORRUPTOR") {
        pushIntent(1, "Cache Drain", "DRAIN", moderate);
        pushIntent(2, "Bit Rot", "CURSE", light);
        pushIntent(3, "Pulse Strike", "ATTACK", spike);
    } else if (enemy.archetype == "SENTINEL") {
        pushIntent(1, "Counter Strike", "ATTACK", moderate);
        pushIntent(2, "Bastion Shell", "ARMOR", armorGain);
        pushIntent(3, "Shield Slam", "ATTACK", spike);
    } else if (enemy.archetype == "VAMPIRE") {
        pushIntent(1, "Leech Bite", "SIPHON", moderate);
        pushIntent(2, "Shatter Hand", "SHATTER", light);
        pushIntent(3, "Crimson Slash", "ATTACK", spike);
    } else {
        pushIntent(1, "Brutal Swipe", "ATTACK", moderate);
        pushIntent(2, "War Brace", "ARMOR", armorGain / 2);
        pushIntent(3, "Crushing Blow", "ATTACK", spike + 2);
    }
    if (elite || boss) pushIntent(9, "Wheel Spin", "ROTATE", light);

    for (int i = 0; i < list.size(); i++) intents.enqueue(list[i], list.size() - i);
    lowestIntentPriority = 1;
}

void GameEngine::escalateIntents() {
    activeEnemy.enrage += currentAct;
    DynamicArray<PQEntry<Intent>> queued = intents.dump();
    intents.clear();
    for (int i = 0; i < queued.size(); i++) {
        Intent in = queued[i].value;
        if (in.effect == "ARMOR") in.value += 5 * currentAct;
        else in.value += currentAct;
        in.description = describeIntent(in);
        intents.enqueue(in, queued[i].priority);
    }
}

void GameEngine::beginTurnShield() {
    shield = 0;
    int startMail = relicValueByEffect("START_SHIELD");
    int bulwark = ownsRelic(11) ? 8 : 0;
    shield = startMail + bulwark;
    sortedThisTurn = false;
}

void GameEngine::startCombat(const RoomNode& room) {
    combatActive = true;
    combatNode = room.id;
    combatRound = 1;
    roundScore = 0;
    handsLeft = 99;
    discardsLeft = BASE_DISCARDS + extraDiscards;
    setupEnemyForRoom(room);
    targetScore = activeEnemy.maxHp;
    phaseName = "COMBAT";
    double intensity = room.type == "BOSS" ? 0.7 : (room.type == "ELITE" ? 0.45 : 0.3);
    emit("ENTER_" + room.type, "NONE", room.id, activeEnemy.name, 0, 0, 0, 0, intensity);
    debuffWheel.clear();
    if (room.type == "BOSS") setupDebuffWheel(4);
    else if (room.type == "ELITE") setupDebuffWheel(3);
    setupEnemyIntents(activeEnemy);
    discardPile.clear();
    handCards.clear();
    holdStack.clear();
    buildCombatDeck();
    beginTurnShield();
    drawToLimit();
}

void GameEngine::endCombat() {
    combatActive = false;
    combatNode = -1;
    handsLeft = 0;
    discardsLeft = 0;
    shield = 0;
    sortedThisTurn = false;
    handCards.clear();
    drawDeck.clear();
    holdStack.clear();
    debuffWheel.clear();
    intents.clear();
}

void GameEngine::applyIntent(const Intent& intent) {
    int hpBefore = hp;
    int dmg = 0;
    if (intent.effect == "ATTACK") {
        dmg = intent.value;
    } else if (intent.effect == "ARMOR") {
        activeEnemy.armor += intent.value;
    } else if (intent.effect == "CURSE") {
        dmg = intent.value;
        Card glitch = makeGlitchCard();
        discardPile.push(glitch);
        if (activeEnemy.tier == "ELITE" || activeEnemy.tier == "BOSS") {
            masterDeck.insertTail(glitch);
        }
    } else if (intent.effect == "DRAIN") {
        dmg = intent.value;
        if (discardsLeft > 0) discardsLeft--;
    } else if (intent.effect == "SIPHON") {
        dmg = intent.value;
        activeEnemy.hp += SIPHON_HEAL_PER_ACT * currentAct;
        if (activeEnemy.hp > activeEnemy.maxHp) activeEnemy.hp = activeEnemy.maxHp;
    } else if (intent.effect == "ROTATE") {
        dmg = intent.value;
        if (!debuffWheel.isEmpty()) debuffWheel.rotateNext();
    } else if (intent.effect == "SHATTER") {
        dmg = intent.value;
        if (!handCards.isEmpty()) {
            int index = randomBelow(handCards.size());
            discardPile.push(handCards[index]);
            handCards.removeAt(index);
        }
    }

    int blocked = 0;
    int hpLost = 0;
    if (dmg > 0) {
        blocked = dmg <= shield ? dmg : shield;
        shield -= blocked;
        hpLost = dmg - blocked;
        hp -= hpLost;
        if (hp < 0) hp = 0;
    }

    string label = intent.name;
    if (dmg > 0) {
        label += " (-" + to_string(hpLost) + " HP";
        if (blocked > 0) label += ", " + to_string(blocked) + " blocked";
        label += ")";
    } else if (intent.effect == "ARMOR") {
        label += " (+" + to_string(intent.value) + " Armor)";
    }
    emit("BOSS_INTENT", "NONE", intent.id, label, blocked, 0, hp - hpBefore, roundScore, hpLost > 0 ? 0.65 : 0.35);
    if (intent.effect == "SHATTER") drawToLimit();
}

void GameEngine::runEnemyTurn() {
    int glitchBurn = 0;
    for (int i = 0; i < handCards.size(); i++) {
        if (isGlitchCard(handCards[i])) glitchBurn += 3;
    }
    if (glitchBurn > 0) {
        int blocked = glitchBurn <= shield ? glitchBurn : shield;
        shield -= blocked;
        int lost = glitchBurn - blocked;
        hp -= lost;
        if (hp < 0) hp = 0;
        emit("GLITCH_BURN", "NONE", -1, "Glitch Surge (-" + to_string(lost) + " HP)", blocked, 0, -lost, roundScore, 0.45);
    }

    if (hp > 0 && !intents.isEmpty()) {
        Intent intent = intents.dequeueHighest();
        applyIntent(intent);
        lowestIntentPriority--;
        intents.enqueue(intent, lowestIntentPriority);
        if (hp > 0) escalateIntents();
    }
    if (hp > 0 && !debuffWheel.isEmpty()) {
        debuffWheel.rotateNext();
        emit("DEBUFF_ROTATE", "NONE", debuffWheel.current().id, debuffWheel.current().name, 0, 0, 0, roundScore, 0.35);
    }
}

string GameEngine::detectHand(const DynamicArray<Card>& cards) const {
    DynamicArray<Card> valid;
    for (int i = 0; i < cards.size(); i++) {
        if (!isGlitchCard(cards[i])) valid.pushBack(cards[i]);
    }
    int n = valid.size();
    if (n == 0) return "HIGH_CARD";
    int counts[15];
    for (int r = 0; r < 15; r++) counts[r] = 0;
    bool flush = n == 5;
    int low = 15;
    int high = 0;
    for (int i = 0; i < n; i++) {
        counts[valid[i].rank]++;
        if (valid[i].suit != valid[0].suit) flush = false;
        if (valid[i].rank < low) low = valid[i].rank;
        if (valid[i].rank > high) high = valid[i].rank;
    }
    int pairs = 0;
    int trips = 0;
    int quads = 0;
    int distinct = 0;
    for (int r = 2; r <= 14; r++) {
        if (counts[r] > 0) distinct++;
        if (counts[r] == 2) pairs++;
        if (counts[r] == 3) trips++;
        if (counts[r] == 4) quads++;
    }
    bool straight = false;
    if (n == 5 && distinct == 5) {
        if (high - low == 4) straight = true;
        if (counts[14] && counts[2] && counts[3] && counts[4] && counts[5]) straight = true;
    }
    if (straight && flush) return "STRAIGHT_FLUSH";
    if (quads > 0) return "FOUR_OF_A_KIND";
    if (trips > 0 && pairs > 0) return "FULL_HOUSE";
    if (flush) return "FLUSH";
    if (straight) return "STRAIGHT";
    if (trips > 0) return "THREE_OF_A_KIND";
    if (pairs >= 2) return "TWO_PAIR";
    if (pairs == 1) return "PAIR";
    return "HIGH_CARD";
}

bool GameEngine::isDebuffed(const Card& card) const {
    if (!hasActiveDebuff()) return false;
    if (isGlitchCard(card)) return false;
    const Debuff& debuff = debuffWheel.current();
    if (debuff.faces) return isFaceCard(card);
    if (debuff.oddRanks) return (card.rank >= 3 && card.rank <= 9 && (card.rank % 2 == 1));
    return card.suit == debuff.suit;
}

double GameEngine::comboIntensity(long long score) const {
    if (score > 300) {
        double extra = (double)(score - 300) / 1500.0;
        if (extra > 1.0) extra = 1.0;
        return 0.85 + 0.15 * extra;
    }
    if (score < 0) score = 0;
    return 0.15 + 0.35 * (double)score / 300.0;
}

static void markScoringCards(const DynamicArray<Card>& played, const string& handName, bool* scoring) {
    int n = played.size();
    int counts[15];
    for (int r = 0; r < 15; r++) counts[r] = 0;
    for (int i = 0; i < n; i++) {
        scoring[i] = false;
        if (!isGlitchCard(played[i])) counts[played[i].rank]++;
    }
    if (handName == "STRAIGHT" || handName == "FLUSH" || handName == "FULL_HOUSE" || handName == "STRAIGHT_FLUSH") {
        for (int i = 0; i < n; i++) scoring[i] = !isGlitchCard(played[i]);
        return;
    }
    if (handName == "HIGH_CARD") {
        int best = -1;
        for (int i = 0; i < n; i++) {
            if (isGlitchCard(played[i])) continue;
            if (best < 0 || played[i].rank > played[best].rank) best = i;
        }
        if (best >= 0) scoring[best] = true;
        return;
    }
    int need = 2;
    if (handName == "THREE_OF_A_KIND") need = 3;
    if (handName == "FOUR_OF_A_KIND") need = 4;
    for (int i = 0; i < n; i++) scoring[i] = !isGlitchCard(played[i]) && counts[played[i].rank] == need;
}

void GameEngine::evaluateSelection(const DynamicArray<int>& indices, DynamicArray<ScoreEvent>* outEvents,
                                   HandPreview& out, string& outInfix, long long& outFinalChips,
                                   long long& outFinalMult) const {
    DynamicArray<Card> played;
    for (int i = 0; i < indices.size(); i++) played.pushBack(handCards[indices[i]]);
    string handName = detectHand(played);
    HandRule rule;
    handRules.get(handName, rule);

    auto pushEv = [&](const string& type, const string& op, int src, const string& label, long long dChips,
                      long long dMult, long long dScore, long long run, double inten) {
        if (!outEvents) return;
        ScoreEvent ev;
        ev.type = type;
        ev.op = op;
        ev.sourceIndex = src;
        ev.label = label;
        ev.deltaChips = dChips;
        ev.deltaMult = dMult;
        ev.deltaScore = dScore;
        ev.runningScore = run;
        if (inten < 0.0) inten = 0.0;
        if (inten > 1.0) inten = 1.0;
        ev.shaderIntensity = inten;
        outEvents->pushBack(ev);
    };

    long long mult = rule.mult;
    long long chips = rule.chips;
    long long running = chips * mult;
    string chipTerms = to_string(rule.chips);
    pushEv("HAND", "BASE", -1, handName, rule.chips, rule.mult, running, running, 0.25);

    int heartCount = 0;
    int vampiricBonus = 0;
    int glitchCount = 0;
    bool scoring[MAX_PLAY];
    markScoringCards(played, handName, scoring);

    for (int i = 0; i < played.size(); i++) {
        const Card& card = played[i];
        if (isGlitchCard(card)) {
            glitchCount++;
            pushEv("CARD_DEBUFFED", "NONE", indices[i], "GLITCH", 0, 0, 0, running, 0.08);
            continue;
        }
        if (!scoring[i]) continue;
        if (isDebuffed(card)) {
            pushEv("CARD_DEBUFFED", "NONE", indices[i], cardLabel(card), 0, 0, 0, running, 0.05);
            continue;
        }
        if (card.suit == 1) heartCount++;
        if (card.enhancement == "VAMPIRIC") vampiricBonus += 3;

        int value = cardChips(card);
        chips += value;
        running = chips * mult;
        chipTerms += " + " + to_string(value);
        pushEv("CARD", "ADD_CHIPS", indices[i], cardLabel(card), value, 0, value * mult, running, 0.15);
    }

    string expr = "(" + chipTerms + ") * " + to_string(mult);
    int held = handCards.size() - played.size();
    int position = 0;
    bool sortedTriggered = false;
    int extraHeartHeal = 0;
    int guardRelicBonus = 0;

    DoublyLinkedList<Relic>::Node* walk = relics.headNode();
    while (walk) {
        const Relic& relic = walk->data;
        long long gained = 0;
        bool fired = true;
        string op = "NONE";
        long long deltaChips = 0;
        long long deltaMult = 0;
        double intensity = 0.3;

        if (relic.effect == "ADD_CHIPS") {
            gained = relic.value * mult;
            chips += relic.value;
            deltaChips = relic.value;
            op = "ADD_CHIPS";
            expr = "(" + expr + " + " + to_string(relic.value) + " * " + to_string(mult) + ")";
        } else if (relic.effect == "SUIT_CHIPS" || relic.effect == "HELD_CHIPS") {
            int matches = 0;
            if (relic.effect == "HELD_CHIPS") {
                matches = held;
            } else {
                for (int i = 0; i < played.size(); i++) {
                    if (scoring[i] && played[i].suit == relic.suit && !isDebuffed(played[i])) matches++;
                }
            }
            if (matches > 0) {
                long long bonus = (long long)matches * relic.value;
                gained = bonus * mult;
                chips += bonus;
                deltaChips = bonus;
                op = "ADD_CHIPS";
                expr = "(" + expr + " + " + to_string(matches) + " * " + to_string(relic.value) + " * " +
                       to_string(mult) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "HOLD_STACK_SYNERGY") {
            int heldStackCount = holdStack.size();
            if (heldStackCount > 0) {
                long long bonus = (long long)heldStackCount * relic.value;
                gained = bonus * mult;
                chips += bonus;
                deltaChips = bonus;
                op = "ADD_CHIPS";
                expr = "(" + expr + " + " + to_string(heldStackCount) + " * " + to_string(relic.value) + " * " +
                       to_string(mult) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "GOLD_POWER") {
            int stacks = goldCount / 5;
            if (stacks > 0) {
                long long bonus = (long long)stacks * relic.value;
                gained = bonus * mult;
                chips += bonus;
                deltaChips = bonus;
                op = "ADD_CHIPS";
                expr = "(" + expr + " + " + to_string(stacks) + " * " + to_string(relic.value) + " * " +
                       to_string(mult) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "ADD_SCORE") {
            gained = relic.value;
            op = "ADD_SCORE";
            expr = "(" + expr + " + " + to_string(relic.value) + ")";
        } else if (relic.effect == "SHIELD_BASH") {
            if (shield > 0) {
                gained = (long long)shield * relic.value;
                op = "ADD_SCORE";
                intensity = 0.45;
                expr = "(" + expr + " + " + to_string(shield) + " * " + to_string(relic.value) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "ADD_MULT") {
            gained = chips * relic.value;
            deltaMult = relic.value;
            op = "ADD_MULT";
            intensity = 0.5;
            expr = "(" + expr + " + " + to_string(chips) + " * " + to_string(relic.value) + ")";
        } else if (relic.effect == "VAMPIRIC_SURGE") {
            if (heartCount > 0) {
                extraHeartHeal += heartCount * 2;
                gained = chips * relic.value;
                deltaMult = relic.value;
                op = "ADD_MULT";
                intensity = 0.5;
                expr = "(" + expr + " + " + to_string(chips) + " * " + to_string(relic.value) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "SORTED_BONUS") {
            if (sortedThisTurn) {
                sortedTriggered = true;
                gained = chips * relic.value;
                deltaMult = relic.value;
                op = "ADD_MULT";
                intensity = 0.5;
                expr = "(" + expr + " + " + to_string(chips) + " * " + to_string(relic.value) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "X_MULT" || relic.effect == "SMALL_HAND_X") {
            if (relic.effect == "X_MULT" || played.size() <= 3) {
                gained = running * relic.value - running;
                deltaMult = relic.value;
                op = "X_MULT";
                intensity = 0.5;
                expr = "(" + expr + " * " + to_string(relic.value) + ")";
            } else {
                fired = false;
            }
        } else if (relic.effect == "GUARD_BONUS") {
            guardRelicBonus += relic.value;
            fired = false;
        } else {
            fired = false;
        }

        if (fired) {
            running += gained;
            pushEv("RELIC", op, position, relic.name, deltaChips, deltaMult, gained, running, intensity);
        } else {
            pushEv("RELIC_IDLE", "NONE", position, relic.name, 0, 0, 0, running, 0.0);
        }
        position++;
        walk = walk->next;
    }

    long long guardShield = GUARD_BASE_SHIELD + (running > 0 ? running / GUARD_POWER_DIVISOR : 0) + guardRelicBonus;

    out.valid = true;
    out.handName = handName;
    out.basePower = running;
    out.strikeDamage = running;
    out.guardShield = guardShield;
    out.guardCounter = 0;
    out.bonusSpadeDmg = 0;
    out.bonusClubShield = 0;
    out.bonusHeartHeal = vampiricBonus + extraHeartHeal;
    out.bonusDiamondGold = 0;
    out.glitchCount = glitchCount;
    out.sortedBonusActive = sortedTriggered;
    out.infix = expr;
    outInfix = expr;
    outFinalChips = chips;
    outFinalMult = mult;
}

ActionResult GameEngine::previewHand(const DynamicArray<int>& indices, HandPreview& out) const {
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Preview only available during COMBAT.");
    check = validateIndices(indices, 1, MAX_PLAY);
    if (!check.ok) return check;
    string infix;
    long long chips = 0;
    long long mult = 0;
    evaluateSelection(indices, nullptr, out, infix, chips, mult);
    return ActionResult();
}

ActionResult GameEngine::playHand(const DynamicArray<int>& indices, const string& stance) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Cannot play a hand during phase " + phaseName + ".");
    if (stance != "STRIKE" && stance != "GUARD") {
        return fail("INVALID_STANCE", "stance must be \"STRIKE\" or \"GUARD\".");
    }
    check = validateIndices(indices, 1, MAX_PLAY);
    if (!check.ok) return check;

    DynamicArray<Card> played;
    for (int i = 0; i < indices.size(); i++) played.pushBack(handCards[indices[i]]);

    HandPreview preview;
    string expr;
    long long chips = 0;
    long long mult = 0;
    evaluateSelection(indices, &eventLog, preview, expr, chips, mult);

    HandRule rule;
    handRules.get(preview.handName, rule);
    rule.timesPlayed++;
    handRules.insert(preview.handName, rule);

    ExpressionEngine calculator;
    ExpressionReport report;
    report.available = true;
    report.infix = expr;
    report.postfix = calculator.infixToPostfix(expr);
    bool valid = calculator.valid;
    report.postfixSteps = calculator.trace;
    report.prefix = calculator.infixToPrefix(expr);
    valid = valid && calculator.valid;
    report.prefixSteps = calculator.trace;
    report.prefixResult = calculator.evaluatePrefix(report.prefix);
    valid = valid && calculator.valid;
    report.result = calculator.evaluatePostfix(report.postfix);
    valid = valid && calculator.valid;
    report.evaluationSteps = calculator.trace;
    report.valid = valid;
    report.incrementalScore = preview.basePower;
    long long handScore = valid ? llround(report.result) : preview.basePower;
    report.matchesIncremental = valid && handScore == preview.basePower;
    expression = report;

    emit("SCORE", "NONE", -1, preview.handName + " · " + stance, chips, mult, handScore, handScore,
         comboIntensity(handScore));

    long long dealt = stance == "STRIKE" ? preview.strikeDamage : 0;
    int gainedShield = stance == "GUARD" ? (int)preview.guardShield : 0;

    if (gainedShield > 0) {
        shield += gainedShield;
        emit("SHIELD_GAIN", "NONE", -1, "+" + to_string(gainedShield) + " Shield", 0, 0, gainedShield, roundScore, 0.28);
    }
    if (preview.bonusHeartHeal > 0) {
        int beforeHp = hp;
        hp += preview.bonusHeartHeal;
        if (hp > maxHp) hp = maxHp;
        int actualHeal = hp - beforeHp;
        if (actualHeal > 0) {
            emit("HEAL", "NONE", -1, "+" + to_string(actualHeal) + " HP", 0, 0, actualHeal, roundScore, 0.25);
        }
    }
    if (dealt > 0) {
        long long remainingDmg = dealt;
        int armorBroken = 0;
        if (activeEnemy.armor > 0) {
            armorBroken = remainingDmg <= activeEnemy.armor ? (int)remainingDmg : activeEnemy.armor;
            activeEnemy.armor -= armorBroken;
            remainingDmg -= armorBroken;
        }
        int enemyHpDmg = remainingDmg <= activeEnemy.hp ? (int)remainingDmg : activeEnemy.hp;
        activeEnemy.hp -= enemyHpDmg;
        roundScore = activeEnemy.maxHp - activeEnemy.hp;
        emit("ENEMY_HIT", "NONE", -1, "STRIKE " + to_string(dealt) + " DMG", armorBroken, 0, dealt, roundScore,
             comboIntensity(dealt));
    }

    PlayedHand record;
    record.id = nextPlayedId++;
    record.handName = preview.handName;
    record.score = handScore;
    for (int i = 0; i < played.size(); i++) {
        if (i > 0) record.cards += " ";
        record.cards += cardLabel(played[i]);
    }
    bestHands.insert(record);
    worstHands.insert(record);
    lastPlayed = record;
    lastHandAvailable = true;

    removeFromHand(indices);
    combatRound++;

    const RoomNode room = rooms[combatNode];
    bool boss = room.type == "BOSS";
    bool elite = room.type == "ELITE";

    if (activeEnemy.hp <= 0) {
        int goldReward = (boss ? (16 + currentAct * 5) : (elite ? (10 + currentAct * 3) : (6 + currentAct * 2)));
        goldCount += goldReward;
        totalScore += activeEnemy.maxHp + (long long)hp * 5 + (long long)currentAct * 200;
        clearedCount++;
        endCombat();

        if (boss && currentAct >= MAX_ACTS) {
            phaseName = "VICTORY";
            emit("BOSS_DEFEATED", "NONE", room.id, activeEnemy.name, 0, 0, activeEnemy.maxHp, totalScore, 1.0);
            emit("REWARD", "NONE", room.id, "+" + to_string(goldReward) + " gold", 0, 0, goldReward, totalScore, 0.25);
            return ActionResult();
        }

        if (boss) {
            emit("BOSS_DEFEATED", "NONE", room.id, activeEnemy.name, 0, 0, activeEnemy.maxHp, totalScore, 1.0);
        } else {
            emit("BLIND_CLEARED", "NONE", room.id, activeEnemy.name, 0, 0, activeEnemy.maxHp, totalScore, 0.72);
        }
        emit("REWARD", "NONE", room.id, "+" + to_string(goldReward) + " gold", 0, 0, goldReward, totalScore, 0.2);
        openRewardOffer(activeEnemy.name + " Defeated", goldReward, elite || boss, boss, elite || boss);
        return ActionResult();
    }

    runEnemyTurn();

    if (hp <= 0) {
        totalScore += roundScore;
        endCombat();
        phaseName = "GAME_OVER";
        emit("GAME_OVER", "NONE", room.id, activeEnemy.name, 0, 0, 0, totalScore, 0.9);
        return ActionResult();
    }

    beginTurnShield();
    drawToLimit();
    return ActionResult();
}

static bool isMultiplierRelic(const Relic& relic) { return relic.effect == "X_MULT" || relic.effect == "SMALL_HAND_X"; }

void GameEngine::openRewardOffer(const string& sourceTitle, int goldEarned, bool isEliteOrBoss, bool actCleared,
                                 bool allowMultipliers) {
    reward = RewardOffer();
    reward.active = true;
    reward.sourceTitle = sourceTitle;
    reward.goldEarned = goldEarned;
    reward.actCleared = actCleared;
    reward.nextAct = actCleared ? currentAct + 1 : currentAct;
    reward.skipBonusGold = isEliteOrBoss ? 6 : 4;
    reward.skipBonusHp = 8;

    DynamicArray<CodexEntry> bstOrdered = codexTree.inOrder();
    long long bestPeak = bestHands.isEmpty() ? 0 : bestHands.peek().score;
    int minCostFloor = currentAct >= 3 ? 7 : (currentAct == 2 || bestPeak >= 220 ? 6 : 5);

    auto pickRelicFromBst = [&](int avoidId) -> Relic {
        DynamicArray<Relic> candidates;
        for (int i = 0; i < bstOrdered.size(); i++) {
            if (bstOrdered[i].kind != "RELIC") continue;
            if (ownsRelic(bstOrdered[i].id) || bstOrdered[i].id == avoidId) continue;
            Relic relic = relicById(bstOrdered[i].id);
            if (!allowMultipliers && isMultiplierRelic(relic)) continue;
            if (bstOrdered[i].cost >= minCostFloor || candidates.size() < 3) candidates.pushBack(relic);
        }
        if (candidates.isEmpty()) {
            for (int i = 0; i < relicCatalog.size(); i++) {
                if (!ownsRelic(relicCatalog[i].id) && relicCatalog[i].id != avoidId &&
                    (allowMultipliers || !isMultiplierRelic(relicCatalog[i]))) {
                    candidates.pushBack(relicCatalog[i]);
                }
            }
        }
        if (candidates.isEmpty()) return Relic();
        return candidates[randomBelow(candidates.size())];
    };

    const char* enhPool[3] = {"REINFORCED", "FOIL", "VAMPIRIC"};
    const char* enhDesc[3] = {"Reinforced: +8 bonus Chips permanently.",
                              "Foil: +12 bonus Chips when it scores.",
                              "Vampiric: +4 Chips and heals 3 HP when it scores."};

    int optId = 0;
    int firstRelicId = -1;
    if (isEliteOrBoss && relics.size() < RELIC_LIMIT) {
        Relic r = pickRelicFromBst(-1);
        if (r.id > 0) {
            firstRelicId = r.id;
            RewardOption opt;
            opt.id = optId++;
            opt.kind = "RELIC";
            opt.name = r.name;
            opt.description = r.description;
            opt.relic = r;
            reward.options.pushBack(opt);
        }
    }

    while (reward.options.size() < 2) {
        int eIdx = randomBelow(3);
        Card c = makeEnhancedCard(enhPool[eIdx]);
        RewardOption opt;
        opt.id = optId++;
        opt.kind = "CARD";
        opt.name = string(enhPool[eIdx]) + " " + cardLabel(c);
        opt.description = enhDesc[eIdx];
        opt.card = c;
        reward.options.pushBack(opt);
    }

    if (relics.size() < RELIC_LIMIT && (isEliteOrBoss || randomBelow(100) < 55)) {
        Relic r = pickRelicFromBst(firstRelicId);
        if (r.id > 0) {
            RewardOption opt;
            opt.id = optId++;
            opt.kind = "RELIC";
            opt.name = r.name;
            opt.description = r.description;
            opt.relic = r;
            reward.options.pushBack(opt);
        }
    }
    if (reward.options.size() < 3) {
        int eIdx = randomBelow(3);
        Card c = makeEnhancedCard(enhPool[eIdx]);
        RewardOption opt;
        opt.id = optId++;
        opt.kind = "CARD";
        opt.name = string(enhPool[eIdx]) + " " + cardLabel(c);
        opt.description = enhDesc[eIdx];
        opt.card = c;
        reward.options.pushBack(opt);
    }

    phaseName = "REWARD";
}

ActionResult GameEngine::claimReward(int choice, bool skip) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "REWARD" || !reward.active) {
        return fail("INVALID_PHASE", "No active reward draft to claim.");
    }
    if (skip) {
        goldCount += reward.skipBonusGold;
        hp += reward.skipBonusHp;
        if (hp > maxHp) hp = maxHp;
        emit("REWARD_SKIP", "NONE", -1,
             "+" + to_string(reward.skipBonusGold) + "g & +" + to_string(reward.skipBonusHp) + " HP", 0, 0, 0,
             totalScore, 0.2);
    } else {
        if (choice < 0 || choice >= reward.options.size()) {
            return fail("INVALID_INDEX", "Reward choice out of range.");
        }
        const RewardOption opt = reward.options[choice];
        if (opt.kind == "RELIC") {
            if (relics.size() >= RELIC_LIMIT) {
                return fail("RELIC_SLOTS_FULL", "Relic slots are full (" + to_string(RELIC_LIMIT) + ").");
            }
            relics.insertTail(opt.relic);
            emit("REWARD_CLAIM", "NONE", choice, "Relic: " + opt.name, 0, 0, 0, totalScore, 0.4);
        } else if (opt.kind == "CARD") {
            masterDeck.insertTail(opt.card);
            emit("REWARD_CLAIM", "NONE", choice, "Card: " + opt.name, 0, 0, 0, totalScore, 0.35);
        } else {
            goldCount += opt.goldAmount;
            emit("REWARD_CLAIM", "NONE", choice, "+" + to_string(opt.goldAmount) + "g", 0, 0, opt.goldAmount,
                 totalScore, 0.3);
        }
    }

    bool advanceAct = reward.actCleared;
    reward = RewardOffer();

    if (advanceAct && currentAct < MAX_ACTS) {
        currentAct++;
        int actHeal = maxHp / 4;
        hp += actHeal;
        if (hp > maxHp) hp = maxHp;
        buildActMap(currentAct);
        refreshShopStock();
        phaseName = "MAP";
        emit("ACT_ADVANCE", "NONE", currentNode, "Entered Act " + to_string(currentAct) + " (+" + to_string(actHeal) + " HP)",
             0, 0, 0, totalScore, 0.55);
    } else {
        phaseName = "MAP";
    }
    return ActionResult();
}

void GameEngine::openCampfire() {
    campfire = CampfireState();
    campfire.active = true;
    campfire.healAmount = (maxHp * 30) / 100;
    campfire.used = false;
    phaseName = "CAMPFIRE";
    emit("ENTER_CAMPFIRE", "NONE", currentNode, rooms[currentNode].label, 0, 0, 0, totalScore, 0.25);
}

ActionResult GameEngine::campfireAction(const string& action, int cardId) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "CAMPFIRE" || !campfire.active) {
        return fail("INVALID_PHASE", "Not currently at a campfire.");
    }
    if (action == "REST") {
        int before = hp;
        hp += campfire.healAmount;
        if (hp > maxHp) hp = maxHp;
        int healed = hp - before;
        campfire = CampfireState();
        phaseName = "MAP";
        emit("CAMPFIRE_REST", "NONE", currentNode, "Restored +" + to_string(healed) + " HP", 0, 0, healed, totalScore,
             0.3);
        return ActionResult();
    }
    if (action == "PRUNE") {
        if (masterDeck.size() <= 15) {
            return fail("DECK_TOO_SMALL", "Cannot prune below 15 cards in your deck.");
        }
        if (!masterDeck.removeById(cardId)) {
            return fail("INVALID_CARD", "Card ID " + to_string(cardId) + " not found in your deck.");
        }
        campfire = CampfireState();
        phaseName = "MAP";
        emit("DECK_PRUNE", "NONE", cardId, "Pruned card #" + to_string(cardId), 0, 0, 0, totalScore, 0.35);
        return ActionResult();
    }
    return fail("INVALID_ACTION", "Campfire action must be \"REST\" or \"PRUNE\".");
}

void GameEngine::openMysteryEvent() {
    currentEvent = EventEncounter();
    currentEvent.active = true;
    currentEvent.resolved = false;
    int eid = randomBelow(5);
    currentEvent.eventId = eid;

    auto addChoice = [&](int id, const string& label, const string& desc, const string& hint) {
        EventChoice c;
        c.id = id;
        c.label = label;
        c.description = desc;
        c.outcomeHint = hint;
        currentEvent.choices.pushBack(c);
    };

    if (eid == 0) {
        currentEvent.title = "The Recursive Shrine";
        currentEvent.flavor = "A humming monolith offers to rewrite your memory pointer—at a toll of lifeblood.";
        addChoice(0, "Blood Sacrifice", "Lose 12 HP to claim a random Relic from the BST Codex.", "-12 HP · +1 Relic");
        addChoice(1, "Extract Cache", "Safely siphon loose gold from the shrine.", "+9 Gold");
        addChoice(2, "Walk Away", "Restore +8 HP by resting beside the monument.", "+8 HP");
    } else if (eid == 1) {
        currentEvent.title = "Corrupted Cache";
        currentEvent.flavor = "Inside a cracked server rack glints a Foil Ace wrapped in unstable Glitch code.";
        addChoice(0, "Grab the Foil Card", "Add a Foil Ace AND 1 Glitch curse to your persistent deck.", "+Foil Card · +1 Glitch");
        addChoice(1, "Purge the Rack", "Scrub 1 Glitch card (or lowest card) from your deck.", "Prune 1 weak card");
        addChoice(2, "Sell Scrap Parts", "Harvest copper traces for quick coin.", "+7 Gold");
    } else if (eid == 2) {
        currentEvent.title = "The Gambler's Hash";
        currentEvent.flavor = "A hooded dealer spins an 11-bucket wheel. Double your wager or lose your stake.";
        addChoice(0, "Wager 8 Gold", "60% chance to win +20 Gold; 40% chance to lose 8 Gold.", "High-Risk Gold");
        addChoice(1, "Buy Vampiric Ace", "Pay 6 Gold to insert a Vampiric card into your deck.", "-6g · +Vampiric Card");
        addChoice(2, "Decline", "Keep your gold and move on safely.", "No risk");
    } else if (eid == 3) {
        currentEvent.title = "Pointer Surgeon";
        currentEvent.flavor = "An automaton offers to re-solder your Singly Linked List for higher peak throughput.";
        addChoice(0, "Reinforce Two Cards", "Pay 7 Gold to upgrade 2 random cards in your deck to Reinforced.", "-7g · +2 Upgrades");
        addChoice(1, "Expand Max Vitality", "Pay 6 Gold to gain +10 Max HP and heal +10 HP.", "-6g · +10 Max HP");
        addChoice(2, "Free Diagnostics", "Heal +10 HP with zero cost.", "+10 HP");
    } else {
        currentEvent.title = "Ancient Compiler";
        currentEvent.flavor = "Golden registers pulse with raw multiplier energy. Touching them risks an overflow shock.";
        addChoice(0, "Overclock Deck", "Take 10 damage to insert a Foil card and gain +10 Gold.", "-10 HP · +Foil & +10g");
        addChoice(1, "Stabilize Core", "Heal +16 HP by venting the overloaded registers.", "+16 HP");
        addChoice(2, "Salvage Gold", "Collect 8 Gold cleanly.", "+8 Gold");
    }

    phaseName = "EVENT";
    emit("ENTER_EVENT", "NONE", currentNode, currentEvent.title, 0, 0, 0, totalScore, 0.3);
}

ActionResult GameEngine::chooseEvent(int choice) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "EVENT" || !currentEvent.active) {
        return fail("INVALID_PHASE", "Not currently in a Mystery Event.");
    }
    if (currentEvent.resolved) {
        return fail("ALREADY_RESOLVED", "Event already resolved. Leave the event to continue.");
    }
    if (choice < 0 || choice >= currentEvent.choices.size()) {
        return fail("INVALID_INDEX", "Event choice out of range.");
    }

    int eid = currentEvent.eventId;
    string outcome;

    if (eid == 0) {
        if (choice == 0) {
            if (hp <= 12) return fail("INSUFFICIENT_HP", "You need more than 12 HP to make this sacrifice.");
            if (relics.size() >= RELIC_LIMIT) return fail("RELIC_SLOTS_FULL", "Relic slots are full.");
            hp -= 12;
            DynamicArray<Relic> avail;
            for (int i = 0; i < relicCatalog.size(); i++) {
                if (!ownsRelic(relicCatalog[i].id)) avail.pushBack(relicCatalog[i]);
            }
            if (!avail.isEmpty()) {
                Relic r = avail[randomBelow(avail.size())];
                relics.insertTail(r);
                outcome = "Paid 12 HP and claimed Relic: " + r.name + "!";
            } else {
                goldCount += 15;
                outcome = "All relics owned — the shrine refunded +15 Gold.";
            }
        } else if (choice == 1) {
            goldCount += 9;
            outcome = "Siphoned +9 Gold from the shrine.";
        } else {
            hp += 8;
            if (hp > maxHp) hp = maxHp;
            outcome = "Rested peacefully and restored +8 HP.";
        }
    } else if (eid == 1) {
        if (choice == 0) {
            Card foil;
            foil.id = nextCardId++;
            foil.rank = 14;
            foil.suit = randomBelow(4);
            foil.enhancement = "FOIL";
            masterDeck.insertTail(foil);
            masterDeck.insertTail(makeGlitchCard());
            outcome = "Added Foil " + cardLabel(foil) + " and 1 Glitch curse to your deck.";
        } else if (choice == 1) {
            int pruneId = -1;
            int lowRank = 99;
            masterDeck.traverse([&](const Card& c) {
                if (isGlitchCard(c)) {
                    pruneId = c.id;
                    lowRank = -1;
                } else if (lowRank >= 0 && c.rank < lowRank) {
                    lowRank = c.rank;
                    pruneId = c.id;
                }
            });
            if (pruneId >= 0 && masterDeck.size() > 15) {
                masterDeck.removeById(pruneId);
                outcome = lowRank == -1 ? "Purged 1 Glitch card from your deck!" : "Pruned your weakest card from the deck.";
            } else {
                outcome = "Your deck was already lean — nothing to purge.";
            }
        } else {
            goldCount += 7;
            outcome = "Salvaged +7 Gold from scrap connectors.";
        }
    } else if (eid == 2) {
        if (choice == 0) {
            if (goldCount < 8) return fail("INSUFFICIENT_GOLD", "Need 8 Gold to place this wager.");
            goldCount -= 8;
            if (randomBelow(100) < 60) {
                goldCount += 20;
                outcome = "Hash hit! You won +20 Gold (net +12g)!";
            } else {
                outcome = "Hash collision! Lost your 8 Gold wager.";
            }
        } else if (choice == 1) {
            if (goldCount < 6) return fail("INSUFFICIENT_GOLD", "Need 6 Gold to buy the Vampiric card.");
            goldCount -= 6;
            Card vamp = makeEnhancedCard("VAMPIRIC");
            masterDeck.insertTail(vamp);
            outcome = "Purchased Vampiric " + cardLabel(vamp) + " and linked it into your deck.";
        } else {
            outcome = "You tipped your hat and left the table untouched.";
        }
    } else if (eid == 3) {
        if (choice == 0) {
            if (goldCount < 7) return fail("INSUFFICIENT_GOLD", "Need 7 Gold for upgrades.");
            goldCount -= 7;
            int upgraded = 0;
            SinglyLinkedList<Card>::Node* walk = masterDeck.headNode();
            while (walk && upgraded < 2) {
                if (walk->data.enhancement == "NONE" && walk->data.rank >= 10) {
                    walk->data.enhancement = "REINFORCED";
                    upgraded++;
                }
                walk = walk->next;
            }
            outcome = "Upgraded " + to_string(upgraded) + " high cards to Reinforced (+8 Chips)!";
        } else if (choice == 1) {
            if (goldCount < 6) return fail("INSUFFICIENT_GOLD", "Need 6 Gold for vitality expansion.");
            goldCount -= 6;
            maxHp += 10;
            hp += 10;
            outcome = "Expanded Max HP to " + to_string(maxHp) + " and restored +10 HP!";
        } else {
            hp += 10;
            if (hp > maxHp) hp = maxHp;
            outcome = "Completed free diagnostics and healed +10 HP.";
        }
    } else {
        if (choice == 0) {
            if (hp <= 10) return fail("INSUFFICIENT_HP", "Need more than 10 HP to overclock.");
            hp -= 10;
            Card foil = makeEnhancedCard("FOIL");
            masterDeck.insertTail(foil);
            goldCount += 10;
            outcome = "Overclocked! Lost 10 HP, gained Foil " + cardLabel(foil) + " and +10 Gold.";
        } else if (choice == 1) {
            hp += 16;
            if (hp > maxHp) hp = maxHp;
            outcome = "Stabilized your core and restored +16 HP.";
        } else {
            goldCount += 8;
            outcome = "Salvaged +8 Gold cleanly.";
        }
    }

    currentEvent.resolved = true;
    currentEvent.resolutionText = outcome;
    emit("EVENT_RESOLVED", "NONE", choice, outcome, 0, 0, 0, totalScore, 0.35);
    return ActionResult();
}

ActionResult GameEngine::leaveEvent() {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "EVENT") return fail("INVALID_PHASE", "Not currently in a Mystery Event.");
    currentEvent = EventEncounter();
    phaseName = "MAP";
    emit("EVENT_LEAVE", "NONE", currentNode, "Returned to map", 0, 0, 0, totalScore, 0.1);
    return ActionResult();
}

ActionResult GameEngine::holdPush(int index) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Hold Stack can only be used during COMBAT.");
    if (holdStack.size() >= HOLD_LIMIT) {
        return fail("HOLD_STACK_FULL", "Hold Stack is full (max " + to_string(HOLD_LIMIT) + " cards).");
    }
    if (index < 0 || index >= handCards.size()) {
        return fail("INVALID_INDEX", "Card index out of range.");
    }
    Card chosen = handCards[index];
    handCards.removeAt(index);
    holdStack.push(chosen);
    emit("HOLD_PUSH", "NONE", index, "Pushed " + cardLabel(chosen) + " to Hold Stack", 0, 0, 0, roundScore, 0.2);
    return ActionResult();
}

ActionResult GameEngine::holdPop() {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Hold Stack can only be used during COMBAT.");
    if (holdStack.isEmpty()) return fail("HOLD_STACK_EMPTY", "Hold Stack is empty.");
    if (handCards.size() >= MAX_HAND_LIMIT + 2) {
        return fail("HAND_FULL", "Hand is at maximum capacity.");
    }
    Card topCard = holdStack.pop();
    handCards.pushBack(topCard);
    emit("HOLD_POP", "NONE", handCards.size() - 1, "Popped " + cardLabel(topCard) + " into hand", 0, 0, 0, roundScore,
         0.25);
    return ActionResult();
}

ActionResult GameEngine::discardCards(const DynamicArray<int>& indices) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Cannot discard during phase " + phaseName + ".");
    if (discardsLeft <= 0) return fail("NO_DISCARDS", "No discards left this combat.");
    check = validateIndices(indices, 1, MAX_PLAY);
    if (!check.ok) return check;
    for (int i = 0; i < indices.size(); i++) {
        emit("DISCARD", "NONE", indices[i], cardLabel(handCards[indices[i]]), 0, 0, 0, roundScore, 0.1);
    }
    removeFromHand(indices);
    discardsLeft--;
    drawToLimit();
    return ActionResult();
}

static int suitPriority(int suit) {
    if (suit == 0) return 0;
    if (suit == 1) return 1;
    if (suit == 3) return 2;
    if (suit == 2) return 3;
    return 4;
}

ActionResult GameEngine::sortHand(const string& by, const string& algo) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Cannot sort the hand during phase " + phaseName + ".");
    if (by != "rank" && by != "suit") return fail("INVALID_SORT_KEY", "by must be \"rank\" or \"suit\".");
    if (algo != "merge" && algo != "quick") return fail("INVALID_SORT_ALGO", "algo must be \"merge\" or \"quick\".");
    SortStats stats;
    bool ordered = true;
    if (by == "rank") {
        auto before = [](const Card& a, const Card& b) {
            if (a.rank != b.rank) return a.rank > b.rank;
            return suitPriority(a.suit) < suitPriority(b.suit);
        };
        if (algo == "quick") stats = quickSort(handCards, before);
        else stats = mergeSort(handCards, before);
        for (int i = 1; i < handCards.size(); i++) {
            if (before(handCards[i], handCards[i - 1])) ordered = false;
        }
    } else {
        auto before = [](const Card& a, const Card& b) {
            int sa = suitPriority(a.suit);
            int sb = suitPriority(b.suit);
            if (sa != sb) return sa < sb;
            return a.rank > b.rank;
        };
        if (algo == "merge") stats = mergeSort(handCards, before);
        else stats = quickSort(handCards, before);
        for (int i = 1; i < handCards.size(); i++) {
            if (before(handCards[i], handCards[i - 1])) ordered = false;
        }
    }
    sortedThisTurn = true;
    lastSort.algo = algo;
    lastSort.by = by;
    lastSort.size = handCards.size();
    lastSort.comparisons = stats.comparisons;
    lastSort.swaps = stats.swaps;
    lastSort.durationMs = stats.durationMs;
    lastSort.sorted = ordered;
    lastSort.midSplitCount = stats.midSplits.size();
    sortAvailable = true;
    emit("HAND_SORTED", "NONE", -1, algo + " by " + by, 0, 0, 0, roundScore, 0.12);
    return ActionResult();
}

ActionResult GameEngine::swapRelics(int indexA, int indexB) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    int n = relics.size();
    if (indexA < 0 || indexA >= n || indexB < 0 || indexB >= n) {
        return fail("INVALID_INDEX", "Relic indices must be in [0, " + to_string(n - 1) + "].");
    }
    if (indexA == indexB) return fail("INVALID_INDEX", "indexA and indexB must differ.");
    Relic a = relics.getAt(indexA);
    Relic b = relics.getAt(indexB);
    int gap = indexA - indexB;
    if (gap == 1 || gap == -1) {
        relics.swapAdjacent(indexA, indexB);
    } else {
        relics.getAt(indexA) = b;
        relics.getAt(indexB) = a;
    }
    emit("RELIC_SWAP", "NONE", indexA, a.name + " / " + b.name, 0, 0, 0, totalScore, 0.2);
    eventLog[eventLog.size() - 1].targetIndex = indexB;
    return ActionResult();
}

bool GameEngine::ownsRelic(int relicId) const {
    DoublyLinkedList<Relic>::Node* walk = relics.headNode();
    while (walk) {
        if (walk->data.id == relicId) return true;
        walk = walk->next;
    }
    return false;
}

int GameEngine::relicValueByEffect(const string& effect) const {
    int sum = 0;
    DoublyLinkedList<Relic>::Node* walk = relics.headNode();
    while (walk) {
        if (walk->data.effect == effect) sum += walk->data.value;
        walk = walk->next;
    }
    return sum;
}

bool GameEngine::stockHasRelic(int relicId) const {
    DynamicArray<ShopItem> stock = shopStock.dump();
    for (int i = 0; i < stock.size(); i++) {
        if (stock[i].relicId == relicId) return true;
    }
    return false;
}

Relic GameEngine::relicById(int relicId) const {
    for (int i = 0; i < relicCatalog.size(); i++) {
        if (relicCatalog[i].id == relicId) return relicCatalog[i];
    }
    return Relic();
}

ShopItem GameEngine::makeShopItem() {
    ShopItem item;
    item.id = nextShopItemId++;

    int roll = randomBelow(100);
    if (roll < 55) {
        DynamicArray<Relic> candidates;
        for (int i = 0; i < relicCatalog.size(); i++) {
            const Relic& r = relicCatalog[i];
            if (ownsRelic(r.id) || stockHasRelic(r.id)) continue;
            if (currentAct == 1 && r.cost > 10) continue;
            candidates.pushBack(r);
        }
        if (!candidates.isEmpty()) {
            const Relic& picked = candidates[randomBelow(candidates.size())];
            item.kind = "RELIC";
            item.name = picked.name;
            item.cost = picked.cost;
            item.relicId = picked.id;
            item.description = picked.description;
            return item;
        }
    }

    int kindRoll = randomBelow(4);
    if (kindRoll == 0) {
        const char* enhs[3] = {"REINFORCED", "FOIL", "VAMPIRIC"};
        int e = randomBelow(3);
        Card c = makeEnhancedCard(enhs[e]);
        item.kind = "CARD";
        item.name = string(enhs[e]) + " " + cardLabel(c);
        item.cost = e == 1 ? 6 : 5;
        item.card = c;
        item.description = e == 0 ? "Insert Reinforced card (+8 Chips) into your persistent deck."
                                  : (e == 1 ? "Insert Foil card (+12 Chips when it scores) into deck."
                                            : "Insert Vampiric card (+4 Chips, +3 Heal) into deck.");
        return item;
    }
    if (kindRoll == 1) {
        item.kind = "HEAL_POTION";
        item.name = "Vitality Tonic";
        item.cost = 4;
        item.description = "Restore +20 HP immediately.";
        return item;
    }
    if (kindRoll == 2 && handLimit() < MAX_HAND_LIMIT) {
        item.kind = "EXTRA_HAND";
        item.name = "Expanded Draw";
        item.cost = 6;
        item.description = "+1 max hand size in combat (up to 10 cards).";
        return item;
    }
    item.kind = "EXTRA_DISCARD";
    item.name = "Extra Discard";
    item.cost = 4;
    item.description = "+1 discard charge in every combat for the rest of the run.";
    return item;
}

void GameEngine::restockShop() {
    while (!shopStock.isFull()) shopStock.enqueue(makeShopItem());
}

void GameEngine::refreshShopStock() {
    shopStock = CircularQueue<ShopItem>(SHOP_SLOTS);
    restockShop();
}

ActionResult GameEngine::buy(int slot) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "SHOP") return fail("NOT_IN_SHOP", "Move onto a SHOP node before buying.");
    int n = shopStock.size();
    if (slot < 0 || slot >= n) return fail("INVALID_SLOT", "slot must be in [0, " + to_string(n - 1) + "].");
    DynamicArray<ShopItem> stock = shopStock.dump();
    const ShopItem wanted = stock[slot];
    if (goldCount < wanted.cost) {
        return fail("INSUFFICIENT_GOLD",
                    wanted.name + " costs " + to_string(wanted.cost) + " gold; you have " + to_string(goldCount) + ".");
    }
    if (wanted.kind == "RELIC" && relics.size() >= RELIC_LIMIT) {
        return fail("RELIC_SLOTS_FULL", "Relic slots are full (" + to_string(RELIC_LIMIT) + ").");
    }
    if (wanted.kind == "EXTRA_HAND" && handLimit() >= MAX_HAND_LIMIT) {
        return fail("HAND_FULL", "Hand size is already at the maximum (" + to_string(MAX_HAND_LIMIT) + ").");
    }
    ShopItem bought;
    for (int i = 0; i < n; i++) {
        ShopItem item = shopStock.dequeue();
        if (i == slot) bought = item;
        else shopStock.enqueue(item);
    }
    goldCount -= bought.cost;
    if (bought.kind == "RELIC") relics.insertTail(relicById(bought.relicId));
    else if (bought.kind == "CARD") masterDeck.insertTail(bought.card);
    else if (bought.kind == "HEAL_POTION") {
        hp += 20;
        if (hp > maxHp) hp = maxHp;
    } else if (bought.kind == "EXTRA_HAND") extraHands++;
    else if (bought.kind == "EXTRA_DISCARD") extraDiscards++;
    emit("PURCHASE", "NONE", slot, bought.name, 0, 0, -bought.cost, totalScore, 0.35);
    restockShop();
    DynamicArray<ShopItem> after = shopStock.dump();
    emit("RESTOCK", "NONE", after.size() - 1, after[after.size() - 1].name, 0, 0, 0, totalScore, 0.1);
    return ActionResult();
}

ActionResult GameEngine::shopPrune(int cardId) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "SHOP") return fail("NOT_IN_SHOP", "Move onto a SHOP node before pruning.");
    if (goldCount < SHOP_PRUNE_COST) {
        return fail("INSUFFICIENT_GOLD", "Pruning costs " + to_string(SHOP_PRUNE_COST) + " gold.");
    }
    if (masterDeck.size() <= 15) {
        return fail("DECK_TOO_SMALL", "Cannot prune below 15 cards.");
    }
    if (!masterDeck.removeById(cardId)) {
        return fail("INVALID_CARD", "Card ID " + to_string(cardId) + " not found in your deck.");
    }
    goldCount -= SHOP_PRUNE_COST;
    shopPrunedHere = true;
    emit("DECK_PRUNE", "NONE", cardId, "Pruned card #" + to_string(cardId), 0, 0, -SHOP_PRUNE_COST, totalScore, 0.3);
    return ActionResult();
}

ActionResult GameEngine::saveScore(const string& name, long long score) {
    beginAction();
    if (name.empty() || (int)name.size() > NAME_MAX) {
        return fail("INVALID_NAME", "playerName must be 1 to " + to_string(NAME_MAX) + " characters.");
    }
    if (score < 0 || score > SCORE_MAX) return fail("INVALID_SCORE", "score must be in [0, 1000000000].");
    LeaderEntry entry;
    entry.id = nextLeaderId++;
    entry.name = name;
    entry.score = score;
    leaderboard.insert(entry);
    double intensity = leaderboard.lastRotation == "NONE" ? 0.4 : 0.75;
    emit("LEADERBOARD_INSERT", "NONE", entry.id, leaderboard.lastRotation, 0, 0, score, score, intensity);
    return ActionResult();
}

ActionResult GameEngine::traverseCodex(const string& mode) {
    beginAction();
    if (mode != "inorder" && mode != "preorder" && mode != "postorder") {
        return fail("INVALID_MODE", "mode must be inorder, preorder or postorder.");
    }
    codex.available = true;
    codex.mode = mode;
    codex.size = codexTree.size();
    if (mode == "inorder") codex.entries = codexTree.inOrder();
    else if (mode == "preorder") codex.entries = codexTree.preOrder();
    else codex.entries = codexTree.postOrder();
    codex.minCost = codexTree.findMin();
    codex.maxCost = codexTree.findMax();
    emit("CODEX_TRAVERSE", "NONE", -1, mode, 0, 0, 0, 0, 0.05);
    return ActionResult();
}

ActionResult GameEngine::runSortBenchmark(int size) {
    beginAction();
    if (size < 1 || size > BENCHMARK_MAX) {
        return fail("INVALID_SIZE", "size must be in [1, " + to_string(BENCHMARK_MAX) + "].");
    }
    unsigned long long state = 0x2545F4914F6CDD1DULL ^ (unsigned long long)size;
    DynamicArray<Card> source(size);
    for (int i = 0; i < size; i++) {
        state ^= state << 13;
        state ^= state >> 7;
        state ^= state << 17;
        Card card;
        card.id = i;
        card.rank = 2 + (int)(state % 13ULL);
        card.suit = (int)((state >> 8) % 4ULL);
        source.pushBack(card);
    }
    const char* names[5] = {"bubble", "insertion", "selection", "merge", "quick"};
    benchmark.available = true;
    benchmark.size = size;
    double slowest = 0.0;
    for (int a = 0; a < 5; a++) {
        DynamicArray<Card> work(source);
        SortStats stats;
        if (a == 0) stats = bubbleSort(work);
        else if (a == 1) stats = insertionSort(work);
        else if (a == 2) stats = selectionSort(work);
        else if (a == 3) stats = mergeSort(work);
        else stats = quickSort(work);
        bool ordered = true;
        for (int i = 1; i < work.size(); i++) {
            if (work[i] < work[i - 1]) ordered = false;
        }
        SortReport report;
        report.algo = names[a];
        report.by = "rank";
        report.size = size;
        report.comparisons = stats.comparisons;
        report.swaps = stats.swaps;
        report.durationMs = stats.durationMs;
        report.sorted = ordered;
        report.midSplitCount = stats.midSplits.size();
        benchmark.results.pushBack(report);
        if (stats.durationMs > slowest) slowest = stats.durationMs;
    }
    for (int a = 0; a < benchmark.results.size(); a++) {
        double share = slowest > 0.0 ? benchmark.results[a].durationMs / slowest : 0.0;
        emit("SORT_BENCHMARK", "NONE", a, benchmark.results[a].algo, 0, 0, benchmark.results[a].comparisons, 0,
             0.1 + 0.4 * share);
    }
    return ActionResult();
}

ActionResult GameEngine::moveTo(int nodeId) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "MAP" && phaseName != "SHOP") {
        return fail("INVALID_PHASE", "Cannot move during phase " + phaseName + ".");
    }
    if (nodeId < 0 || nodeId >= rooms.size()) {
        return fail("INVALID_NODE", "nodeId must be in [0, " + to_string(rooms.size() - 1) + "].");
    }
    if (floorMap.neighbors(currentNode).indexOf(nodeId) < 0) {
        return fail("NOT_ADJACENT", "Node " + to_string(nodeId) + " is not reachable from node " +
                                        to_string(currentNode) + ".");
    }
    currentNode = nodeId;
    visited.pushBack(nodeId);
    const RoomNode room = rooms[nodeId];
    emit("MOVE", "NONE", nodeId, room.label, 0, 0, 0, totalScore, 0.1);
    if (room.type == "SHOP") {
        phaseName = "SHOP";
        shopPrunedHere = false;
        refreshShopStock();
        emit("ENTER_SHOP", "NONE", nodeId, room.label, 0, 0, 0, totalScore, 0.25);
    } else if (room.type == "CAMPFIRE") {
        openCampfire();
    } else if (room.type == "EVENT") {
        openMysteryEvent();
    } else if (room.type == "TREASURE") {
        int bonusGold = 8 + currentAct * 4;
        goldCount += bonusGold;
        emit("ENTER_TREASURE", "NONE", nodeId, room.label, 0, 0, bonusGold, totalScore, 0.45);
        openRewardOffer(room.label + " Vault", bonusGold, true, false, false);
    } else {
        startCombat(room);
    }
    return ActionResult();
}

CombatView GameEngine::combat() const {
    CombatView view;
    view.active = combatActive;
    if (!combatActive) return view;
    view.nodeId = combatNode;
    view.nodeType = rooms[combatNode].type;
    view.isBoss = view.nodeType == "BOSS";
    view.isElite = view.nodeType == "ELITE";
    view.enemy = activeEnemy;
    view.targetScore = activeEnemy.maxHp;
    view.roundScore = activeEnemy.maxHp - activeEnemy.hp;
    view.handsLeft = handsLeft;
    view.discardsLeft = discardsLeft;
    view.round = combatRound;
    view.sortedThisTurn = sortedThisTurn;
    return view;
}

bool GameEngine::hasNextIntent() const { return combatActive && !intents.isEmpty(); }

Intent GameEngine::nextIntent() const { return intents.peek(); }

bool GameEngine::hasActiveDebuff() const {
    if (!combatActive || debuffWheel.isEmpty()) return false;
    string t = rooms[combatNode].type;
    return t == "BOSS" || t == "ELITE";
}

Debuff GameEngine::activeDebuff() const { return debuffWheel.current(); }

DynamicArray<int> GameEngine::availableMoves() const {
    if (phaseName != "MAP" && phaseName != "SHOP") return DynamicArray<int>();
    return floorMap.neighbors(currentNode);
}

DynamicArray<PQEntry<Intent>> GameEngine::intentsHighestFirst() const { return intents.dump(); }

MapView GameEngine::mapView() const {
    MapView view;
    view.act = currentAct;
    view.maxActs = MAX_ACTS;
    view.nodes = rooms;
    view.edges = mapEdges;
    view.visitedPath = visited;
    view.currentNodeId = currentNode;
    view.bossNodeId = bossNode;
    for (int i = 0; i < rooms.size(); i++) view.reachableToBoss.pushBack(floorMap.dfsReachable(i, bossNode));
    int origin = currentNode >= 0 ? currentNode : 0;
    view.dfsReachable = floorMap.dfsReachable(origin, bossNode);
    view.dfsOrder = floorMap.dfsOrder(origin);
    BfsTrace trace = floorMap.bfsTrace(origin, bossNode);
    view.bfsFound = trace.found;
    view.bfsShortestPath = trace.path;
    view.bfsVisitOrder = trace.visitOrder;
    view.minFightsToBoss = minFightsToBoss(origin);
    return view;
}

AvlView GameEngine::avlView() const {
    AvlView view;
    view.size = leaderboard.size();
    view.height = leaderboard.height();
    view.lastRotation = leaderboard.lastRotation;
    view.llCount = leaderboard.rotationCount("LL");
    view.rrCount = leaderboard.rotationCount("RR");
    view.lrCount = leaderboard.rotationCount("LR");
    view.rlCount = leaderboard.rotationCount("RL");
    view.nodes = leaderboard.dump();
    DynamicArray<LeaderEntry> ascending = leaderboard.inOrder();
    for (int i = ascending.size() - 1; i >= 0 && view.ranking.size() < 10; i--) view.ranking.pushBack(ascending[i]);
    return view;
}

HashView GameEngine::hashView() const {
    HashView view;
    view.bucketCount = handRules.bucketCount();
    view.size = handRules.size();
    view.collisionCount = handRules.totalCollisionCount();
    view.slots = handRules.bucketDump();
    return view;
}

HeapView GameEngine::maxHeapView() const {
    HeapView view;
    view.size = bestHands.size();
    view.valid = bestHands.isValid();
    view.hasRoot = !bestHands.isEmpty();
    if (view.hasRoot) view.root = bestHands.peek();
    view.items = bestHands.dump();
    return view;
}

HeapView GameEngine::minHeapView() const {
    HeapView view;
    view.size = worstHands.size();
    view.valid = worstHands.isValid();
    view.hasRoot = !worstHands.isEmpty();
    if (view.hasRoot) view.root = worstHands.peek();
    view.items = worstHands.dump();
    return view;
}
