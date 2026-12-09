#ifndef STACKBREAKER_AVL_TREE_H
#define STACKBREAKER_AVL_TREE_H

#include <string>
#include "DynamicArray.h"

using namespace std;

template <typename T>
struct AvlNodeInfo {
    T value;
    int height;
    int balanceFactor;
    int depth;
    int leftIndex;
    int rightIndex;
};

template <typename T>
class AVLTree {
private:
    struct Node {
        T data;
        int height;
        int balanceFactor;
        Node* left;
        Node* right;
        Node(const T& value) : data(value), height(1), balanceFactor(0), left(nullptr), right(nullptr) {}
    };

    Node* root;
    int count;
    int llCount;
    int rrCount;
    int lrCount;
    int rlCount;

    static int heightOf(const Node* node) { return node ? node->height : 0; }

    static void refresh(Node* node) {
        int lh = heightOf(node->left);
        int rh = heightOf(node->right);
        node->height = (lh > rh ? lh : rh) + 1;
        node->balanceFactor = lh - rh;
    }

    static Node* rotateRight(Node* pivot) {
        Node* newRoot = pivot->left;
        pivot->left = newRoot->right;
        newRoot->right = pivot;
        refresh(pivot);
        refresh(newRoot);
        return newRoot;
    }

    static Node* rotateLeft(Node* pivot) {
        Node* newRoot = pivot->right;
        pivot->right = newRoot->left;
        newRoot->left = pivot;
        refresh(pivot);
        refresh(newRoot);
        return newRoot;
    }

    Node* insertAt(Node* node, const T& value, bool& inserted) {
        if (!node) {
            inserted = true;
            return new Node(value);
        }
        if (value < node->data) node->left = insertAt(node->left, value, inserted);
        else if (node->data < value) node->right = insertAt(node->right, value, inserted);
        else return node;
        refresh(node);
        if (node->balanceFactor > 1) {
            if (value < node->left->data) {
                lastRotation = "LL";
                llCount++;
                return rotateRight(node);
            }
            lastRotation = "LR";
            lrCount++;
            node->left = rotateLeft(node->left);
            return rotateRight(node);
        }
        if (node->balanceFactor < -1) {
            if (node->right->data < value) {
                lastRotation = "RR";
                rrCount++;
                return rotateLeft(node);
            }
            lastRotation = "RL";
            rlCount++;
            node->right = rotateRight(node->right);
            return rotateLeft(node);
        }
        return node;
    }

    static Node* clone(const Node* node) {
        if (!node) return nullptr;
        Node* copy = new Node(node->data);
        copy->height = node->height;
        copy->balanceFactor = node->balanceFactor;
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

    static int dumpWalk(const Node* node, int depth, DynamicArray<AvlNodeInfo<T>>& out) {
        if (!node) return -1;
        int index = out.size();
        AvlNodeInfo<T> info;
        info.value = node->data;
        info.height = node->height;
        info.balanceFactor = node->balanceFactor;
        info.depth = depth;
        info.leftIndex = -1;
        info.rightIndex = -1;
        out.pushBack(info);
        int leftIndex = dumpWalk(node->left, depth + 1, out);
        int rightIndex = dumpWalk(node->right, depth + 1, out);
        out[index].leftIndex = leftIndex;
        out[index].rightIndex = rightIndex;
        return index;
    }

    void copyCounters(const AVLTree& other) {
        count = other.count;
        llCount = other.llCount;
        rrCount = other.rrCount;
        lrCount = other.lrCount;
        rlCount = other.rlCount;
        lastRotation = other.lastRotation;
    }

public:
    string lastRotation;

    AVLTree() : root(nullptr), count(0), llCount(0), rrCount(0), lrCount(0), rlCount(0), lastRotation("NONE") {}

    AVLTree(const AVLTree& other) : root(clone(other.root)) {
        copyCounters(other);
    }

    AVLTree& operator=(const AVLTree& other) {
        if (this == &other) return *this;
        Node* fresh = clone(other.root);
        destroy(root);
        root = fresh;
        copyCounters(other);
        return *this;
    }

    ~AVLTree() {
        destroy(root);
    }

    bool insert(const T& value) {
        lastRotation = "NONE";
        bool inserted = false;
        root = insertAt(root, value, inserted);
        if (inserted) count++;
        return inserted;
    }

    bool contains(const T& value) const {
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

    DynamicArray<AvlNodeInfo<T>> dump() const {
        DynamicArray<AvlNodeInfo<T>> out;
        dumpWalk(root, 0, out);
        return out;
    }

    int rotationCount(const string& kind) const {
        if (kind == "LL") return llCount;
        if (kind == "RR") return rrCount;
        if (kind == "LR") return lrCount;
        if (kind == "RL") return rlCount;
        return 0;
    }

    int height() const { return heightOf(root); }
    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
};

#endif
