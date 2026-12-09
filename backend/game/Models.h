#ifndef STACKBREAKER_MODELS_H
#define STACKBREAKER_MODELS_H

#include <string>

using namespace std;

struct Card {
    int id = -1;
    int rank = 0;
    int suit = 0;

    bool operator==(const Card& other) const { return id == other.id; }
    bool operator!=(const Card& other) const { return id != other.id; }
    bool operator<(const Card& other) const {
        if (rank != other.rank) return rank < other.rank;
        return suit < other.suit;
    }
};

struct Relic {
    int id = -1;
    string name;
    string effect;
    int value = 0;
    int suit = -1;
    int cost = 0;
    string description;

    bool operator==(const Relic& other) const { return id == other.id; }
};

struct RoomNode {
    int id = -1;
    string type;
    string label;
    int layer = 0;

    bool operator==(const RoomNode& other) const { return id == other.id; }
};

struct MapEdge {
    int from = -1;
    int to = -1;
};

struct HandRule {
    string name;
    int chips = 0;
    int mult = 0;
    int timesPlayed = 0;
};

struct Debuff {
    int id = -1;
    string name;
    string description;
    int suit = -1;
    bool faces = false;

    bool operator==(const Debuff& other) const { return id == other.id; }
};

struct Intent {
    int id = -1;
    string name;
    string effect;
    string description;
    int value = 0;

    bool operator==(const Intent& other) const { return id == other.id; }
};

struct ShopItem {
    int id = -1;
    string kind;
    string name;
    int cost = 0;
    int relicId = -1;
    string description;

    bool operator==(const ShopItem& other) const { return id == other.id; }
};

struct CodexEntry {
    int id = -1;
    string name;
    string kind;
    int cost = 0;
    string description;

    bool operator==(const CodexEntry& other) const { return id == other.id; }
    bool operator<(const CodexEntry& other) const {
        if (cost != other.cost) return cost < other.cost;
        return id < other.id;
    }
};

struct LeaderEntry {
    int id = -1;
    string name;
    long long score = 0;

    bool operator==(const LeaderEntry& other) const { return id == other.id; }
    bool operator<(const LeaderEntry& other) const {
        if (score != other.score) return score < other.score;
        return id < other.id;
    }
};

struct PlayedHand {
    int id = -1;
    string handName;
    long long score = 0;
    string cards;

    bool operator==(const PlayedHand& other) const { return id == other.id; }
    bool operator<(const PlayedHand& other) const {
        if (score != other.score) return score < other.score;
        return id < other.id;
    }
};

struct ScoreEvent {
    string type;
    string op = "NONE";
    int sourceIndex = -1;
    int targetIndex = -1;
    string label;
    long long deltaChips = 0;
    long long deltaMult = 0;
    long long deltaScore = 0;
    long long runningScore = 0;
    double shaderIntensity = 0.0;
};

struct ActionResult {
    bool ok = true;
    string code;
    string error;
};

struct SortReport {
    string algo;
    string by;
    int size = 0;
    long long comparisons = 0;
    long long swaps = 0;
    double durationMs = 0.0;
    bool sorted = false;
    int midSplitCount = 0;
};

inline string suitName(int suit) {
    if (suit == 0) return "SPADES";
    if (suit == 1) return "HEARTS";
    if (suit == 2) return "DIAMONDS";
    if (suit == 3) return "CLUBS";
    return "NONE";
}

inline string suitLetter(int suit) {
    if (suit == 0) return "S";
    if (suit == 1) return "H";
    if (suit == 2) return "D";
    if (suit == 3) return "C";
    return "?";
}

inline string rankLabel(int rank) {
    if (rank == 11) return "J";
    if (rank == 12) return "Q";
    if (rank == 13) return "K";
    if (rank == 14) return "A";
    return to_string(rank);
}

inline string cardLabel(const Card& card) { return rankLabel(card.rank) + suitLetter(card.suit); }

inline int cardChips(const Card& card) {
    if (card.rank == 14) return 11;
    if (card.rank >= 10) return 10;
    return card.rank;
}

inline bool isFaceCard(const Card& card) { return card.rank >= 11 && card.rank <= 13; }

#endif
