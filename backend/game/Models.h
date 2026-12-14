#ifndef STACKBREAKER_MODELS_H
#define STACKBREAKER_MODELS_H

#include <string>
#include "dsa/DynamicArray.h"

using namespace std;

struct Card {
    int id = -1;
    int rank = 0;
    int suit = 0;
    string enhancement = "NONE";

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
    int riskTier = 0;

    bool operator==(const RoomNode& other) const { return id == other.id; }
};

struct MapEdge {
    int from = -1;
    int to = -1;
    bool isShortcut = false;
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
    bool oddRanks = false;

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

struct Enemy {
    string name;
    string archetype;
    string subtitle;
    int hp = 0;
    int maxHp = 0;
    int armor = 0;
    int enrage = 0;
    int act = 1;
    string tier;
};

struct HandPreview {
    bool valid = false;
    string handName;
    long long basePower = 0;
    long long strikeDamage = 0;
    long long guardShield = 0;
    long long guardCounter = 0;
    int bonusSpadeDmg = 0;
    int bonusClubShield = 0;
    int bonusHeartHeal = 0;
    int bonusDiamondGold = 0;
    int glitchCount = 0;
    bool sortedBonusActive = false;
    string infix;
};

struct ShopItem {
    int id = -1;
    string kind;
    string name;
    int cost = 0;
    int relicId = -1;
    Card card;
    string description;

    bool operator==(const ShopItem& other) const { return id == other.id; }
};

struct RewardOption {
    int id = -1;
    string kind;
    string name;
    string description;
    Card card;
    Relic relic;
    int goldAmount = 0;
};

struct RewardOffer {
    bool active = false;
    string sourceTitle;
    int goldEarned = 0;
    bool actCleared = false;
    int nextAct = 1;
    int skipBonusGold = 0;
    int skipBonusHp = 0;
    DynamicArray<RewardOption> options;
};

struct EventChoice {
    int id = 0;
    string label;
    string description;
    string outcomeHint;
};

struct EventEncounter {
    bool active = false;
    int eventId = -1;
    string title;
    string flavor;
    DynamicArray<EventChoice> choices;
    bool resolved = false;
    string resolutionText;
};

struct CampfireState {
    bool active = false;
    int healAmount = 0;
    bool used = false;
    string resultText;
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
    if (suit == 4) return "CURSE";
    return "NONE";
}

inline string suitLetter(int suit) {
    if (suit == 0) return "S";
    if (suit == 1) return "H";
    if (suit == 2) return "D";
    if (suit == 3) return "C";
    if (suit == 4) return "X";
    return "?";
}

inline string rankLabel(int rank) {
    if (rank == 0) return "ERR";
    if (rank == 11) return "J";
    if (rank == 12) return "Q";
    if (rank == 13) return "K";
    if (rank == 14) return "A";
    return to_string(rank);
}

inline string cardLabel(const Card& card) {
    if (card.enhancement == "GLITCH" || card.suit == 4) return "GLITCH";
    return rankLabel(card.rank) + suitLetter(card.suit);
}

inline int cardChips(const Card& card) {
    if (card.enhancement == "GLITCH" || card.suit == 4) return 0;
    int base = card.rank;
    if (card.rank == 14) base = 11;
    else if (card.rank >= 10) base = 10;
    if (card.enhancement == "REINFORCED") base += 8;
    else if (card.enhancement == "FOIL") base += 12;
    else if (card.enhancement == "VAMPIRIC") base += 4;
    return base;
}

inline bool isFaceCard(const Card& card) { return card.rank >= 11 && card.rank <= 13; }

inline bool isGlitchCard(const Card& card) { return card.enhancement == "GLITCH" || card.suit == 4; }

#endif
