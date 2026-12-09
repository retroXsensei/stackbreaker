#ifndef STACKBREAKER_SINGLY_LINKED_LIST_H
#define STACKBREAKER_SINGLY_LINKED_LIST_H

using namespace std;

template <typename T>
class SinglyLinkedList {
public:
    struct Node {
        T data;
        Node* next;
        Node(const T& value) : data(value), next(nullptr) {}
    };

private:
    Node* head;
    Node* tail;
    int count;

    void copyFrom(const SinglyLinkedList& other) {
        Node* walk = other.head;
        while (walk) {
            insertTail(walk->data);
            walk = walk->next;
        }
    }

    void unlinkAfter(Node* prev, Node* target) {
        if (prev) prev->next = target->next;
        else head = target->next;
        if (target == tail) tail = prev;
        delete target;
        count--;
    }

public:
    SinglyLinkedList() : head(nullptr), tail(nullptr), count(0) {}

    SinglyLinkedList(const SinglyLinkedList& other) : head(nullptr), tail(nullptr), count(0) {
        copyFrom(other);
    }

    SinglyLinkedList& operator=(const SinglyLinkedList& other) {
        if (this == &other) return *this;
        clear();
        copyFrom(other);
        return *this;
    }

    ~SinglyLinkedList() {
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
        head = node;
        if (!tail) tail = node;
        count++;
    }

    void insertTail(const T& value) {
        Node* node = new Node(value);
        if (tail) tail->next = node;
        else head = node;
        tail = node;
        count++;
    }

    bool removeAt(int index) {
        if (index < 0 || index >= count) return false;
        Node* prev = nullptr;
        Node* walk = head;
        for (int i = 0; i < index; i++) {
            prev = walk;
            walk = walk->next;
        }
        unlinkAfter(prev, walk);
        return true;
    }

    bool removeById(int id) {
        Node* prev = nullptr;
        Node* walk = head;
        while (walk) {
            if (walk->data.id == id) {
                unlinkAfter(prev, walk);
                return true;
            }
            prev = walk;
            walk = walk->next;
        }
        return false;
    }

    bool contains(const T& value) const {
        Node* walk = head;
        while (walk) {
            if (walk->data == value) return true;
            walk = walk->next;
        }
        return false;
    }

    T& getAt(int index) {
        Node* walk = head;
        for (int i = 0; i < index; i++) walk = walk->next;
        return walk->data;
    }

    const T& getAt(int index) const {
        Node* walk = head;
        for (int i = 0; i < index; i++) walk = walk->next;
        return walk->data;
    }

    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
    Node* headNode() const { return head; }

    template <typename Visitor>
    void traverse(Visitor visit) const {
        Node* walk = head;
        while (walk) {
            visit(walk->data);
            walk = walk->next;
        }
    }
};

#endif
