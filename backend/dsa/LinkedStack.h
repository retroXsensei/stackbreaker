#ifndef STACKBREAKER_LINKED_STACK_H
#define STACKBREAKER_LINKED_STACK_H

#include "DynamicArray.h"

using namespace std;

template <typename T>
class LinkedStack {
private:
    struct Node {
        T data;
        Node* next;
        Node(const T& value, Node* below) : data(value), next(below) {}
    };

    Node* top;
    int count;

    void copyFrom(const LinkedStack& other) {
        Node* tailOfCopy = nullptr;
        Node* walk = other.top;
        while (walk) {
            Node* node = new Node(walk->data, nullptr);
            if (tailOfCopy) tailOfCopy->next = node;
            else top = node;
            tailOfCopy = node;
            walk = walk->next;
        }
        count = other.count;
    }

public:
    LinkedStack() : top(nullptr), count(0) {}

    LinkedStack(const LinkedStack& other) : top(nullptr), count(0) {
        copyFrom(other);
    }

    LinkedStack& operator=(const LinkedStack& other) {
        if (this == &other) return *this;
        clear();
        copyFrom(other);
        return *this;
    }

    ~LinkedStack() {
        clear();
    }

    void clear() {
        while (top) {
            Node* below = top->next;
            delete top;
            top = below;
        }
        count = 0;
    }

    void push(const T& value) {
        top = new Node(value, top);
        count++;
    }

    T pop() {
        if (!top) return T();
        Node* old = top;
        T value = old->data;
        top = old->next;
        delete old;
        count--;
        return value;
    }

    T peek() const {
        if (!top) return T();
        return top->data;
    }

    bool isEmpty() const { return top == nullptr; }
    int size() const { return count; }

    DynamicArray<T> dumpTopN(int n) const {
        DynamicArray<T> out;
        Node* walk = top;
        while (walk && out.size() < n) {
            out.pushBack(walk->data);
            walk = walk->next;
        }
        return out;
    }
};

#endif
