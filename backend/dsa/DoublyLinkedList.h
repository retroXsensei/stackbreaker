#ifndef STACKBREAKER_DOUBLY_LINKED_LIST_H
#define STACKBREAKER_DOUBLY_LINKED_LIST_H

#include "DynamicArray.h"

using namespace std;

template <typename T>
struct DllLink {
    int index;
    T value;
    int prevIndex;
    int nextIndex;
};

template <typename T>
class DoublyLinkedList {
public:
    struct Node {
        T data;
        Node* prev;
        Node* next;
        Node(const T& value) : data(value), prev(nullptr), next(nullptr) {}
    };

private:
    Node* head;
    Node* tail;
    int count;

    void copyFrom(const DoublyLinkedList& other) {
        Node* walk = other.head;
        while (walk) {
            insertTail(walk->data);
            walk = walk->next;
        }
    }

public:
    DoublyLinkedList() : head(nullptr), tail(nullptr), count(0) {}

    DoublyLinkedList(const DoublyLinkedList& other) : head(nullptr), tail(nullptr), count(0) {
        copyFrom(other);
    }

    DoublyLinkedList& operator=(const DoublyLinkedList& other) {
        if (this == &other) return *this;
        clear();
        copyFrom(other);
        return *this;
    }

    ~DoublyLinkedList() {
        clear();
    }

    void clear() {
        while (head) {
            Node* next = head->next;
            delete head;
            head = next;
        }
        tail = nullptr;
        count = 0;
    }

    void insertHead(const T& value) {
        Node* node = new Node(value);
        node->next = head;
        if (head) head->prev = node;
        else tail = node;
        head = node;
        count++;
    }

    void insertTail(const T& value) {
        Node* node = new Node(value);
        node->prev = tail;
        if (tail) tail->next = node;
        else head = node;
        tail = node;
        count++;
    }

    Node* nodeAt(int index) const {
        if (index < 0 || index >= count) return nullptr;
        Node* walk;
        if (index < count / 2) {
            walk = head;
            for (int i = 0; i < index; i++) walk = walk->next;
        } else {
            walk = tail;
            for (int i = count - 1; i > index; i--) walk = walk->prev;
        }
        return walk;
    }

    bool removeAt(int index) {
        Node* target = nodeAt(index);
        if (!target) return false;
        if (target->prev) target->prev->next = target->next;
        else head = target->next;
        if (target->next) target->next->prev = target->prev;
        else tail = target->prev;
        delete target;
        count--;
        return true;
    }

    bool swapAdjacent(int indexA, int indexB) {
        int first = indexA < indexB ? indexA : indexB;
        int second = indexA < indexB ? indexB : indexA;
        if (second - first != 1) return false;
        Node* a = nodeAt(first);
        Node* b = nodeAt(second);
        if (!a || !b) return false;
        Node* before = a->prev;
        Node* after = b->next;
        if (before) before->next = b;
        else head = b;
        if (after) after->prev = a;
        else tail = a;
        b->prev = before;
        b->next = a;
        a->prev = b;
        a->next = after;
        return true;
    }

    T& getAt(int index) { return nodeAt(index)->data; }
    const T& getAt(int index) const { return nodeAt(index)->data; }

    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
    Node* headNode() const { return head; }
    Node* tailNode() const { return tail; }

    template <typename Visitor>
    void traverseForward(Visitor visit) const {
        Node* walk = head;
        while (walk) {
            visit(walk->data);
            walk = walk->next;
        }
    }

    template <typename Visitor>
    void traverseBackward(Visitor visit) const {
        Node* walk = tail;
        while (walk) {
            visit(walk->data);
            walk = walk->prev;
        }
    }

    DynamicArray<DllLink<T>> linkDump() const {
        DynamicArray<DllLink<T>> out;
        Node* walk = head;
        int index = 0;
        while (walk) {
            DllLink<T> link;
            link.index = index;
            link.value = walk->data;
            link.prevIndex = walk->prev ? index - 1 : -1;
            link.nextIndex = walk->next ? index + 1 : -1;
            out.pushBack(link);
            walk = walk->next;
            index++;
        }
        return out;
    }
};

#endif
