#define _WIN32_WINNT 0x0A00
#include "../third_party/httplib.h"
#include "../third_party/json.hpp"

#include <climits>
#include <iostream>
#include <mutex>
#include <string>

#include "../game/GameEngine.h"

using json = nlohmann::json;

static const char* HOST = "127.0.0.1";
static const int PORT = 8080;

static GameEngine engine;
static std::mutex engineLock;

static json cardJson(const Card& card) {
    return json{{"id", card.id},
                {"rank", card.rank},
                {"rankLabel", rankLabel(card.rank)},
                {"suit", suitName(card.suit)},
                {"label", cardLabel(card)},
                {"chips", cardChips(card)},
                {"enhancement", card.enhancement},
                {"isGlitch", isGlitchCard(card)}};
}

static json cardsJson(const DynamicArray<Card>& cards) {
    json out = json::array();
    for (int i = 0; i < cards.size(); i++) out.push_back(cardJson(cards[i]));
    return out;
}

static json relicJson(const Relic& relic) {
    return json{{"id", relic.id},
                {"name", relic.name},
                {"effect", relic.effect},
                {"value", relic.value},
                {"suit", relic.suit >= 0 ? json(suitName(relic.suit)) : json(nullptr)},
                {"cost", relic.cost},
                {"description", relic.description}};
}

static json intsJson(const DynamicArray<int>& values) {
    json out = json::array();
    for (int i = 0; i < values.size(); i++) out.push_back(values[i]);
    return out;
}

static json debuffJson(const Debuff& debuff) {
    return json{{"id", debuff.id},
                {"name", debuff.name},
                {"description", debuff.description},
                {"suit", debuff.suit >= 0 ? json(suitName(debuff.suit)) : json(nullptr)},
                {"faces", debuff.faces},
                {"oddRanks", debuff.oddRanks}};
}

static json intentJson(const Intent& intent) {
    return json{{"id", intent.id},
                {"name", intent.name},
                {"effect", intent.effect},
                {"description", intent.description},
                {"value", intent.value}};
}

static json enemyJson(const Enemy& enemy) {
    return json{{"name", enemy.name},
                {"archetype", enemy.archetype},
                {"subtitle", enemy.subtitle},
                {"hp", enemy.hp},
                {"maxHp", enemy.maxHp},
                {"armor", enemy.armor},
                {"enrage", enemy.enrage},
                {"act", enemy.act},
                {"tier", enemy.tier}};
}

static json previewJson(const HandPreview& p) {
    return json{{"valid", p.valid},
                {"handName", p.handName},
                {"basePower", p.basePower},
                {"strikeDamage", p.strikeDamage},
                {"guardShield", p.guardShield},
                {"guardCounter", p.guardCounter},
                {"bonusSpadeDmg", p.bonusSpadeDmg},
                {"bonusClubShield", p.bonusClubShield},
                {"bonusHeartHeal", p.bonusHeartHeal},
                {"bonusDiamondGold", p.bonusDiamondGold},
                {"glitchCount", p.glitchCount},
                {"sortedBonusActive", p.sortedBonusActive},
                {"infix", p.infix}};
}

static json shopItemJson(const ShopItem& item) {
    return json{{"id", item.id},
                {"kind", item.kind},
                {"name", item.name},
                {"cost", item.cost},
                {"relicId", item.relicId >= 0 ? json(item.relicId) : json(nullptr)},
                {"card", item.kind == "CARD" ? cardJson(item.card) : json(nullptr)},
                {"description", item.description}};
}

static json rewardOptionJson(const RewardOption& opt) {
    return json{{"id", opt.id},
                {"kind", opt.kind},
                {"name", opt.name},
                {"description", opt.description},
                {"card", opt.kind == "CARD" ? cardJson(opt.card) : json(nullptr)},
                {"relic", opt.kind == "RELIC" ? relicJson(opt.relic) : json(nullptr)},
                {"goldAmount", opt.goldAmount}};
}

static json rewardJson(const RewardOffer& r) {
    if (!r.active) return json(nullptr);
    json opts = json::array();
    for (int i = 0; i < r.options.size(); i++) opts.push_back(rewardOptionJson(r.options[i]));
    return json{{"active", r.active},
                {"sourceTitle", r.sourceTitle},
                {"goldEarned", r.goldEarned},
                {"actCleared", r.actCleared},
                {"nextAct", r.nextAct},
                {"skipBonusGold", r.skipBonusGold},
                {"skipBonusHp", r.skipBonusHp},
                {"options", opts}};
}

static json eventEncounterJson(const EventEncounter& ev) {
    if (!ev.active) return json(nullptr);
    json choices = json::array();
    for (int i = 0; i < ev.choices.size(); i++) {
        choices.push_back(json{{"id", ev.choices[i].id},
                               {"label", ev.choices[i].label},
                               {"description", ev.choices[i].description},
                               {"outcomeHint", ev.choices[i].outcomeHint}});
    }
    return json{{"active", ev.active},
                {"eventId", ev.eventId},
                {"title", ev.title},
                {"flavor", ev.flavor},
                {"choices", choices},
                {"resolved", ev.resolved},
                {"resolutionText", ev.resolutionText}};
}

static json campfireJson(const CampfireState& c) {
    if (!c.active) return json(nullptr);
    return json{{"active", c.active},
                {"healAmount", c.healAmount},
                {"used", c.used},
                {"resultText", c.resultText}};
}

static json playedHandJson(const PlayedHand& hand) {
    return json{{"id", hand.id}, {"handName", hand.handName}, {"score", hand.score}, {"cards", hand.cards}};
}

static json traceJson(const DynamicArray<TraceStep>& steps) {
    json out = json::array();
    for (int i = 0; i < steps.size(); i++) {
        out.push_back(json{{"step", i}, {"token", steps[i].token}, {"action", steps[i].action}, {"stack", steps[i].stackSnapshot}});
    }
    return out;
}

static json sortReportJson(const SortReport& report) {
    return json{{"algo", report.algo},
                {"by", report.by},
                {"size", report.size},
                {"comparisons", report.comparisons},
                {"swaps", report.swaps},
                {"durationMs", report.durationMs},
                {"sorted", report.sorted},
                {"midSplitCount", report.midSplitCount}};
}

static json codexEntryJson(const CodexEntry& entry) {
    return json{{"id", entry.id}, {"name", entry.name}, {"kind", entry.kind}, {"cost", entry.cost}, {"description", entry.description}};
}

static json heapJson(const HeapView& view, const char* order) {
    json items = json::array();
    for (int i = 0; i < view.items.size(); i++) items.push_back(playedHandJson(view.items[i]));
    return json{{"order", order},
                {"size", view.size},
                {"isValid", view.valid},
                {"root", view.hasRoot ? playedHandJson(view.root) : json(nullptr)},
                {"items", items}};
}

static json stateJson() {
    CombatView combat = engine.combat();
    json combatJson = nullptr;
    if (combat.active) {
        combatJson = json{{"nodeId", combat.nodeId},
                          {"nodeType", combat.nodeType},
                          {"isBoss", combat.isBoss},
                          {"isElite", combat.isElite},
                          {"enemy", enemyJson(combat.enemy)},
                          {"targetScore", combat.targetScore},
                          {"roundScore", combat.roundScore},
                          {"handsLeft", combat.handsLeft},
                          {"discardsLeft", combat.discardsLeft},
                          {"round", combat.round},
                          {"sortedThisTurn", combat.sortedThisTurn},
                          {"diamondGoldEarned", combat.diamondGoldEarned},
                          {"activeDebuff", engine.hasActiveDebuff() ? debuffJson(engine.activeDebuff()) : json(nullptr)},
                          {"nextIntent", engine.hasNextIntent() ? intentJson(engine.nextIntent()) : json(nullptr)}};
    }
    DynamicArray<DllLink<Relic>> links = engine.relicLinks();
    json relics = json::array();
    for (int i = 0; i < links.size(); i++) relics.push_back(relicJson(links[i].value));
    DynamicArray<ShopItem> stock = engine.shopItems();
    json shopItems = json::array();
    for (int i = 0; i < stock.size(); i++) shopItems.push_back(shopItemJson(stock[i]));
    return json{{"runId", engine.runId()},
                {"seed", engine.runSeed()},
                {"playerName", engine.playerName()},
                {"phase", engine.phase()},
                {"act", engine.act()},
                {"maxActs", engine.maxActs()},
                {"playerHp", engine.playerHp()},
                {"playerMaxHp", engine.playerMaxHp()},
                {"playerShield", engine.playerShield()},
                {"gold", engine.gold()},
                {"runScore", engine.runScore()},
                {"roomsCleared", engine.roomsCleared()},
                {"currentNodeId", engine.currentNodeId()},
                {"availableMoves", intsJson(engine.availableMoves())},
                {"combat", combatJson},
                {"hand", cardsJson(engine.hand())},
                {"handLimit", engine.handLimit()},
                {"maxHandLimit", engine.maxHandLimit()},
                {"holdStack", cardsJson(engine.holdStackCards())},
                {"holdLimit", engine.holdLimit()},
                {"masterDeck", cardsJson(engine.masterDeckCards())},
                {"masterDeckCount", engine.masterDeckCount()},
                {"deckCount", engine.deckCount()},
                {"discardCount", engine.discardCount()},
                {"discardTop", cardsJson(engine.discardTop(5))},
                {"relics", relics},
                {"relicLimit", engine.relicLimit()},
                {"bonusHands", engine.bonusHands()},
                {"bonusDiscards", engine.bonusDiscards()},
                {"shop", json{{"isOpen", engine.shopOpen()}, {"pruneCost", engine.shopPruneCost()}, {"items", shopItems}}},
                {"reward", rewardJson(engine.rewardOffer())},
                {"event", eventEncounterJson(engine.eventEncounter())},
                {"campfire", campfireJson(engine.campfireState())},
                {"lastHand", engine.hasLastHand() ? playedHandJson(engine.lastHand()) : json(nullptr)}};
}

static json eventsJson() {
    const DynamicArray<ScoreEvent>& events = engine.events();
    json out = json::array();
    for (int i = 0; i < events.size(); i++) {
        const ScoreEvent& e = events[i];
        out.push_back(json{{"seq", i},
                           {"type", e.type},
                           {"op", e.op},
                           {"sourceIndex", e.sourceIndex},
                           {"targetIndex", e.targetIndex},
                           {"label", e.label},
                           {"deltaChips", e.deltaChips},
                           {"deltaMult", e.deltaMult},
                           {"deltaScore", e.deltaScore},
                           {"runningScore", e.runningScore},
                           {"shaderIntensity", e.shaderIntensity}});
    }
    return out;
}

static json telemetryJson() {
    const ExpressionReport& expr = engine.expressionTrace();
    json expressionTrace = json{{"available", expr.available},
                                {"infix", expr.infix},
                                {"postfix", expr.postfix},
                                {"prefix", expr.prefix},
                                {"valid", expr.valid},
                                {"result", expr.result},
                                {"prefixResult", expr.prefixResult},
                                {"incrementalScore", expr.incrementalScore},
                                {"matchesIncremental", expr.matchesIncremental},
                                {"postfixSteps", traceJson(expr.postfixSteps)},
                                {"prefixSteps", traceJson(expr.prefixSteps)},
                                {"evaluationSteps", traceJson(expr.evaluationSteps)}};

    DynamicArray<DllLink<Relic>> links = engine.relicLinks();
    json linkArray = json::array();
    for (int i = 0; i < links.size(); i++) {
        linkArray.push_back(json{{"index", links[i].index},
                                 {"prevIndex", links[i].prevIndex},
                                 {"nextIndex", links[i].nextIndex},
                                 {"relic", relicJson(links[i].value)}});
    }
    json relicList = json{{"size", links.size()},
                          {"headIndex", links.size() > 0 ? 0 : -1},
                          {"tailIndex", links.size() - 1},
                          {"links", linkArray}};

    DynamicArray<Debuff> wheel = engine.bossWheel();
    json wheelArray = json::array();
    for (int i = 0; i < wheel.size(); i++) wheelArray.push_back(debuffJson(wheel[i]));
    json bossWheel = json{{"active", wheel.size() > 0}, {"current", wheel.size() > 0 ? debuffJson(wheel[0]) : json(nullptr)}, {"wheel", wheelArray}};

    DynamicArray<PQEntry<Intent>> queued = engine.intentsHighestFirst();
    json intents = json::array();
    for (int i = 0; i < queued.size(); i++) {
        intents.push_back(json{{"priority", queued[i].priority}, {"intent", intentJson(queued[i].value)}});
    }

    MapView map = engine.mapView();
    json nodes = json::array();
    for (int i = 0; i < map.nodes.size(); i++) {
        nodes.push_back(json{{"id", map.nodes[i].id},
                             {"type", map.nodes[i].type},
                             {"label", map.nodes[i].label},
                             {"layer", map.nodes[i].layer},
                             {"riskTier", map.nodes[i].riskTier},
                             {"reachableToBoss", map.reachableToBoss[i]}});
    }
    json edges = json::array();
    for (int i = 0; i < map.edges.size(); i++) {
        edges.push_back(json{{"from", map.edges[i].from}, {"to", map.edges[i].to}, {"isShortcut", map.edges[i].isShortcut}});
    }
    json mapGraph = json{{"act", map.act},
                         {"maxActs", map.maxActs},
                         {"nodes", nodes},
                         {"edges", edges},
                         {"currentNodeId", map.currentNodeId},
                         {"bossNodeId", map.bossNodeId},
                         {"visitedPath", intsJson(map.visitedPath)},
                         {"dfsReachable", map.dfsReachable},
                         {"dfsOrder", intsJson(map.dfsOrder)},
                         {"bfsFound", map.bfsFound},
                         {"bfsShortestPath", intsJson(map.bfsShortestPath)},
                         {"bfsVisitOrder", intsJson(map.bfsVisitOrder)},
                         {"minFightsToBoss", map.minFightsToBoss}};

    AvlView avl = engine.avlView();
    json avlNodes = json::array();
    for (int i = 0; i < avl.nodes.size(); i++) {
        const AvlNodeInfo<LeaderEntry>& n = avl.nodes[i];
        avlNodes.push_back(json{{"index", i},
                                {"id", n.value.id},
                                {"name", n.value.name},
                                {"score", n.value.score},
                                {"height", n.height},
                                {"balanceFactor", n.balanceFactor},
                                {"depth", n.depth},
                                {"leftIndex", n.leftIndex},
                                {"rightIndex", n.rightIndex}});
    }
    json ranking = json::array();
    for (int i = 0; i < avl.ranking.size(); i++) {
        ranking.push_back(json{{"rank", i + 1}, {"id", avl.ranking[i].id}, {"name", avl.ranking[i].name}, {"score", avl.ranking[i].score}});
    }
    json avlTree = json{{"size", avl.size},
                        {"height", avl.height},
                        {"lastRotation", avl.lastRotation},
                        {"rotationCounts", json{{"LL", avl.llCount}, {"RR", avl.rrCount}, {"LR", avl.lrCount}, {"RL", avl.rlCount}}},
                        {"rootIndex", avl.nodes.size() > 0 ? 0 : -1},
                        {"nodes", avlNodes},
                        {"ranking", ranking}};

    HashView hash = engine.hashView();
    json buckets = json::array();
    for (int b = 0; b < hash.bucketCount; b++) {
        json chain = json::array();
        for (int i = 0; i < hash.slots.size(); i++) {
            if (hash.slots[i].bucket != b) continue;
            const HandRule& rule = hash.slots[i].value;
            chain.push_back(json{{"key", hash.slots[i].key},
                                 {"chainPosition", hash.slots[i].chainPosition},
                                 {"chips", rule.chips},
                                 {"mult", rule.mult},
                                 {"timesPlayed", rule.timesPlayed}});
        }
        buckets.push_back(json{{"bucket", b}, {"chainLength", chain.size()}, {"entries", chain}});
    }
    json hashTable = json{{"bucketCount", hash.bucketCount}, {"size", hash.size}, {"collisionCount", hash.collisionCount}, {"buckets", buckets}};

    json sort = nullptr;
    if (engine.hasSortReport()) sort = sortReportJson(engine.sortReport());

    const CodexView& codexView = engine.codexView();
    json codex = nullptr;
    if (codexView.available) {
        json entries = json::array();
        for (int i = 0; i < codexView.entries.size(); i++) entries.push_back(codexEntryJson(codexView.entries[i]));
        codex = json{{"mode", codexView.mode},
                     {"size", codexView.size},
                     {"entries", entries},
                     {"minCost", codexEntryJson(codexView.minCost)},
                     {"maxCost", codexEntryJson(codexView.maxCost)}};
    }

    const BenchmarkView& benchView = engine.benchmarkView();
    json benchmark = nullptr;
    if (benchView.available) {
        json results = json::array();
        for (int i = 0; i < benchView.results.size(); i++) results.push_back(sortReportJson(benchView.results[i]));
        benchmark = json{{"size", benchView.size}, {"results", results}};
    }

    return json{{"expressionTrace", expressionTrace},
                {"relicList", relicList},
                {"bossWheel", bossWheel},
                {"priorityIntents", intents},
                {"mapGraph", mapGraph},
                {"avlTree", avlTree},
                {"hashTable", hashTable},
                {"maxHeap", heapJson(engine.maxHeapView(), "max")},
                {"minHeap", heapJson(engine.minHeapView(), "min")},
                {"sort", sort},
                {"codex", codex},
                {"benchmark", benchmark}};
}

static void sendJson(httplib::Response& res, int status, const json& body) {
    res.status = status;
    res.set_content(body.dump(), "application/json");
}

static void sendError(httplib::Response& res, int status, const std::string& code, const std::string& message) {
    sendJson(res, status, json{{"ok", false}, {"code", code}, {"error", message}});
}

static void sendResult(httplib::Response& res, const ActionResult& result) {
    if (!result.ok) {
        sendError(res, 400, result.code, result.error);
        return;
    }
    sendJson(res, 200, json{{"ok", true}, {"state", stateJson()}, {"events", eventsJson()}, {"telemetry", telemetryJson()}});
}

static bool parseBody(const httplib::Request& req, httplib::Response& res, json& body) {
    body = json::parse(req.body, nullptr, false);
    if (body.is_discarded() || !body.is_object()) {
        sendError(res, 400, "INVALID_JSON", "Request body must be a JSON object.");
        return false;
    }
    return true;
}

static bool toLongLong(const json& value, long long& out) {
    if (value.is_number_unsigned() && value.get<unsigned long long>() > (unsigned long long)LLONG_MAX) return false;
    out = value.get<long long>();
    return true;
}

static bool toInt(const json& value, int& out) {
    long long wide = 0;
    if (!toLongLong(value, wide) || wide < INT_MIN || wide > INT_MAX) return false;
    out = (int)wide;
    return true;
}

static bool readInt(const json& body, const char* key, httplib::Response& res, int& out) {
    if (!body.contains(key) || !body[key].is_number_integer()) {
        sendError(res, 400, "INVALID_FIELD", std::string(key) + " must be an integer.");
        return false;
    }
    if (!toInt(body[key], out)) {
        sendError(res, 400, "INVALID_FIELD", std::string(key) + " is out of range.");
        return false;
    }
    return true;
}

static bool readString(const json& body, const char* key, httplib::Response& res, std::string& out) {
    if (!body.contains(key) || !body[key].is_string()) {
        sendError(res, 400, "INVALID_FIELD", std::string(key) + " must be a string.");
        return false;
    }
    out = body[key].get<std::string>();
    return true;
}

static bool readIndices(const json& body, httplib::Response& res, DynamicArray<int>& out) {
    if (!body.contains("indices") || !body["indices"].is_array()) {
        sendError(res, 400, "INVALID_FIELD", "indices must be an array of integers.");
        return false;
    }
    const json& list = body["indices"];
    if (list.size() > 52) {
        sendError(res, 400, "INVALID_INDICES", "indices has too many entries.");
        return false;
    }
    for (const json& item : list) {
        if (!item.is_number_integer()) {
            sendError(res, 400, "INVALID_FIELD", "indices must be an array of integers.");
            return false;
        }
        int value = 0;
        if (!toInt(item, value)) {
            sendError(res, 400, "INVALID_INDEX", "Index is out of range.");
            return false;
        }
        out.pushBack(value);
    }
    return true;
}

template <typename Handler>
static httplib::Server::Handler guarded(Handler handler) {
    return [handler](const httplib::Request& req, httplib::Response& res) {
        try {
            std::lock_guard<std::mutex> hold(engineLock);
            handler(req, res);
        } catch (const std::exception& ex) {
            sendError(res, 500, "INTERNAL_ERROR", "Unexpected server error.");
            std::cerr << "handler error: " << ex.what() << std::endl;
        } catch (...) {
            sendError(res, 500, "INTERNAL_ERROR", "Unexpected server error.");
        }
    };
}

int main() {
    httplib::Server server;

    server.set_default_headers({{"Access-Control-Allow-Origin", "*"},
                                {"Access-Control-Allow-Methods", "GET, POST, OPTIONS"},
                                {"Access-Control-Allow-Headers", "Content-Type"},
                                {"Access-Control-Max-Age", "600"}});

    server.Options(R"(.*)", [](const httplib::Request&, httplib::Response& res) { res.status = 204; });

    server.Get("/api/health", guarded([](const httplib::Request&, httplib::Response& res) {
        sendJson(res, 200, json{{"ok", true}, {"service", "stackbreaker"}, {"port", PORT}});
    }));

    server.Post("/api/game/new", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        std::string name;
        if (!parseBody(req, res, body) || !readString(body, "playerName", res, name)) return;
        bool hasSeed = false;
        long long seed = 0;
        if (body.contains("seed") && !body["seed"].is_null()) {
            if (!body["seed"].is_number_integer()) {
                sendError(res, 400, "INVALID_FIELD", "seed must be an integer.");
                return;
            }
            if (!toLongLong(body["seed"], seed)) {
                sendError(res, 400, "INVALID_FIELD", "seed is out of range.");
                return;
            }
            hasSeed = true;
        }
        sendResult(res, engine.newGame(name, hasSeed, seed));
    }));

    server.Get("/api/game/state", guarded([](const httplib::Request&, httplib::Response& res) {
        sendResult(res, engine.refresh());
    }));

    server.Post("/api/map/move", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int nodeId = 0;
        if (!parseBody(req, res, body) || !readInt(body, "nodeId", res, nodeId)) return;
        sendResult(res, engine.moveTo(nodeId));
    }));

    server.Post("/api/hand/sort", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        std::string by;
        std::string algo;
        if (!parseBody(req, res, body) || !readString(body, "by", res, by) || !readString(body, "algo", res, algo)) return;
        sendResult(res, engine.sortHand(by, algo));
    }));

    server.Post("/api/hand/preview", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        DynamicArray<int> indices;
        if (!parseBody(req, res, body) || !readIndices(body, res, indices)) return;
        HandPreview preview;
        ActionResult result = engine.previewHand(indices, preview);
        if (!result.ok) {
            sendError(res, 400, result.code, result.error);
            return;
        }
        sendJson(res, 200, json{{"ok", true}, {"preview", previewJson(preview)}});
    }));

    server.Post("/api/hand/play", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        DynamicArray<int> indices;
        if (!parseBody(req, res, body) || !readIndices(body, res, indices)) return;
        std::string stance = "STRIKE";
        if (body.contains("stance") && !body["stance"].is_null()) {
            if (!body["stance"].is_string()) {
                sendError(res, 400, "INVALID_FIELD", "stance must be a string.");
                return;
            }
            stance = body["stance"].get<std::string>();
        }
        sendResult(res, engine.playHand(indices, stance));
    }));

    server.Post("/api/hand/discard", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        DynamicArray<int> indices;
        if (!parseBody(req, res, body) || !readIndices(body, res, indices)) return;
        sendResult(res, engine.discardCards(indices));
    }));

    server.Post("/api/hand/hold/push", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int index = 0;
        if (!parseBody(req, res, body) || !readInt(body, "index", res, index)) return;
        sendResult(res, engine.holdPush(index));
    }));

    server.Post("/api/hand/hold/pop", guarded([](const httplib::Request&, httplib::Response& res) {
        sendResult(res, engine.holdPop());
    }));

    server.Post("/api/relic/swap", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int indexA = 0;
        int indexB = 0;
        if (!parseBody(req, res, body) || !readInt(body, "indexA", res, indexA) || !readInt(body, "indexB", res, indexB)) return;
        sendResult(res, engine.swapRelics(indexA, indexB));
    }));

    server.Post("/api/shop/buy", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int slot = 0;
        if (!parseBody(req, res, body) || !readInt(body, "slot", res, slot)) return;
        sendResult(res, engine.buy(slot));
    }));

    server.Post("/api/shop/prune", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int cardId = 0;
        if (!parseBody(req, res, body) || !readInt(body, "cardId", res, cardId)) return;
        sendResult(res, engine.shopPrune(cardId));
    }));

    server.Post("/api/reward/claim", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseBody(req, res, body)) return;
        if (body.contains("skip") && !body["skip"].is_null() && !body["skip"].is_boolean()) {
            sendError(res, 400, "INVALID_FIELD", "skip must be a boolean.");
            return;
        }
        bool skip = body.contains("skip") && body["skip"].is_boolean() && body["skip"].get<bool>();
        int choice = -1;
        if (!skip) {
            if (!readInt(body, "choice", res, choice)) return;
        }
        sendResult(res, engine.claimReward(choice, skip));
    }));

    server.Post("/api/campfire/action", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        std::string action;
        if (!parseBody(req, res, body) || !readString(body, "action", res, action)) return;
        int cardId = -1;
        if (action == "PRUNE") {
            if (!readInt(body, "cardId", res, cardId)) return;
        }
        sendResult(res, engine.campfireAction(action, cardId));
    }));

    server.Post("/api/event/choose", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int choice = 0;
        if (!parseBody(req, res, body) || !readInt(body, "choice", res, choice)) return;
        sendResult(res, engine.chooseEvent(choice));
    }));

    server.Post("/api/event/leave", guarded([](const httplib::Request&, httplib::Response& res) {
        sendResult(res, engine.leaveEvent());
    }));

    server.Post("/api/leaderboard/save", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        std::string name;
        if (!parseBody(req, res, body) || !readString(body, "playerName", res, name)) return;
        if (!body.contains("score") || !body["score"].is_number_integer()) {
            sendError(res, 400, "INVALID_FIELD", "score must be an integer.");
            return;
        }
        long long score = 0;
        if (!toLongLong(body["score"], score)) {
            sendError(res, 400, "INVALID_SCORE", "score must be in [0, 1000000000].");
            return;
        }
        sendResult(res, engine.saveScore(name, score));
    }));

    server.Get("/api/codex/traverse", guarded([](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("mode")) {
            sendError(res, 400, "INVALID_FIELD", "Query parameter mode is required.");
            return;
        }
        sendResult(res, engine.traverseCodex(req.get_param_value("mode")));
    }));

    server.Post("/api/xray/benchmark", guarded([](const httplib::Request& req, httplib::Response& res) {
        json body;
        int size = 0;
        if (!parseBody(req, res, body) || !readInt(body, "size", res, size)) return;
        sendResult(res, engine.runSortBenchmark(size));
    }));

    std::cout << "STACKBREAKER server listening on http://" << HOST << ":" << PORT << std::endl;
    if (!server.listen(HOST, PORT)) {
        std::cerr << "Failed to bind " << HOST << ":" << PORT << std::endl;
        return 1;
    }
    return 0;
}
