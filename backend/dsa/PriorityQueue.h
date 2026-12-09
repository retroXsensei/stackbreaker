#ifndef STACKBREAKER_PRIORITY_QUEUE_H
#define STACKBREAKER_PRIORITY_QUEUE_H

#include "DynamicArray.h"

using namespace std;

template <typename T>
struct PQEntry {
    T value;
    int priority;
};

template <typename T>
class PriorityQueue {
private:
    PQEntry<T>* items;
    int count;
    int cap;

    void grow() {
        int newCap = cap * 2;
        PQEntry<T>* bigger = new PQEntry<T>[newCap];
        for (int i = 0; i < count; i++) bigger[i] = items[i];
        delete[] items;
        items = bigger;
        cap = newCap;
    }

public:
    explicit PriorityQueue(int initialCapacity = 8) {
        cap = initialCapacity > 0 ? initialCapacity : 1;
        count = 0;
        items = new PQEntry<T>[cap];
    }

    PriorityQueue(const PriorityQueue& other) {
        cap = other.cap;
        count = other.count;
        items = new PQEntry<T>[cap];
        for (int i = 0; i < count; i++) items[i] = other.items[i];
    }

    PriorityQueue& operator=(const PriorityQueue& other) {
        if (this == &other) return *this;
        PQEntry<T>* fresh = new PQEntry<T>[other.cap];
        for (int i = 0; i < other.count; i++) fresh[i] = other.items[i];
        delete[] items;
        items = fresh;
        cap = other.cap;
        count = other.count;
        return *this;
    }

    ~PriorityQueue() {
        delete[] items;
    }

    void enqueue(const T& value, int priority) {
        if (count == cap) grow();
        int j = count;
        while (j > 0 && items[j - 1].priority >= priority) {
            items[j] = items[j - 1];
            j--;
        }
        items[j].value = value;
        items[j].priority = priority;
        count++;
    }

    T dequeueHighest() {
        if (count == 0) return T();
        count--;
        return items[count].value;
    }

    T peek() const {
        if (count == 0) return T();
        return items[count - 1].value;
    }

    int peekPriority() const {
        if (count == 0) return 0;
        return items[count - 1].priority;
    }

    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
    void clear() { count = 0; }

    DynamicArray<PQEntry<T>> dump() const {
        DynamicArray<PQEntry<T>> out;
        for (int i = count - 1; i >= 0; i--) out.pushBack(items[i]);
        return out;
    }
};

#endif
