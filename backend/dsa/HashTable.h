#ifndef STACKBREAKER_HASH_TABLE_H
#define STACKBREAKER_HASH_TABLE_H

#include <string>
#include "DynamicArray.h"

using namespace std;

template <typename V>
struct HashSlot {
    int bucket;
    int chainPosition;
    string key;
    V value;
};

template <typename V>
class HashTable {
private:
    struct EntryNode {
        string key;
        V value;
        EntryNode* next;
        EntryNode(const string& k, const V& v, EntryNode* n) : key(k), value(v), next(n) {}
    };

    EntryNode** buckets;
    int bucketTotal;
    int count;

    void destroyAll() {
        for (int b = 0; b < bucketTotal; b++) {
            EntryNode* walk = buckets[b];
            while (walk) {
                EntryNode* next = walk->next;
                delete walk;
                walk = next;
            }
        }
        delete[] buckets;
    }

    static EntryNode** cloneBuckets(const HashTable& other) {
        EntryNode** fresh = new EntryNode*[other.bucketTotal];
        for (int b = 0; b < other.bucketTotal; b++) fresh[b] = nullptr;
        for (int b = 0; b < other.bucketTotal; b++) {
            EntryNode* tailOfCopy = nullptr;
            EntryNode* walk = other.buckets[b];
            while (walk) {
                EntryNode* node = new EntryNode(walk->key, walk->value, nullptr);
                if (tailOfCopy) tailOfCopy->next = node;
                else fresh[b] = node;
                tailOfCopy = node;
                walk = walk->next;
            }
        }
        return fresh;
    }

    EntryNode* find(const string& key) const {
        EntryNode* walk = buckets[bucketIndex(key)];
        while (walk) {
            if (walk->key == key) return walk;
            walk = walk->next;
        }
        return nullptr;
    }

public:
    explicit HashTable(int bucketCount = 31) {
        bucketTotal = bucketCount > 0 ? bucketCount : 1;
        count = 0;
        buckets = new EntryNode*[bucketTotal];
        for (int b = 0; b < bucketTotal; b++) buckets[b] = nullptr;
    }

    HashTable(const HashTable& other) {
        buckets = cloneBuckets(other);
        bucketTotal = other.bucketTotal;
        count = other.count;
    }

    HashTable& operator=(const HashTable& other) {
        if (this == &other) return *this;
        EntryNode** fresh = cloneBuckets(other);
        destroyAll();
        buckets = fresh;
        bucketTotal = other.bucketTotal;
        count = other.count;
        return *this;
    }

    ~HashTable() {
        destroyAll();
    }

    int bucketIndex(const string& key) const {
        unsigned long long h = 0;
        for (int i = 0; i < (int)key.size(); i++) h = h * 31 + (unsigned char)key[i];
        return (int)(h % (unsigned long long)bucketTotal);
    }

    bool insert(const string& key, const V& value) {
        EntryNode* existing = find(key);
        if (existing) {
            existing->value = value;
            return false;
        }
        int b = bucketIndex(key);
        EntryNode* node = new EntryNode(key, value, nullptr);
        if (!buckets[b]) {
            buckets[b] = node;
        } else {
            EntryNode* walk = buckets[b];
            while (walk->next) walk = walk->next;
            walk->next = node;
        }
        count++;
        return true;
    }

    bool get(const string& key, V& out) const {
        EntryNode* node = find(key);
        if (!node) return false;
        out = node->value;
        return true;
    }

    bool contains(const string& key) const {
        return find(key) != nullptr;
    }

    bool remove(const string& key) {
        int b = bucketIndex(key);
        EntryNode* prev = nullptr;
        EntryNode* walk = buckets[b];
        while (walk) {
            if (walk->key == key) {
                if (prev) prev->next = walk->next;
                else buckets[b] = walk->next;
                delete walk;
                count--;
                return true;
            }
            prev = walk;
            walk = walk->next;
        }
        return false;
    }

    int chainLength(int bucket) const {
        if (bucket < 0 || bucket >= bucketTotal) return 0;
        int length = 0;
        EntryNode* walk = buckets[bucket];
        while (walk) {
            length++;
            walk = walk->next;
        }
        return length;
    }

    int totalCollisionCount() const {
        int collisions = 0;
        for (int b = 0; b < bucketTotal; b++) {
            int length = chainLength(b);
            if (length > 1) collisions += length - 1;
        }
        return collisions;
    }

    int size() const { return count; }
    int bucketCount() const { return bucketTotal; }

    DynamicArray<HashSlot<V>> bucketDump() const {
        DynamicArray<HashSlot<V>> out;
        for (int b = 0; b < bucketTotal; b++) {
            EntryNode* walk = buckets[b];
            int position = 0;
            while (walk) {
                HashSlot<V> slot;
                slot.bucket = b;
                slot.chainPosition = position;
                slot.key = walk->key;
                slot.value = walk->value;
                out.pushBack(slot);
                position++;
                walk = walk->next;
            }
        }
        return out;
    }
};

#endif
