#ifndef STACKBREAKER_HEAP_H
#define STACKBREAKER_HEAP_H

#include "DynamicArray.h"

using namespace std;

struct MaxOrder {
    template <typename T>
    bool operator()(const T& a, const T& b) const { return b < a; }
};

struct MinOrder {
    template <typename T>
    bool operator()(const T& a, const T& b) const { return a < b; }
};

template <typename T, typename Above>
class BinaryHeap {
private:
    DynamicArray<T> items;
    Above above;

    void siftUp(int index) {
        while (index > 0) {
            int parent = (index - 1) / 2;
            if (!above(items[index], items[parent])) break;
            items.swap(index, parent);
            index = parent;
        }
    }

    void siftDown(int index) {
        int n = items.size();
        while (true) {
            int left = index * 2 + 1;
            int right = left + 1;
            int best = index;
            if (left < n && above(items[left], items[best])) best = left;
            if (right < n && above(items[right], items[best])) best = right;
            if (best == index) break;
            items.swap(index, best);
            index = best;
        }
    }

    void removeIndex(int index) {
        int last = items.size() - 1;
        items.swap(index, last);
        items.popBack();
        if (index < items.size()) {
            siftUp(index);
            siftDown(index);
        }
    }

public:
    void insert(const T& value) {
        items.pushBack(value);
        siftUp(items.size() - 1);
    }

    int search(const T& value) const {
        return items.indexOf(value);
    }

    bool removeValue(const T& value) {
        int index = items.indexOf(value);
        if (index < 0) return false;
        removeIndex(index);
        return true;
    }

    T extractRoot() {
        if (items.isEmpty()) return T();
        T rootValue = items[0];
        removeIndex(0);
        return rootValue;
    }

    T peek() const {
        if (items.isEmpty()) return T();
        return items[0];
    }

    bool isValid() const {
        for (int i = 1; i < items.size(); i++) {
            if (above(items[i], items[(i - 1) / 2])) return false;
        }
        return true;
    }

    int size() const { return items.size(); }
    bool isEmpty() const { return items.isEmpty(); }
    DynamicArray<T> dump() const { return items; }
};

template <typename T>
using MaxHeap = BinaryHeap<T, MaxOrder>;

template <typename T>
using MinHeap = BinaryHeap<T, MinOrder>;

#endif
