#ifndef STACKBREAKER_CIRCULAR_QUEUE_H
#define STACKBREAKER_CIRCULAR_QUEUE_H

#include "DynamicArray.h"

using namespace std;

template <typename T>
class CircularQueue {
private:
    T* slots;
    int cap;
    int front;
    int rear;
    int count;

    void copyFrom(const CircularQueue& other) {
        cap = other.cap;
        front = other.front;
        rear = other.rear;
        count = other.count;
        slots = new T[cap];
        for (int i = 0; i < cap; i++) slots[i] = other.slots[i];
    }

public:
    explicit CircularQueue(int capacity) {
        cap = capacity > 0 ? capacity : 1;
        slots = new T[cap];
        front = 0;
        rear = cap - 1;
        count = 0;
    }

    CircularQueue(const CircularQueue& other) {
        copyFrom(other);
    }

    CircularQueue& operator=(const CircularQueue& other) {
        if (this == &other) return *this;
        T* fresh = new T[other.cap];
        for (int i = 0; i < other.cap; i++) fresh[i] = other.slots[i];
        delete[] slots;
        slots = fresh;
        cap = other.cap;
        front = other.front;
        rear = other.rear;
        count = other.count;
        return *this;
    }

    ~CircularQueue() {
        delete[] slots;
    }

    bool enqueue(const T& value) {
        if (count == cap) return false;
        rear = (rear + 1) % cap;
        slots[rear] = value;
        count++;
        return true;
    }

    T dequeue() {
        if (count == 0) return T();
        T value = slots[front];
        front = (front + 1) % cap;
        count--;
        return value;
    }

    T peek() const {
        if (count == 0) return T();
        return slots[front];
    }

    bool isFull() const { return count == cap; }
    bool isEmpty() const { return count == 0; }
    int size() const { return count; }
    int capacity() const { return cap; }
    int frontIndex() const { return front; }
    int rearIndex() const { return rear; }

    DynamicArray<T> dump() const {
        DynamicArray<T> out;
        for (int i = 0; i < count; i++) out.pushBack(slots[(front + i) % cap]);
        return out;
    }
};

#endif
