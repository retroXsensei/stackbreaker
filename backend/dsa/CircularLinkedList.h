#ifndef STACKBREAKER_CIRCULAR_LINKED_LIST_H
#define STACKBREAKER_CIRCULAR_LINKED_LIST_H

#include "DynamicArray.h"

using namespace std;

template <typename T>
class CircularLinkedList {
public:
    struct Node {
        T data;
        Node* next;
        Node(const T& value) : data(value), next(nullptr) {}
    };

private:
    Node* tail;
    Node* cursor;
    int count;

    void copyFrom(const CircularLinkedList& other) {
        if (!other.tail) return;
        Node* walk = other.tail->next;
        int cursorPos = 0;
        for (int i = 0; i < other.count; i++) {
            if (walk == other.cursor) cursorPos = i;
            add(walk->data);
            walk = walk->next;
        }
        cursor = tail->next;
        for (int i = 0; i < cursorPos; i++) cursor = cursor->next;
    }

public:
    CircularLinkedList() : tail(nullptr), cursor(nullptr), count(0) {}

    CircularLinkedList(const CircularLinkedList& other) : tail(nullptr), cursor(nullptr), count(0) {
        copyFrom(other);
    }

    CircularLinkedList& operator=(const CircularLinkedList& other) {
        if (this == &other) return *this;
        clear();
        copyFrom(other);
        return *this;
    }

    ~CircularLinkedList() {
        clear();
    }

    void clear() {
        if (tail) {
            Node* walk = tail->next;
            for (int i = 0; i < count; i++) {
                Node* next = walk->next;
                delete walk;
                walk = next;
            }
        }
        tail = nullptr;
        cursor = nullptr;
        count = 0;
    }

    void add(const T& value) {
        Node* node = new Node(value);
        if (!tail) {
            node->next = node;
            tail = node;
            cursor = node;
        } else {
            node->next = tail->next;
            tail->next = node;
            tail = node;
        }
        count++;
    }

    int search(const T& value) const {
        if (!tail) return -1;
        Node* walk = tail->next;
        for (int i = 0; i < count; i++) {
            if (walk->data == value) return i;
            walk = walk->next;
        }
        return -1;
    }

    bool update(int index, const T& value) {
        if (index < 0 || index >= count) return false;
        Node* walk = tail->next;
        for (int i = 0; i < index; i++) walk = walk->next;
        walk->data = value;
        return true;
    }

    bool remove(const T& value) {
        if (!tail) return false;
        Node* prev = tail;
        Node* walk = tail->next;
        for (int i = 0; i < count; i++) {
            if (walk->data == value) {
                if (count == 1) {
                    delete walk;
                    tail = nullptr;
                    cursor = nullptr;
                    count = 0;
                    return true;
                }
                prev->next = walk->next;
                if (walk == tail) tail = prev;
                if (walk == cursor) cursor = walk->next;
                delete walk;
                count--;
                return true;
            }
            prev = walk;
            walk = walk->next;
        }
        return false;
    }

    void rotateNext() {
        if (cursor) cursor = cursor->next;
    }

    T& current() { return cursor->data; }
    const T& current() const { return cursor->data; }

    int size() const { return count; }
    bool isEmpty() const { return count == 0; }

    DynamicArray<T> dump() const {
        DynamicArray<T> out;
        if (!tail) return out;
        Node* walk = tail->next;
        for (int i = 0; i < count; i++) {
            out.pushBack(walk->data);
            walk = walk->next;
        }
        return out;
    }

    DynamicArray<T> dumpFromCurrent() const {
        DynamicArray<T> out;
        if (!cursor) return out;
        Node* walk = cursor;
        for (int i = 0; i < count; i++) {
            out.pushBack(walk->data);
            walk = walk->next;
        }
        return out;
    }
};

#endif
