#include "GameEngine.h"
#include <chrono>
#include <cmath>
#include <cstdlib>

using namespace std;

static const int HAND_LIMIT = 8;
static const int RELIC_LIMIT = 6;
static const int SHOP_SLOTS = 4;
static const int HAND_RULE_BUCKETS = 11;
static const int MAX_PLAY = 5;
static const int BASE_HANDS = 4;
static const int BASE_DISCARDS = 3;
static const int START_GOLD = 8;
static const int BENCHMARK_MAX = 10000;
static const int NAME_MAX = 24;
static const long long SCORE_MAX = 1000000000LL;
static const int EXTRA_HAND_ID = 101;
static const int EXTRA_DISCARD_ID = 102;

GameEngine::GameEngine()
    : handRules(HAND_RULE_BUCKETS), nextLeaderId(1), currentRunId(0), phaseName("NO_GAME"), goldCount(0),
      totalScore(0), extraHands(0), extraDiscards(0), rngState(88172645463325252ULL), currentNode(-1), bossNode(-1),
      bossReachable(false), combatActive(false), combatNode(-1), targetScore(0), roundScore(0), handsLeft(0),
      discardsLeft(0), combatRound(0), lowestIntentPriority(0), shopStock(SHOP_SLOTS), nextShopItemId(1),
      shopCursor(0), consumableToggle(0), nextPlayedId(1), lastHandAvailable(false), sortAvailable(false) {
    seedHandRules();
    seedRelicCatalog();
    seedCodex();
    seedLeaderboard();
    buildFloorMap();
}

GameEngine::~GameEngine() {}

int GameEngine::relicLimit() const { return RELIC_LIMIT; }

int GameEngine::handLimit() const { return HAND_LIMIT; }

void GameEngine::seedHandRules() {
    const char* names[9] = {"HIGH_CARD", "PAIR",       "TWO_PAIR",       "THREE_OF_A_KIND", "STRAIGHT",
                            "FLUSH",     "FULL_HOUSE", "FOUR_OF_A_KIND", "STRAIGHT_FLUSH"};
    int chips[9] = {5, 10, 20, 30, 30, 35, 40, 60, 100};
    int mult[9] = {1, 2, 2, 3, 4, 4, 4, 7, 8};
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
    Spec specs[10] = {
        {"Whetstone", "ADD_CHIPS", 40, -1, 5, "+40 Chips, worth 40 x hand Mult at this point in the chain."},
        {"Triple Crown", "X_MULT", 3, -1, 9, "x3 to the running score."},
        {"Twin Mirror", "X_MULT", 2, -1, 7, "x2 to the running score."},
        {"Gilded Coin", "ADD_SCORE", 100, -1, 4, "+100 flat score."},
        {"Ember Heart", "SUIT_CHIPS", 15, 1, 5, "+15 Chips for every Heart played."},
        {"Frost Spade", "SUIT_CHIPS", 15, 0, 5, "+15 Chips for every Spade played."},
        {"Diamond Lens", "SUIT_CHIPS", 15, 2, 5, "+15 Chips for every Diamond played."},
        {"Lucky Clover", "ADD_MULT", 4, -1, 6, "+4 Mult applied to every Chip scored so far."},
        {"Minimalist Ring", "SMALL_HAND_X", 2, -1, 6, "x2 to the running score when 3 or fewer cards are played."},
        {"Pocket Watch", "HELD_CHIPS", 12, -1, 5, "+12 Chips for every card still held in hand."}};
    relicCatalog.clear();
    for (int i = 0; i < 10; i++) {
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
    hand.name = "Extra Hand";
    hand.kind = "CONSUMABLE";
    hand.cost = 4;
    hand.description = "+1 hand in every combat for the rest of the run.";
    all.pushBack(hand);
    CodexEntry discard;
    discard.id = EXTRA_DISCARD_ID;
    discard.name = "Extra Discard";
    discard.kind = "CONSUMABLE";
    discard.cost = 3;
    discard.description = "+1 discard in every combat for the rest of the run.";
    all.pushBack(discard);
    int order[12] = {7, 3, 1, 11, 0, 2, 10, 4, 5, 6, 8, 9};
    for (int i = 0; i < 12; i++) codexTree.insert(all[order[i]]);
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

void GameEngine::buildFloorMap() {
    const char* types[7] = {"START", "COMBAT", "SHOP", "ELITE", "COMBAT", "SHOP", "BOSS"};
    const char* labels[7] = {"Gate", "Rat Alley", "Night Market", "Iron Warden", "Ash Docks", "Curio Stall",
                             "The Stack Tyrant"};
    int layers[7] = {0, 1, 1, 2, 2, 2, 3};
    rooms.clear();
    for (int i = 0; i < 7; i++) {
        RoomNode room;
        room.id = floorMap.addNode(labels[i]);
        room.type = types[i];
        room.label = labels[i];
        room.layer = layers[i];
        rooms.pushBack(room);
    }
    int from[9] = {0, 0, 1, 1, 2, 2, 3, 4, 5};
    int to[9] = {1, 2, 3, 4, 4, 5, 6, 6, 6};
    mapEdges.clear();
    for (int i = 0; i < 9; i++) {
        floorMap.addEdge(from[i], to[i]);
        MapEdge edge;
        edge.from = from[i];
        edge.to = to[i];
        mapEdges.pushBack(edge);
    }
    bossNode = 6;
    bossReachable = floorMap.dfsReachable(0, bossNode);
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

void GameEngine::resetRun() {
    goldCount = START_GOLD;
    totalScore = 0;
    extraHands = 0;
    extraDiscards = 0;
    drawDeck.clear();
    handCards.clear();
    discardPile.clear();
    relics.clear();
    relics.insertTail(relicById(2));
    relics.insertTail(relicById(1));
    relics.insertTail(relicById(5));
    visited.clear();
    currentNode = 0;
    visited.pushBack(0);
    combatActive = false;
    combatNode = -1;
    targetScore = 0;
    roundScore = 0;
    handsLeft = 0;
    discardsLeft = 0;
    combatRound = 0;
    debuffWheel.clear();
    intents.clear();
    lowestIntentPriority = 0;
    shopStock = CircularQueue<ShopItem>(SHOP_SLOTS);
    shopCursor = 0;
    consumableToggle = 0;
    restockShop();
    bestHands = MaxHeap<PlayedHand>();
    worstHands = MinHeap<PlayedHand>();
    lastHandAvailable = false;
    lastPlayed = PlayedHand();
    expression = ExpressionReport();
    seedHandRules();
}

ActionResult GameEngine::newGame(const string& name, bool hasSeed, long long seed) {
    beginAction();
    if (name.empty() || (int)name.size() > NAME_MAX) {
        return fail("INVALID_NAME", "playerName must be 1 to " + to_string(NAME_MAX) + " characters.");
    }
    unsigned long long base = hasSeed ? (unsigned long long)seed : (unsigned long long)chrono::steady_clock::now().time_since_epoch().count();
    rngState = base ^ 0x9E3779B97F4A7C15ULL;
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

void GameEngine::buildDeck() {
    DynamicArray<Card> cards(52);
    for (int suit = 0; suit < 4; suit++) {
        for (int rank = 2; rank <= 14; rank++) {
            Card card;
            card.id = suit * 13 + (rank - 2);
            card.rank = rank;
            card.suit = suit;
            cards.pushBack(card);
        }
    }
    for (int i = cards.size() - 1; i > 0; i--) cards.swap(i, randomBelow(i + 1));
    drawDeck.clear();
    for (int i = 0; i < cards.size(); i++) drawDeck.insertTail(cards[i]);
}

void GameEngine::drawToLimit() {
    int drawn = 0;
    while (handCards.size() < HAND_LIMIT && !drawDeck.isEmpty()) {
        Card card = drawDeck.getAt(0);
        drawDeck.removeById(card.id);
        handCards.pushBack(card);
        drawn++;
    }
    if (drawn > 0) emit("DRAW", "NONE", -1, to_string(drawn) + " cards", 0, 0, 0, roundScore, 0.1);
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

void GameEngine::setupBoss() {
    const char* names[4] = {"Frozen Hearts", "Rusted Spades", "Faceless Court", "Dim Diamonds"};
    const char* texts[4] = {"Hearts score 0 Chips this hand.", "Spades score 0 Chips this hand.",
                            "J, Q and K score 0 Chips this hand.", "Diamonds score 0 Chips this hand."};
    int suits[4] = {1, 0, -1, 2};
    debuffWheel.clear();
    for (int i = 0; i < 4; i++) {
        Debuff debuff;
        debuff.id = i + 1;
        debuff.name = names[i];
        debuff.description = texts[i];
        debuff.suit = suits[i];
        debuff.faces = suits[i] == -1;
        debuffWheel.add(debuff);
    }
    const char* intentNames[4] = {"Fortify", "Drain", "Siphon", "Shatter"};
    const char* effects[4] = {"FORTIFY", "DRAIN", "SIPHON", "SHATTER"};
    const char* intentTexts[4] = {"Boss raises the target score by 150.", "Boss removes 1 discard.",
                                  "Boss steals 15% of your round score.", "Boss burns 1 random card from your hand."};
    int values[4] = {150, 1, 15, 1};
    intents.clear();
    for (int i = 0; i < 4; i++) {
        Intent intent;
        intent.id = i + 1;
        intent.name = intentNames[i];
        intent.effect = effects[i];
        intent.description = intentTexts[i];
        intent.value = values[i];
        intents.enqueue(intent, 4 - i);
    }
    lowestIntentPriority = 1;
}

void GameEngine::startCombat(const RoomNode& room) {
    combatActive = true;
    combatNode = room.id;
    combatRound = 1;
    roundScore = 0;
    handsLeft = BASE_HANDS + extraHands;
    discardsLeft = BASE_DISCARDS + extraDiscards;
    if (room.type == "BOSS") targetScore = 1000;
    else if (room.type == "ELITE") targetScore = 600;
    else targetScore = 300;
    phaseName = "COMBAT";
    double intensity = room.type == "BOSS" ? 0.7 : (room.type == "ELITE" ? 0.45 : 0.3);
    emit("ENTER_" + room.type, "NONE", room.id, room.label, 0, 0, 0, 0, intensity);
    debuffWheel.clear();
    intents.clear();
    if (room.type == "BOSS") setupBoss();
    discardPile.clear();
    handCards.clear();
    buildDeck();
    drawToLimit();
}

void GameEngine::endCombat() {
    combatActive = false;
    combatNode = -1;
    handsLeft = 0;
    discardsLeft = 0;
    handCards.clear();
    drawDeck.clear();
    debuffWheel.clear();
    intents.clear();
}

void GameEngine::applyIntent(const Intent& intent) {
    long long before = roundScore;
    if (intent.effect == "FORTIFY") {
        targetScore += intent.value;
    } else if (intent.effect == "DRAIN") {
        discardsLeft -= intent.value;
        if (discardsLeft < 0) discardsLeft = 0;
    } else if (intent.effect == "SIPHON") {
        roundScore -= roundScore * intent.value / 100;
    } else if (intent.effect == "SHATTER") {
        if (!handCards.isEmpty()) {
            int index = randomBelow(handCards.size());
            discardPile.push(handCards[index]);
            handCards.removeAt(index);
        }
    }
    emit("BOSS_INTENT", "NONE", intent.id, intent.name, 0, 0, roundScore - before, roundScore, 0.6);
    if (intent.effect == "SHATTER") drawToLimit();
}

void GameEngine::runBossTurn() {
    if (!intents.isEmpty()) {
        Intent intent = intents.dequeueHighest();
        applyIntent(intent);
        lowestIntentPriority--;
        intents.enqueue(intent, lowestIntentPriority);
    }
    if (!debuffWheel.isEmpty()) {
        debuffWheel.rotateNext();
        emit("DEBUFF_ROTATE", "NONE", debuffWheel.current().id, debuffWheel.current().name, 0, 0, 0, roundScore, 0.35);
    }
}

string GameEngine::detectHand(const DynamicArray<Card>& cards) const {
    int n = cards.size();
    int counts[15];
    for (int r = 0; r < 15; r++) counts[r] = 0;
    bool flush = n == 5;
    int low = 15;
    int high = 0;
    for (int i = 0; i < n; i++) {
        counts[cards[i].rank]++;
        if (cards[i].suit != cards[0].suit) flush = false;
        if (cards[i].rank < low) low = cards[i].rank;
        if (cards[i].rank > high) high = cards[i].rank;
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
    const Debuff& debuff = debuffWheel.current();
    if (debuff.faces) return isFaceCard(card);
    return card.suit == debuff.suit;
}

double GameEngine::comboIntensity(long long score) const {
    if (score > 300) {
        double extra = (double)(score - 300) / 2700.0;
        if (extra > 1.0) extra = 1.0;
        return 0.85 + 0.15 * extra;
    }
    if (score < 0) score = 0;
    return 0.15 + 0.35 * (double)score / 300.0;
}

ActionResult GameEngine::playHand(const DynamicArray<int>& indices) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Cannot play a hand during phase " + phaseName + ".");
    check = validateIndices(indices, 1, MAX_PLAY);
    if (!check.ok) return check;

    DynamicArray<Card> played;
    for (int i = 0; i < indices.size(); i++) played.pushBack(handCards[indices[i]]);
    string handName = detectHand(played);
    HandRule rule;
    handRules.get(handName, rule);
    rule.timesPlayed++;
    handRules.insert(handName, rule);

    const RoomNode room = rooms[combatNode];
    bool boss = room.type == "BOSS";
    long long mult = rule.mult;
    long long chips = rule.chips;
    long long running = chips * mult;
    string chipTerms = to_string(rule.chips);
    emit("HAND", "BASE", -1, handName, rule.chips, rule.mult, running, running, 0.25);

    for (int i = 0; i < played.size(); i++) {
        const Card& card = played[i];
        if (boss && isDebuffed(card)) {
            emit("CARD_DEBUFFED", "NONE", indices[i], cardLabel(card), 0, 0, 0, running, 0.05);
            continue;
        }
        int value = cardChips(card);
        chips += value;
        running = chips * mult;
        chipTerms += " + " + to_string(value);
        emit("CARD", "ADD_CHIPS", indices[i], cardLabel(card), value, 0, value * mult, running, 0.15);
    }

    string expr = "(" + chipTerms + ") * " + to_string(mult);
    int held = handCards.size() - played.size();
    int position = 0;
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
                    if (played[i].suit == relic.suit && !(boss && isDebuffed(played[i]))) matches++;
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
        } else if (relic.effect == "ADD_SCORE") {
            gained = relic.value;
            op = "ADD_SCORE";
            expr = "(" + expr + " + " + to_string(relic.value) + ")";
        } else if (relic.effect == "ADD_MULT") {
            gained = chips * relic.value;
            deltaMult = relic.value;
            op = "ADD_MULT";
            intensity = 0.5;
            expr = "(" + expr + " + " + to_string(chips) + " * " + to_string(relic.value) + ")";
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
        } else {
            fired = false;
        }
        if (fired) {
            running += gained;
            emit("RELIC", op, position, relic.name, deltaChips, deltaMult, gained, running, intensity);
        } else {
            emit("RELIC_IDLE", "NONE", position, relic.name, 0, 0, 0, running, 0.0);
        }
        position++;
        walk = walk->next;
    }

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
    report.incrementalScore = running;
    long long handScore = valid ? llround(report.result) : running;
    report.matchesIncremental = valid && handScore == running;
    expression = report;

    emit("SCORE", "NONE", -1, handName, chips, mult, handScore, handScore, comboIntensity(handScore));
    roundScore += handScore;

    PlayedHand record;
    record.id = nextPlayedId++;
    record.handName = handName;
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
    handsLeft--;
    combatRound++;

    if (roundScore >= targetScore) {
        int reward = (boss ? 25 : (room.type == "ELITE" ? 10 : 6)) + handsLeft;
        goldCount += reward;
        totalScore += roundScore;
        endCombat();
        if (boss) {
            phaseName = "VICTORY";
            emit("BOSS_DEFEATED", "NONE", room.id, room.label, 0, 0, roundScore, totalScore, 1.0);
        } else {
            phaseName = "MAP";
            emit("BLIND_CLEARED", "NONE", room.id, room.label, 0, 0, roundScore, totalScore, 0.7);
        }
        emit("REWARD", "NONE", room.id, "+" + to_string(reward) + " gold", 0, 0, 0, totalScore, 0.2);
        return ActionResult();
    }

    if (handsLeft > 0) {
        drawToLimit();
        if (boss) runBossTurn();
    }
    if (handsLeft <= 0 || handCards.isEmpty()) {
        totalScore += roundScore;
        endCombat();
        phaseName = "GAME_OVER";
        emit("GAME_OVER", "NONE", room.id, room.label, 0, 0, 0, totalScore, 0.9);
    }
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

ActionResult GameEngine::sortHand(const string& by, const string& algo) {
    beginAction();
    ActionResult check = requireRun();
    if (!check.ok) return check;
    if (phaseName != "COMBAT") return fail("INVALID_PHASE", "Cannot sort the hand during phase " + phaseName + ".");
    if (by != "rank" && by != "suit") return fail("INVALID_SORT_KEY", "by must be \"rank\" or \"suit\".");
    if (algo != "merge" && algo != "quick") return fail("INVALID_SORT_ALGO", "algo must be \"merge\" or \"quick\".");
    SortStats stats;
    if (by == "rank") {
        auto before = [](const Card& a, const Card& b) {
            if (a.rank != b.rank) return a.rank < b.rank;
            return a.suit < b.suit;
        };
        if (algo == "merge") stats = mergeSort(handCards, before);
        else stats = quickSort(handCards, before);
    } else {
        auto before = [](const Card& a, const Card& b) {
            if (a.suit != b.suit) return a.suit < b.suit;
            return a.rank < b.rank;
        };
        if (algo == "merge") stats = mergeSort(handCards, before);
        else stats = quickSort(handCards, before);
    }
    bool ordered = true;
    for (int i = 1; i < handCards.size(); i++) {
        const Card& a = handCards[i - 1];
        const Card& b = handCards[i];
        bool wrong = by == "rank" ? (b.rank < a.rank || (b.rank == a.rank && b.suit < a.suit))
                                  : (b.suit < a.suit || (b.suit == a.suit && b.rank < a.rank));
        if (wrong) ordered = false;
    }
    lastSort.algo = algo;
    lastSort.by = by;
    lastSort.size = handCards.size();
    lastSort.comparisons = stats.comparisons;
    lastSort.swaps = stats.swaps;
    lastSort.durationMs = stats.durationMs;
    lastSort.sorted = ordered;
    lastSort.midSplitCount = stats.midSplits.size();
    sortAvailable = true;
    emit("HAND_SORTED", "NONE", -1, algo + " by " + by, 0, 0, 0, roundScore, 0.1);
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
    int total = relicCatalog.size();
    for (int step = 0; step < total; step++) {
        int index = (shopCursor + step) % total;
        const Relic& relic = relicCatalog[index];
        if (!ownsRelic(relic.id) && !stockHasRelic(relic.id)) {
            shopCursor = (index + 1) % total;
            item.kind = "RELIC";
            item.name = relic.name;
            item.cost = relic.cost;
            item.relicId = relic.id;
            item.description = relic.description;
            return item;
        }
    }
    consumableToggle = 1 - consumableToggle;
    if (consumableToggle == 1) {
        item.kind = "EXTRA_HAND";
        item.name = "Extra Hand";
        item.cost = 4;
        item.description = "+1 hand in every combat for the rest of the run.";
    } else {
        item.kind = "EXTRA_DISCARD";
        item.name = "Extra Discard";
        item.cost = 3;
        item.description = "+1 discard in every combat for the rest of the run.";
    }
    return item;
}

void GameEngine::restockShop() {
    while (!shopStock.isFull()) shopStock.enqueue(makeShopItem());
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
    ShopItem bought;
    for (int i = 0; i < n; i++) {
        ShopItem item = shopStock.dequeue();
        if (i == slot) bought = item;
        else shopStock.enqueue(item);
    }
    goldCount -= bought.cost;
    if (bought.kind == "RELIC") relics.insertTail(relicById(bought.relicId));
    else if (bought.kind == "EXTRA_HAND") extraHands++;
    else if (bought.kind == "EXTRA_DISCARD") extraDiscards++;
    emit("PURCHASE", "NONE", slot, bought.name, 0, 0, -bought.cost, totalScore, 0.35);
    restockShop();
    DynamicArray<ShopItem> after = shopStock.dump();
    emit("RESTOCK", "NONE", after.size() - 1, after[after.size() - 1].name, 0, 0, 0, totalScore, 0.1);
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
        restockShop();
        emit("ENTER_SHOP", "NONE", nodeId, room.label, 0, 0, 0, totalScore, 0.25);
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
    view.targetScore = targetScore;
    view.roundScore = roundScore;
    view.handsLeft = handsLeft;
    view.discardsLeft = discardsLeft;
    view.round = combatRound;
    return view;
}

bool GameEngine::hasNextIntent() const { return combatActive && !intents.isEmpty(); }

Intent GameEngine::nextIntent() const { return intents.peek(); }

bool GameEngine::hasActiveDebuff() const {
    return combatActive && rooms[combatNode].type == "BOSS" && !debuffWheel.isEmpty();
}

Debuff GameEngine::activeDebuff() const { return debuffWheel.current(); }

DynamicArray<int> GameEngine::availableMoves() const {
    if (phaseName != "MAP" && phaseName != "SHOP") return DynamicArray<int>();
    return floorMap.neighbors(currentNode);
}

DynamicArray<PQEntry<Intent>> GameEngine::intentsHighestFirst() const { return intents.dump(); }

MapView GameEngine::mapView() const {
    MapView view;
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
    view.bfsShortestPath = floorMap.bfsShortestPath(origin, bossNode);
    view.bfsVisitOrder = trace.visitOrder;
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
