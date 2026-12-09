#ifndef STACKBREAKER_BINARY_SEARCH_TREE_H
#define STACKBREAKER_BINARY_SEARCH_TREE_H

#include "DynamicArray.h"

using namespace std;

template <typename T>
class BinarySearchTree {
private:
    struct Node {
        T data;
        Node* left;
        Node* right;
        Node(const T& value) : data(value), left(nullptr), right(nullptr) {}
    };

    Node* root;
    int count;

    static Node* clone(const Node* node) {
        if (!node) return nullptr;
        Node* copy = new Node(node->data);
        copy->left = clone(node->left);
        copy->right = clone(node->right);
        return copy;
    }

    static void destroy(Node* node) {
        if (!node) return;
        destroy(node->left);
        destroy(node->right);
        delete node;
    }

    static void inOrderWalk(const Node* node, DynamicArray<T>& out) {
        if (!node) return;
        inOrderWalk(node->left, out);
        out.pushBack(node->data);
        inOrderWalk(node->right, out);
    }

    static void preOrderWalk(const Node* node, DynamicArray<T>& out) {
        if (!node) return;
        out.pushBack(node->data);
        preOrderWalk(node->left, out);
        preOrderWalk(node->right, out);
    }

    static void postOrderWalk(const Node* node, DynamicArray<T>& out) {
        if (!node) return;
        postOrderWalk(node->left, out);
        postOrderWalk(node->right, out);
        out.pushBack(node->data);
    }

public:
    BinarySearchTree() : root(nullptr), count(0) {}

    BinarySearchTree(const BinarySearchTree& other) : root(clone(other.root)), count(other.count) {}

    BinarySearchTree& operator=(const BinarySearchTree& other) {
        if (this == &other) return *this;
        Node* fresh = clone(other.root);
        destroy(root);
        root = fresh;
        count = other.count;
        return *this;
    }

    ~BinarySearchTree() {
        destroy(root);
    }

    bool insert(const T& value) {
        Node** slot = &root;
        while (*slot) {
            if (value < (*slot)->data) slot = &(*slot)->left;
            else if ((*slot)->data < value) slot = &(*slot)->right;
            else return false;
        }
        *slot = new Node(value);
        count++;
        return true;
    }

    bool search(const T& value) const {
        Node* walk = root;
        while (walk) {
            if (value < walk->data) walk = walk->left;
            else if (walk->data < value) walk = walk->right;
            else return true;
        }
        return false;
    }

    T findMin() const {
        if (!root) return T();
        Node* walk = root;
        while (walk->left) walk = walk->left;
        return walk->data;
    }

    T findMax() const {
        if (!root) return T();
        Node* walk = root;
        while (walk->right) walk = walk->right;
        return walk->data;
    }

    DynamicArray<T> inOrder() const {
        DynamicArray<T> out;
        inOrderWalk(root, out);
        return out;
    }

    DynamicArray<T> preOrder() const {
        DynamicArray<T> out;
        preOrderWalk(root, out);
        return out;
    }

    DynamicArray<T> postOrder() const {
        DynamicArray<T> out;
        postOrderWalk(root, out);
        return out;
    }

    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
};

#endif
