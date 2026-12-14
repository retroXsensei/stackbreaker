#ifndef STACKBREAKER_GAME_ENGINE_H
#define STACKBREAKER_GAME_ENGINE_H

#include <string>
#include "dsa/AVLTree.h"
#include "dsa/ArrayStack.h"
#include "dsa/BinarySearchTree.h"
#include "dsa/CircularLinkedList.h"
#include "dsa/CircularQueue.h"
#include "dsa/DoublyLinkedList.h"
#include "dsa/DynamicArray.h"
#include "dsa/Graph.h"
#include "dsa/HashTable.h"
#include "dsa/Heap.h"
#include "dsa/LinkedStack.h"
#include "dsa/PriorityQueue.h"
#include "dsa/SinglyLinkedList.h"
#include "dsa/Sorting.h"
#include "Models.h"

using namespace std;

struct ExpressionReport {
    bool available = false;
    string infix;
    string postfix;
    string prefix;
    bool valid = false;
    double result = 0.0;
    double prefixResult = 0.0;
    long long incrementalScore = 0;
    bool matchesIncremental = false;
    DynamicArray<TraceStep> postfixSteps;
    DynamicArray<TraceStep> prefixSteps;
    DynamicArray<TraceStep> evaluationSteps;
};

struct CombatView {
    bool active = false;
    int nodeId = -1;
    string nodeType;
    bool isBoss = false;
    bool isElite = false;
    Enemy enemy;
    long long targetScore = 0;
    long long roundScore = 0;
    int handsLeft = 0;
    int discardsLeft = 0;
    int round = 0;
    bool sortedThisTurn = false;
    int diamondGoldEarned = 0;
};

struct MapView {
    int act = 1;
    int maxActs = 3;
    DynamicArray<RoomNode> nodes;
    DynamicArray<MapEdge> edges;
    DynamicArray<bool> reachableToBoss;
    DynamicArray<int> visitedPath;
    int currentNodeId = -1;
    int bossNodeId = -1;
    bool dfsReachable = false;
    DynamicArray<int> dfsOrder;
    bool bfsFound = false;
    DynamicArray<int> bfsShortestPath;
    DynamicArray<int> bfsVisitOrder;
    int minFightsToBoss = 0;
};

struct AvlView {
    int size = 0;
    int height = 0;
    string lastRotation;
    int llCount = 0;
    int rrCount = 0;
    int lrCount = 0;
    int rlCount = 0;
    DynamicArray<AvlNodeInfo<LeaderEntry>> nodes;
    DynamicArray<LeaderEntry> ranking;
};

struct HashView {
    int bucketCount = 0;
    int size = 0;
    int collisionCount = 0;
    DynamicArray<HashSlot<HandRule>> slots;
};

struct HeapView {
    int size = 0;
    bool valid = true;
    bool hasRoot = false;
    PlayedHand root;
    DynamicArray<PlayedHand> items;
};

struct CodexView {
    bool available = false;
    string mode;
    int size = 0;
    DynamicArray<CodexEntry> entries;
    CodexEntry minCost;
    CodexEntry maxCost;
};

struct BenchmarkView {
    bool available = false;
    int size = 0;
    DynamicArray<SortReport> results;
};

class GameEngine {
public:
    GameEngine();
    GameEngine(const GameEngine& other) = delete;
    GameEngine& operator=(const GameEngine& other) = delete;
    ~GameEngine();

    ActionResult newGame(const string& name, bool hasSeed, long long seed);
    ActionResult refresh();
    ActionResult loadActMap(int actNum);
    ActionResult moveTo(int nodeId);
    ActionResult sortHand(const string& by, const string& algo);
    ActionResult playHand(const DynamicArray<int>& indices, const string& stance = "STRIKE");
    ActionResult previewHand(const DynamicArray<int>& indices, HandPreview& out) const;
    ActionResult discardCards(const DynamicArray<int>& indices);
    ActionResult holdPush(int index);
    ActionResult holdPop();
    ActionResult swapRelics(int indexA, int indexB);
    ActionResult buy(int slot);
    ActionResult shopPrune(int cardId);
    ActionResult claimReward(int choice, bool skip);
    ActionResult campfireAction(const string& action, int cardId);
    ActionResult chooseEvent(int choice);
    ActionResult leaveEvent();
    ActionResult saveScore(const string& name, long long score);
    ActionResult traverseCodex(const string& mode);
    ActionResult runSortBenchmark(int size);

    int runId() const { return currentRunId; }
    long long runSeed() const { return currentSeed; }
    const string& playerName() const { return player; }
    const string& phase() const { return phaseName; }
    int act() const { return currentAct; }
    int maxActs() const { return 3; }
    int playerHp() const { return hp; }
    int playerMaxHp() const { return maxHp; }
    int playerShield() const { return shield; }
    int gold() const { return goldCount; }
    long long runScore() const { return totalScore; }
    int currentNodeId() const { return currentNode; }
    int relicLimit() const;
    int handLimit() const;
    int maxHandLimit() const;
    int holdLimit() const;
    int shopPruneCost() const;
    int bonusHands() const { return extraHands; }
    int bonusDiscards() const { return extraDiscards; }
    int roomsCleared() const { return clearedCount; }
    CombatView combat() const;
    bool hasNextIntent() const;
    Intent nextIntent() const;
    bool hasActiveDebuff() const;
    Debuff activeDebuff() const;
    DynamicArray<int> availableMoves() const;
    const DynamicArray<Card>& hand() const { return handCards; }
    DynamicArray<Card> holdStackCards() const { return holdStack.dumpTopN(3); }
    DynamicArray<Card> masterDeckCards() const;
    int masterDeckCount() const { return masterDeck.size(); }
    int deckCount() const { return drawDeck.size(); }
    int discardCount() const { return discardPile.size(); }
    DynamicArray<Card> discardTop(int n) const { return discardPile.dumpTopN(n); }
    DynamicArray<DllLink<Relic>> relicLinks() const { return relics.linkDump(); }
    bool shopOpen() const { return phaseName == "SHOP"; }
    DynamicArray<ShopItem> shopItems() const { return shopStock.dump(); }
    const RewardOffer& rewardOffer() const { return reward; }
    const EventEncounter& eventEncounter() const { return currentEvent; }
    const CampfireState& campfireState() const { return campfire; }
    bool hasLastHand() const { return lastHandAvailable; }
    const PlayedHand& lastHand() const { return lastPlayed; }

    const DynamicArray<ScoreEvent>& events() const { return eventLog; }
    const ExpressionReport& expressionTrace() const { return expression; }
    DynamicArray<Debuff> bossWheel() const { return debuffWheel.dumpFromCurrent(); }
    DynamicArray<PQEntry<Intent>> intentsHighestFirst() const;
    MapView mapView() const;
    AvlView avlView() const;
    HashView hashView() const;
    HeapView maxHeapView() const;
    HeapView minHeapView() const;
    bool hasSortReport() const { return sortAvailable; }
    const SortReport& sortReport() const { return lastSort; }
    const CodexView& codexView() const { return codex; }
    const BenchmarkView& benchmarkView() const { return benchmark; }

private:
    HashTable<HandRule> handRules;
    DynamicArray<Relic> relicCatalog;
    BinarySearchTree<CodexEntry> codexTree;
    AVLTree<LeaderEntry> leaderboard;
    int nextLeaderId;

    int currentRunId;
    long long currentSeed;
    string player;
    string phaseName;
    int currentAct;
    int hp;
    int maxHp;
    int shield;
    int goldCount;
    long long totalScore;
    int extraHands;
    int extraDiscards;
    int clearedCount;
    int nextCardId;
    unsigned long long rngState;

    SinglyLinkedList<Card> masterDeck;
    SinglyLinkedList<Card> drawDeck;
    DynamicArray<Card> handCards;
    LinkedStack<Card> discardPile;
    LinkedStack<Card> holdStack;
    DoublyLinkedList<Relic> relics;

    Graph floorMap;
    DynamicArray<RoomNode> rooms;
    DynamicArray<MapEdge> mapEdges;
    DynamicArray<int> visited;
    int currentNode;
    int bossNode;
    bool bossReachable;

    bool combatActive;
    int combatNode;
    Enemy activeEnemy;
    long long targetScore;
    long long roundScore;
    int handsLeft;
    int discardsLeft;
    int combatRound;
    bool sortedThisTurn;

    CircularLinkedList<Debuff> debuffWheel;
    PriorityQueue<Intent> intents;
    int lowestIntentPriority;

    CircularQueue<ShopItem> shopStock;
    int nextShopItemId;
    bool shopPrunedHere;

    RewardOffer reward;
    EventEncounter currentEvent;
    CampfireState campfire;

    MaxHeap<PlayedHand> bestHands;
    MinHeap<PlayedHand> worstHands;
    int nextPlayedId;
    bool lastHandAvailable;
    PlayedHand lastPlayed;

    DynamicArray<ScoreEvent> eventLog;
    ExpressionReport expression;
    bool sortAvailable;
    SortReport lastSort;
    CodexView codex;
    BenchmarkView benchmark;

    void seedHandRules();
    void seedRelicCatalog();
    void seedCodex();
    void seedLeaderboard();
    void buildActMap(int actNum);
    void generateActLayout(int actNum);
    int minFightsToBoss(int from) const;
    bool layerRepeatsUniqueRoom(int layer) const;
    bool layoutIsValid() const;
    void resetRun();
    void beginAction();

    unsigned long long nextRandom();
    int randomBelow(int bound);

    ActionResult fail(const string& code, const string& message) const;
    ActionResult requireRun() const;
    ActionResult validateIndices(const DynamicArray<int>& indices, int minCount, int maxCount) const;

    void emit(const string& type, const string& op, int sourceIndex, const string& label, long long deltaChips,
              long long deltaMult, long long deltaScore, long long running, double intensity);

    void seedMasterDeck();
    void buildCombatDeck();
    void reshuffleDiscardIntoDeck();
    void drawCards(int count);
    void drawToLimit();
    DynamicArray<int> descendingIndices(const DynamicArray<int>& indices) const;
    void removeFromHand(const DynamicArray<int>& indices);
    Card makeEnhancedCard(const string& enhancement);
    Card makeGlitchCard();

    void startCombat(const RoomNode& room);
    void endCombat();
    void setupEnemyForRoom(const RoomNode& room);
    void setupDebuffWheel(int count);
    void setupEnemyIntents(const Enemy& enemy);
    string describeIntent(const Intent& intent) const;
    void escalateIntents();
    void runEnemyTurn();
    void applyIntent(const Intent& intent);
    void openRewardOffer(const string& sourceTitle, int goldEarned, bool isEliteOrBoss, bool actCleared,
                         bool allowMultipliers);
    void openCampfire();
    void openMysteryEvent();
    void beginTurnShield();

    string detectHand(const DynamicArray<Card>& cards) const;
    bool isDebuffed(const Card& card) const;
    bool ownsRelic(int relicId) const;
    int relicValueByEffect(const string& effect) const;
    bool stockHasRelic(int relicId) const;
    ShopItem makeShopItem();
    void restockShop();
    void refreshShopStock();

    Relic relicById(int relicId) const;
    double comboIntensity(long long score) const;
    void evaluateSelection(const DynamicArray<int>& indices, DynamicArray<ScoreEvent>* outEvents, HandPreview& out,
                           string& outInfix, long long& outFinalChips, long long& outFinalMult) const;
};

#endif
