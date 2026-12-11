#include <iostream>
#include <string>
#include <cmath>
#include "dsa/DynamicArray.h"
#include "dsa/Sorting.h"
#include "dsa/SinglyLinkedList.h"
#include "dsa/DoublyLinkedList.h"
#include "dsa/CircularLinkedList.h"
#include "dsa/ArrayStack.h"
#include "dsa/LinkedStack.h"
#include "dsa/CircularQueue.h"
#include "dsa/PriorityQueue.h"
#include "dsa/BinarySearchTree.h"
#include "dsa/AVLTree.h"
#include "dsa/Heap.h"
#include "dsa/Graph.h"
#include "dsa/HashTable.h"

using namespace std;

static int passed = 0;
static int failed = 0;

#define CHECK(cond) do { if (cond) { passed++; } else { failed++; cout << "FAIL " << __LINE__ << ": " << #cond << endl; } } while (0)

struct Card {
    int id;
    string name;
};

struct Descending {
    bool operator()(int a, int b) const { return a > b; }
};

template <typename T>
bool sameArray(const DynamicArray<T>& a, const DynamicArray<T>& b) {
    if (a.size() != b.size()) return false;
    for (int i = 0; i < a.size(); i++) {
        if (!(a[i] == b[i])) return false;
    }
    return true;
}

template <typename T>
bool matches(const DynamicArray<T>& a, const T* expected, int n) {
    if (a.size() != n) return false;
    for (int i = 0; i < n; i++) {
        if (!(a[i] == expected[i])) return false;
    }
    return true;
}

bool isAscending(const DynamicArray<int>& a) {
    for (int i = 1; i < a.size(); i++) {
        if (a[i - 1] > a[i]) return false;
    }
    return true;
}

void testDynamicArray() {
    DynamicArray<int> a;
    CHECK(a.isEmpty());
    CHECK(a.size() == 0);
    int startCap = a.capacity();
    for (int i = 1; i <= 20; i++) a.pushBack(i * 3 % 17);
    CHECK(a.size() == 20);
    CHECK(a.capacity() >= 20);
    CHECK(a.capacity() > startCap);
    int expectedSum = 0;
    int mn = 1000, mx = -1000;
    for (int i = 1; i <= 20; i++) {
        int v = i * 3 % 17;
        expectedSum += v;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
    }
    CHECK(a.sum() == expectedSum);
    CHECK(a.findMin() == mn);
    CHECK(a.findMax() == mx);

    DynamicArray<int> g(1);
    CHECK(g.capacity() == 1);
    g.pushBack(1);
    g.pushBack(2);
    CHECK(g.capacity() == 2);
    g.pushBack(3);
    CHECK(g.capacity() == 4);

    DynamicArray<int> b;
    for (int i = 0; i < 5; i++) b.pushBack(i * 10);
    CHECK(b.removeAt(0));
    CHECK(b[0] == 10);
    CHECK(b.removeAt(3));
    CHECK(b.size() == 3);
    CHECK(b[2] == 30);
    CHECK(!b.removeAt(3));
    CHECK(!b.removeAt(-1));
    b.swap(0, 2);
    CHECK(b[0] == 30 && b[2] == 10);
    CHECK(b.indexOf(20) == 1);
    CHECK(b.indexOf(99) == -1);

    DynamicArray<int> c(b);
    c[0] = 777;
    CHECK(b[0] == 30);
    DynamicArray<int> d;
    d = b;
    d.pushBack(5);
    CHECK(b.size() == 3 && d.size() == 4);
    d = d;
    CHECK(d.size() == 4);

    int visited = 0;
    int total = 0;
    b.traverse([&](const int& v) { visited++; total += v; });
    CHECK(visited == 3 && total == 60);

    DynamicArray<string> s;
    s.pushBack("ab");
    s.pushBack("cd");
    CHECK(s.findMax() == "cd");
    s.clear();
    CHECK(s.isEmpty());
}

void testSorting() {
    DynamicArray<int> base;
    unsigned int seed = 12345u;
    for (int i = 0; i < 64; i++) {
        seed = seed * 1103515245u + 12345u;
        base.pushBack((int)((seed >> 8) % 200) - 100);
    }
    base.pushBack(5);
    base.pushBack(5);

    DynamicArray<int> b1(base), b2(base), b3(base), b4(base), b5(base);
    SortStats s1 = bubbleSort(b1);
    SortStats s2 = insertionSort(b2);
    SortStats s3 = selectionSort(b3);
    SortStats s4 = mergeSort(b4);
    SortStats s5 = quickSort(b5);
    CHECK(isAscending(b1));
    CHECK(sameArray(b1, b2));
    CHECK(sameArray(b1, b3));
    CHECK(sameArray(b1, b4));
    CHECK(sameArray(b1, b5));
    CHECK(s1.comparisons > 0 && s2.comparisons > 0 && s3.comparisons > 0 && s4.comparisons > 0 && s5.comparisons > 0);
    CHECK(s1.swaps > 0 && s3.swaps > 0 && s5.swaps > 0);
    CHECK(s1.durationMs >= 0.0 && s4.durationMs >= 0.0);
    CHECK(s3.comparisons == (long long)base.size() * (base.size() - 1) / 2);
    CHECK(b1.sum() == base.sum());

    DynamicArray<int> m;
    for (int i = 8; i >= 1; i--) m.pushBack(i);
    SortStats ms = mergeSort(m);
    CHECK(ms.midSplits.size() == 7);
    CHECK(ms.midSplits[0] == 3);
    int sortedM[] = {1, 2, 3, 4, 5, 6, 7, 8};
    CHECK(matches(m, sortedM, 8));

    DynamicArray<int> d1(base), d2(base), d3(base), d4(base), d5(base);
    bubbleSort(d1, Descending());
    insertionSort(d2, Descending());
    selectionSort(d3, Descending());
    mergeSort(d4, Descending());
    quickSort(d5, Descending());
    CHECK(d1[0] == base.findMax() && d1[d1.size() - 1] == base.findMin());
    CHECK(sameArray(d1, d2) && sameArray(d1, d3) && sameArray(d1, d4) && sameArray(d1, d5));

    DynamicArray<Card> cards;
    cards.pushBack(Card{3, "c"});
    cards.pushBack(Card{1, "a"});
    cards.pushBack(Card{2, "b"});
    quickSort(cards, [](const Card& x, const Card& y) { return x.id < y.id; });
    CHECK(cards[0].name == "a" && cards[1].name == "b" && cards[2].name == "c");

    DynamicArray<int> empty;
    SortStats es = quickSort(empty);
    CHECK(empty.size() == 0 && es.comparisons == 0);
    mergeSort(empty);
    bubbleSort(empty);
    DynamicArray<int> one;
    one.pushBack(42);
    insertionSort(one);
    selectionSort(one);
    mergeSort(one);
    CHECK(one.size() == 1 && one[0] == 42);

    DynamicArray<int> sortedAlready;
    for (int i = 0; i < 10; i++) sortedAlready.pushBack(i);
    SortStats bs = bubbleSort(sortedAlready);
    CHECK(bs.swaps == 0 && bs.comparisons == 9);
}

void testSinglyLinkedList() {
    SinglyLinkedList<Card> list;
    CHECK(list.size() == 0);
    list.insertTail(Card{2, "two"});
    list.insertHead(Card{1, "one"});
    list.insertTail(Card{3, "three"});
    list.insertTail(Card{4, "four"});
    CHECK(list.size() == 4);
    CHECK(list.getAt(0).id == 1 && list.getAt(3).id == 4);
    CHECK(list.removeById(3));
    CHECK(!list.removeById(99));
    CHECK(list.size() == 3 && list.getAt(2).id == 4);
    CHECK(list.removeAt(0));
    CHECK(list.getAt(0).id == 2);
    CHECK(list.removeAt(1));
    CHECK(list.size() == 1);
    CHECK(!list.removeAt(5));
    list.insertTail(Card{5, "five"});
    CHECK(list.getAt(1).id == 5);

    SinglyLinkedList<int> nums;
    for (int i = 0; i < 5; i++) nums.insertTail(i);
    DynamicArray<int> seen;
    nums.traverse([&](const int& v) { seen.pushBack(v); });
    int order[] = {0, 1, 2, 3, 4};
    CHECK(matches(seen, order, 5));
    CHECK(nums.removeAt(4));
    nums.insertTail(9);
    CHECK(nums.getAt(4) == 9);
    SinglyLinkedList<int> copy(nums);
    copy.insertHead(-1);
    CHECK(nums.size() == 5 && copy.size() == 6);
    SinglyLinkedList<int> assigned;
    assigned = copy;
    CHECK(assigned.getAt(0) == -1 && assigned.size() == 6);
    CHECK(nums.contains(9) && !nums.contains(4));
    while (nums.size() > 0) nums.removeAt(0);
    nums.insertTail(7);
    CHECK(nums.getAt(0) == 7 && nums.size() == 1);
}

template <typename T>
bool dllSymmetric(const DoublyLinkedList<T>& list) {
    auto* node = list.headNode();
    if (node && node->prev != nullptr) return false;
    int count = 0;
    while (node) {
        if (node->next && node->next->prev != node) return false;
        if (!node->next && node != list.tailNode()) return false;
        node = node->next;
        count++;
    }
    if (count != list.size()) return false;
    auto* back = list.tailNode();
    count = 0;
    while (back) {
        if (back->prev && back->prev->next != back) return false;
        if (!back->prev && back != list.headNode()) return false;
        back = back->prev;
        count++;
    }
    return count == list.size();
}

void testDoublyLinkedList() {
    DoublyLinkedList<int> list;
    for (int i = 0; i < 5; i++) list.insertTail(i * 10);
    CHECK(dllSymmetric(list));

    auto* n0 = list.nodeAt(0);
    auto* n1 = list.nodeAt(1);
    CHECK(list.swapAdjacent(0, 1));
    CHECK(list.headNode() == n1);
    CHECK(list.nodeAt(1) == n0);
    CHECK(n0->data == 0 && n1->data == 10);
    CHECK(dllSymmetric(list));

    auto* n3 = list.nodeAt(3);
    auto* n4 = list.nodeAt(4);
    CHECK(list.swapAdjacent(4, 3));
    CHECK(list.tailNode() == n3 && list.nodeAt(3) == n4);
    CHECK(dllSymmetric(list));

    CHECK(list.swapAdjacent(2, 3));
    int fwd[] = {10, 0, 40, 20, 30};
    DynamicArray<int> forward;
    list.traverseForward([&](const int& v) { forward.pushBack(v); });
    CHECK(matches(forward, fwd, 5));
    int bwd[] = {30, 20, 40, 0, 10};
    DynamicArray<int> backward;
    list.traverseBackward([&](const int& v) { backward.pushBack(v); });
    CHECK(matches(backward, bwd, 5));
    CHECK(dllSymmetric(list));

    CHECK(!list.swapAdjacent(0, 2));
    CHECK(!list.swapAdjacent(4, 5));
    CHECK(!list.swapAdjacent(-1, 0));

    DynamicArray<DllLink<int>> links = list.linkDump();
    CHECK(links.size() == 5);
    CHECK(links[0].prevIndex == -1 && links[0].nextIndex == 1 && links[0].value == 10);
    CHECK(links[4].prevIndex == 3 && links[4].nextIndex == -1 && links[4].value == 30);

    DoublyLinkedList<int> pair;
    pair.insertTail(1);
    pair.insertTail(2);
    CHECK(pair.swapAdjacent(0, 1));
    CHECK(pair.getAt(0) == 2 && pair.getAt(1) == 1);
    CHECK(dllSymmetric(pair));

    CHECK(list.removeAt(0));
    CHECK(list.getAt(0) == 0 && dllSymmetric(list));
    CHECK(list.removeAt(list.size() - 1));
    CHECK(list.getAt(list.size() - 1) == 20 && dllSymmetric(list));
    CHECK(list.removeAt(1));
    CHECK(list.size() == 2 && dllSymmetric(list));
    CHECK(!list.removeAt(2));

    DoublyLinkedList<int> copy(list);
    copy.insertTail(99);
    CHECK(list.size() == 2 && copy.size() == 3 && dllSymmetric(copy));
    DoublyLinkedList<int> assigned;
    assigned = copy;
    CHECK(assigned.size() == 3 && dllSymmetric(assigned));
}

void testCircularLinkedList() {
    CircularLinkedList<int> ring;
    CHECK(ring.size() == 0);
    CHECK(ring.search(1) == -1);
    ring.add(1);
    ring.add(2);
    ring.add(3);
    CHECK(ring.size() == 3);
    CHECK(ring.search(3) == 2);
    CHECK(ring.current() == 1);
    ring.rotateNext();
    ring.rotateNext();
    CHECK(ring.current() == 3);
    ring.rotateNext();
    CHECK(ring.current() == 1);
    CHECK(ring.update(1, 20));
    CHECK(ring.search(20) == 1 && ring.search(2) == -1);
    CHECK(!ring.update(7, 0));

    ring.rotateNext();
    DynamicArray<int> fromCur = ring.dumpFromCurrent();
    int expectCur[] = {20, 3, 1};
    CHECK(matches(fromCur, expectCur, 3));
    DynamicArray<int> all = ring.dump();
    int expectAll[] = {1, 20, 3};
    CHECK(matches(all, expectAll, 3));

    CHECK(ring.remove(20));
    CHECK(ring.current() == 3);
    CHECK(ring.size() == 2);
    CHECK(!ring.remove(42));
    CHECK(ring.remove(1));
    CHECK(ring.dump().size() == 1 && ring.current() == 3);
    ring.rotateNext();
    CHECK(ring.current() == 3);
    CHECK(ring.remove(3));
    CHECK(ring.size() == 0 && ring.dump().size() == 0);
    ring.add(8);
    ring.add(9);
    CHECK(ring.current() == 8);
    CircularLinkedList<int> copy(ring);
    copy.add(10);
    CHECK(ring.size() == 2 && copy.size() == 3 && copy.dump()[2] == 10);
    CircularLinkedList<int> assigned;
    assigned = copy;
    CHECK(assigned.size() == 3);
}

void testStacks() {
    ArrayStack<int> a(2);
    CHECK(a.isEmpty());
    for (int i = 1; i <= 10; i++) a.push(i);
    CHECK(a.size() == 10);
    CHECK(a.peek() == 10);
    CHECK(a.pop() == 10);
    CHECK(a.pop() == 9);
    CHECK(a.size() == 8 && a.at(0) == 1);
    ArrayStack<int> ac(a);
    ac.push(100);
    CHECK(a.peek() == 8 && ac.peek() == 100);
    while (!a.isEmpty()) a.pop();
    CHECK(a.pop() == 0 && a.peek() == 0);

    LinkedStack<string> l;
    CHECK(l.isEmpty() && l.size() == 0);
    l.push("a");
    l.push("b");
    l.push("c");
    CHECK(l.peek() == "c" && l.size() == 3);
    DynamicArray<string> top2 = l.dumpTopN(2);
    CHECK(top2.size() == 2 && top2[0] == "c" && top2[1] == "b");
    CHECK(l.dumpTopN(10).size() == 3);
    CHECK(l.pop() == "c");
    CHECK(l.pop() == "b");
    LinkedStack<string> lc(l);
    lc.push("z");
    CHECK(l.size() == 1 && lc.size() == 2 && lc.peek() == "z");
    CHECK(l.pop() == "a");
    CHECK(l.isEmpty() && l.pop() == "");
    LinkedStack<string> la;
    la = lc;
    CHECK(la.size() == 2 && la.pop() == "z" && la.pop() == "a");
}

void testExpressionEngine() {
    ExpressionEngine e;
    string expr = "((35 + 10) * 3) + 40";
    string post = e.infixToPostfix(expr);
    CHECK(post == "35 10 + 3 * 40 +");
    CHECK(e.trace.size() > 0);
    CHECK(e.trace[0].token == "(" && e.trace[0].action == "push");
    string pre = e.infixToPrefix(expr);
    CHECK(pre == "+ * + 35 10 3 40");
    double v = e.evaluatePostfix(post);
    CHECK(e.valid);
    CHECK(fabs(v - 175.0) < 1e-9);
    int lastIdx = e.trace.size() - 1;
    CHECK(e.trace[lastIdx].stackSnapshot == "[175]");
    double pv = e.evaluatePrefix(pre);
    CHECK(e.valid && fabs(pv - 175.0) < 1e-9);

    CHECK(e.infixToPostfix("a - b - c") == "a b - c -");
    CHECK(e.infixToPrefix("a - b - c") == "- - a b c");
    CHECK(e.infixToPostfix("2 ^ 3 ^ 2") == "2 3 2 ^ ^");
    CHECK(e.infixToPrefix("2 ^ 3 ^ 2") == "^ 2 ^ 3 2");
    CHECK(fabs(e.evaluatePostfix("2 3 2 ^ ^") - 512.0) < 1e-9);
    CHECK(e.infixToPostfix("3+4*2/(1-5)") == "3 4 2 * 1 5 - / +");
    CHECK(fabs(e.evaluatePostfix(e.infixToPostfix("3+4*2/(1-5)")) - 1.0) < 1e-9);
    CHECK(fabs(e.evaluatePostfix(e.infixToPostfix("1.5 * 4")) - 6.0) < 1e-9);

    e.evaluatePostfix("1 +");
    CHECK(!e.valid);
    e.evaluatePostfix("4 0 /");
    CHECK(!e.valid);
    e.evaluatePostfix("1 2");
    CHECK(!e.valid);
    e.infixToPostfix("(1 + 2");
    CHECK(!e.valid);
    e.infixToPostfix("1 + 2)");
    CHECK(!e.valid);
}

void testCircularQueue() {
    CircularQueue<int> q(3);
    CHECK(q.isEmpty() && !q.isFull());
    CHECK(q.enqueue(1) && q.enqueue(2) && q.enqueue(3));
    CHECK(q.isFull());
    CHECK(!q.enqueue(4));
    CHECK(q.dequeue() == 1);
    CHECK(q.dequeue() == 2);
    CHECK(q.enqueue(4) && q.enqueue(5));
    CHECK(q.rearIndex() == 1);
    CHECK(q.frontIndex() == 2);
    CHECK(q.peek() == 3);
    DynamicArray<int> d = q.dump();
    int expect[] = {3, 4, 5};
    CHECK(matches(d, expect, 3));
    CHECK(q.dequeue() == 3 && q.dequeue() == 4 && q.dequeue() == 5);
    CHECK(q.isEmpty() && q.dequeue() == 0);
    CHECK(q.capacity() == 3 && q.size() == 0);
    q.enqueue(6);
    CircularQueue<int> c(q);
    c.enqueue(7);
    CHECK(q.size() == 1 && c.size() == 2);
    CircularQueue<int> a(1);
    a = c;
    CHECK(a.capacity() == 3 && a.dequeue() == 6 && a.dequeue() == 7);
    CircularQueue<int> wrapped(3);
    wrapped.enqueue(1);
    wrapped.enqueue(2);
    wrapped.dequeue();
    wrapped.enqueue(3);
    wrapped.enqueue(4);
    CircularQueue<int> wrapCopy(5);
    wrapCopy = wrapped;
    wrapCopy = wrapCopy;
    wrapped.dequeue();
    int wrapExpect[] = {2, 3, 4};
    CHECK(matches(wrapCopy.dump(), wrapExpect, 3) && wrapCopy.isFull() && !wrapCopy.enqueue(9));
}

void testPriorityQueue() {
    PriorityQueue<string> pq;
    CHECK(pq.isEmpty());
    pq.enqueue("low", 1);
    pq.enqueue("high", 10);
    pq.enqueue("mid", 5);
    pq.enqueue("high2", 10);
    pq.enqueue("mid2", 5);
    CHECK(pq.size() == 5);
    CHECK(pq.peek() == "high" && pq.peekPriority() == 10);
    DynamicArray<PQEntry<string>> d = pq.dump();
    CHECK(d.size() == 5 && d[0].value == "high" && d[1].value == "high2" && d[4].value == "low");
    CHECK(pq.dequeueHighest() == "high");
    CHECK(pq.dequeueHighest() == "high2");
    CHECK(pq.dequeueHighest() == "mid");
    CHECK(pq.dequeueHighest() == "mid2");
    PriorityQueue<string> copy(pq);
    CHECK(pq.dequeueHighest() == "low");
    CHECK(pq.isEmpty() && pq.dequeueHighest() == "");
    CHECK(copy.size() == 1 && copy.peek() == "low");
    for (int i = 0; i < 40; i++) pq.enqueue("x", i % 7);
    CHECK(pq.size() == 40 && pq.peekPriority() == 6);
    PriorityQueue<string> assigned;
    assigned = pq;
    CHECK(assigned.size() == 40);
}

void testBinarySearchTree() {
    BinarySearchTree<int> t;
    CHECK(t.size() == 0 && t.inOrder().size() == 0);
    int vals[] = {50, 30, 70, 20, 40, 60, 80};
    for (int i = 0; i < 7; i++) CHECK(t.insert(vals[i]));
    CHECK(!t.insert(40));
    CHECK(t.size() == 7);
    CHECK(t.search(60) && !t.search(65));
    CHECK(t.findMin() == 20 && t.findMax() == 80);
    int in[] = {20, 30, 40, 50, 60, 70, 80};
    int pre[] = {50, 30, 20, 40, 70, 60, 80};
    int post[] = {20, 40, 30, 60, 80, 70, 50};
    CHECK(matches(t.inOrder(), in, 7));
    CHECK(matches(t.preOrder(), pre, 7));
    CHECK(matches(t.postOrder(), post, 7));
    BinarySearchTree<int> c(t);
    c.insert(10);
    CHECK(t.findMin() == 20 && c.findMin() == 10);
    BinarySearchTree<int> a;
    a = c;
    CHECK(a.size() == 8 && a.search(10));
}

bool avlBalanced(const DynamicArray<AvlNodeInfo<int>>& d) {
    for (int i = 0; i < d.size(); i++) {
        if (d[i].balanceFactor > 1 || d[i].balanceFactor < -1) return false;
        int lh = d[i].leftIndex >= 0 ? d[d[i].leftIndex].height : 0;
        int rh = d[i].rightIndex >= 0 ? d[d[i].rightIndex].height : 0;
        if (d[i].balanceFactor != lh - rh) return false;
        int expected = (lh > rh ? lh : rh) + 1;
        if (d[i].height != expected) return false;
    }
    return true;
}

void testAVLTree() {
    AVLTree<int> ll;
    ll.insert(30);
    CHECK(ll.lastRotation == "NONE");
    ll.insert(20);
    CHECK(ll.lastRotation == "NONE");
    ll.insert(10);
    CHECK(ll.lastRotation == "LL");
    CHECK(ll.dump()[0].value == 20);

    AVLTree<int> rr;
    rr.insert(10);
    rr.insert(20);
    rr.insert(30);
    CHECK(rr.lastRotation == "RR");
    CHECK(rr.dump()[0].value == 20);

    AVLTree<int> lr;
    lr.insert(30);
    lr.insert(10);
    lr.insert(20);
    CHECK(lr.lastRotation == "LR");
    CHECK(lr.dump()[0].value == 20);

    AVLTree<int> rl;
    rl.insert(10);
    rl.insert(30);
    rl.insert(20);
    CHECK(rl.lastRotation == "RL");
    DynamicArray<AvlNodeInfo<int>> rld = rl.dump();
    CHECK(rld[0].value == 20 && rld[0].height == 2 && rld[0].balanceFactor == 0);
    CHECK(rld[rld[0].leftIndex].value == 10 && rld[rld[0].rightIndex].value == 30);

    AVLTree<int> big;
    for (int i = 1; i <= 100; i++) big.insert(i);
    CHECK(big.size() == 100);
    CHECK(big.height() <= 8);
    CHECK(big.findMin() == 1 && big.findMax() == 100);
    CHECK(avlBalanced(big.dump()));
    DynamicArray<int> ino = big.inOrder();
    CHECK(ino.size() == 100 && isAscending(ino));
    CHECK(big.contains(57) && !big.contains(101));
    CHECK(!big.insert(50));
    CHECK(big.lastRotation == "NONE");

    AVLTree<int> mixed;
    int seq[] = {50, 20, 80, 10, 30, 25, 90, 85, 5, 1, 27, 26};
    for (int i = 0; i < 12; i++) mixed.insert(seq[i]);
    CHECK(avlBalanced(mixed.dump()));
    CHECK(mixed.inOrder().size() == 12 && isAscending(mixed.inOrder()));
    CHECK(mixed.rotationCount("LL") + mixed.rotationCount("RR") + mixed.rotationCount("LR") + mixed.rotationCount("RL") > 0);

    AVLTree<int> llDeep;
    int llSeq[] = {50, 30, 70, 20, 40, 10};
    for (int i = 0; i < 6; i++) llDeep.insert(llSeq[i]);
    CHECK(llDeep.lastRotation == "LL");
    DynamicArray<AvlNodeInfo<int>> lld = llDeep.dump();
    CHECK(lld[0].value == 30 && lld[0].height == 3 && lld[0].balanceFactor == 0);
    AvlNodeInfo<int> llRight = lld[lld[0].rightIndex];
    CHECK(llRight.value == 50 && llRight.height == 2 && llRight.balanceFactor == 0);
    CHECK(lld[llRight.leftIndex].value == 40 && lld[llRight.rightIndex].value == 70);
    CHECK(avlBalanced(lld));

    AVLTree<int> rrDeep;
    int rrSeq[] = {50, 30, 70, 60, 80, 90};
    for (int i = 0; i < 6; i++) rrDeep.insert(rrSeq[i]);
    CHECK(rrDeep.lastRotation == "RR");
    DynamicArray<AvlNodeInfo<int>> rrd = rrDeep.dump();
    CHECK(rrd[0].value == 70 && rrd[0].height == 3 && rrd[0].balanceFactor == 0);
    AvlNodeInfo<int> rrLeft = rrd[rrd[0].leftIndex];
    CHECK(rrLeft.value == 50 && rrLeft.height == 2 && rrLeft.balanceFactor == 0);
    CHECK(rrd[rrLeft.leftIndex].value == 30 && rrd[rrLeft.rightIndex].value == 60);
    CHECK(avlBalanced(rrd));

    AVLTree<int> lrDeep;
    int lrSeq[] = {50, 20, 80, 10, 30, 25};
    for (int i = 0; i < 6; i++) lrDeep.insert(lrSeq[i]);
    CHECK(lrDeep.lastRotation == "LR");
    DynamicArray<AvlNodeInfo<int>> lrd = lrDeep.dump();
    CHECK(lrd[0].value == 30 && lrd[0].height == 3 && lrd[0].balanceFactor == 0);
    AvlNodeInfo<int> lrLeft = lrd[lrd[0].leftIndex];
    AvlNodeInfo<int> lrRight = lrd[lrd[0].rightIndex];
    CHECK(lrLeft.value == 20 && lrLeft.height == 2 && lrLeft.balanceFactor == 0);
    CHECK(lrd[lrLeft.leftIndex].value == 10 && lrd[lrLeft.rightIndex].value == 25);
    CHECK(lrRight.value == 50 && lrRight.height == 2 && lrRight.balanceFactor == -1);
    CHECK(lrRight.leftIndex == -1 && lrd[lrRight.rightIndex].value == 80);
    CHECK(avlBalanced(lrd));

    AVLTree<int> rlDeep;
    int rlSeq[] = {50, 20, 80, 90, 70, 75};
    for (int i = 0; i < 6; i++) rlDeep.insert(rlSeq[i]);
    CHECK(rlDeep.lastRotation == "RL");
    DynamicArray<AvlNodeInfo<int>> rlDeepDump = rlDeep.dump();
    CHECK(rlDeepDump[0].value == 70 && rlDeepDump[0].height == 3 && rlDeepDump[0].balanceFactor == 0);
    AvlNodeInfo<int> rlLeft = rlDeepDump[rlDeepDump[0].leftIndex];
    AvlNodeInfo<int> rlRight = rlDeepDump[rlDeepDump[0].rightIndex];
    CHECK(rlLeft.value == 50 && rlLeft.height == 2 && rlLeft.balanceFactor == 1);
    CHECK(rlDeepDump[rlLeft.leftIndex].value == 20 && rlLeft.rightIndex == -1);
    CHECK(rlRight.value == 80 && rlRight.height == 2 && rlRight.balanceFactor == 0);
    CHECK(rlDeepDump[rlRight.leftIndex].value == 75 && rlDeepDump[rlRight.rightIndex].value == 90);
    CHECK(avlBalanced(rlDeepDump));
    rlDeep.insert(100);
    CHECK(rlDeep.lastRotation == "NONE");
    CHECK(rlDeep.rotationCount("RL") == 1 && rlDeep.rotationCount("LL") == 0);

    AVLTree<int> copy(mixed);
    copy.insert(1000);
    CHECK(mixed.size() == 12 && copy.size() == 13);
    AVLTree<int> assigned;
    assigned = copy;
    CHECK(assigned.size() == 13 && avlBalanced(assigned.dump()));
}

void testHeaps() {
    MaxHeap<int> mx;
    CHECK(mx.isEmpty());
    int vals[] = {5, 3, 17, 10, 84, 19, 6, 22, 9};
    for (int i = 0; i < 9; i++) mx.insert(vals[i]);
    CHECK(mx.size() == 9 && mx.peek() == 84);
    CHECK(mx.search(17) >= 0 && mx.search(100) == -1);
    CHECK(mx.removeValue(22));
    CHECK(!mx.removeValue(22));
    CHECK(mx.size() == 8 && mx.isValid());
    DynamicArray<int> raw = mx.dump();
    CHECK(raw.size() == 8 && raw[0] == 84);
    int prev = 1000;
    bool desc = true;
    while (!mx.isEmpty()) {
        int v = mx.extractRoot();
        if (v > prev) desc = false;
        prev = v;
    }
    CHECK(desc);
    CHECK(mx.extractRoot() == 0 && mx.peek() == 0);

    MinHeap<int> mn;
    for (int i = 0; i < 9; i++) mn.insert(vals[i]);
    CHECK(mn.peek() == 3);
    CHECK(mn.removeValue(3));
    CHECK(mn.peek() == 5 && mn.isValid());
    CHECK(mn.removeValue(84) && mn.isValid());
    CHECK(mn.search(84) == -1);
    MinHeap<int> copy(mn);
    prev = -1000;
    bool asc = true;
    int count = 0;
    while (!mn.isEmpty()) {
        int v = mn.extractRoot();
        if (v < prev) asc = false;
        prev = v;
        count++;
    }
    CHECK(asc && count == 7);
    CHECK(copy.size() == 7 && copy.peek() == 5);
}

void testHeapRemoveNeedsSiftUp() {
    MaxHeap<int> mx;
    int maxVals[] = {100, 50, 90, 10, 20, 80, 85};
    for (int i = 0; i < 7; i++) mx.insert(maxVals[i]);
    CHECK(mx.dump()[4] == 20 && mx.dump()[6] == 85);
    CHECK(mx.removeValue(20));
    CHECK(mx.isValid());
    CHECK(mx.peek() == 100 && mx.dump()[1] == 85 && mx.size() == 6);

    MinHeap<int> mn;
    int minVals[] = {1, 50, 10, 60, 70, 15, 12};
    for (int i = 0; i < 7; i++) mn.insert(minVals[i]);
    CHECK(mn.dump()[4] == 70 && mn.dump()[6] == 12);
    CHECK(mn.removeValue(70));
    CHECK(mn.isValid());
    CHECK(mn.peek() == 1 && mn.dump()[1] == 12 && mn.size() == 6);
}

void testSelfAssignment() {
    DoublyLinkedList<int> dll;
    for (int i = 1; i <= 3; i++) dll.insertTail(i);
    DoublyLinkedList<int>& dllAlias = dll;
    dll = dllAlias;
    CHECK(dll.size() == 3 && dll.getAt(0) == 1 && dll.getAt(2) == 3);
    CHECK(dll.headNode()->prev == nullptr && dll.tailNode()->next == nullptr);

    SinglyLinkedList<int> sll;
    for (int i = 1; i <= 3; i++) sll.insertTail(i);
    SinglyLinkedList<int>& sllAlias = sll;
    sll = sllAlias;
    CHECK(sll.size() == 3 && sll.getAt(2) == 3);

    CircularLinkedList<int> ring;
    for (int i = 1; i <= 3; i++) ring.add(i);
    ring.rotateNext();
    CircularLinkedList<int>& ringAlias = ring;
    ring = ringAlias;
    CHECK(ring.size() == 3 && ring.current() == 2);

    LinkedStack<int> stack;
    stack.push(4);
    stack.push(9);
    LinkedStack<int>& stackAlias = stack;
    stack = stackAlias;
    CHECK(stack.size() == 2 && stack.peek() == 9);

    AVLTree<int> tree;
    for (int i = 1; i <= 5; i++) tree.insert(i);
    AVLTree<int>& treeAlias = tree;
    tree = treeAlias;
    CHECK(tree.size() == 5 && tree.contains(5) && tree.height() == 3);
}

void testGraph() {
    Graph g;
    int a = g.addNode("A");
    int b = g.addNode("B");
    int c = g.addNode("C");
    int d = g.addNode("D");
    int e = g.addNode("E");
    int f = g.addNode("F");
    int island = g.addNode("Island");
    CHECK(g.nodeCount() == 7 && a == 0 && island == 6);
    CHECK(g.nodeName(c) == "C");
    CHECK(g.addEdge(a, b));
    CHECK(g.addEdge(a, c));
    CHECK(g.addEdge(b, d));
    CHECK(g.addEdge(c, d));
    CHECK(g.addEdge(d, e));
    CHECK(g.addEdge(a, f));
    CHECK(g.addEdge(f, e));
    CHECK(!g.addEdge(a, 99));
    CHECK(g.edgeCount() == 7);
    CHECK(g.neighbors(a).size() == 3);

    CHECK(g.dfsReachable(a, e));
    CHECK(!g.dfsReachable(e, a));
    CHECK(!g.dfsReachable(a, island));
    CHECK(g.dfsReachable(island, island));
    DynamicArray<int> order = g.dfsOrder(a);
    int expectOrder[] = {0, 1, 3, 4, 2, 5};
    CHECK(matches(order, expectOrder, 6));

    DynamicArray<int> path = g.bfsShortestPath(a, e);
    int expectPath[] = {0, 5, 4};
    CHECK(matches(path, expectPath, 3));
    CHECK(g.bfsShortestPath(a, island).size() == 0);
    CHECK(g.bfsShortestPath(c, c).size() == 1);
    CHECK(g.bfsShortestPath(a, 42).size() == 0);

    Graph dense;
    int s = dense.addNode("S");
    int layerA[3];
    int layerB[3];
    for (int i = 0; i < 3; i++) layerA[i] = dense.addNode("A" + to_string(i));
    for (int i = 0; i < 3; i++) layerB[i] = dense.addNode("B" + to_string(i));
    int t = dense.addNode("T");
    for (int i = 0; i < 3; i++) {
        dense.addEdge(s, layerA[i]);
        for (int j = 0; j < 3; j++) dense.addEdge(layerA[i], layerB[j]);
        dense.addEdge(layerB[i], t);
    }
    BfsTrace trace = dense.bfsTrace(s, t);
    CHECK(trace.found);
    CHECK(trace.path.size() == 4 && trace.path[0] == s && trace.path[3] == t);
    CHECK(trace.enqueued == 7);
    CHECK(!trace.overflowed);
    bool unique = true;
    for (int i = 0; i < trace.visitOrder.size(); i++) {
        for (int j = i + 1; j < trace.visitOrder.size(); j++) {
            if (trace.visitOrder[i] == trace.visitOrder[j]) unique = false;
        }
    }
    CHECK(unique);
    int expectVisit[] = {s, layerA[0], layerA[1], layerA[2], layerB[0]};
    CHECK(matches(trace.visitOrder, expectVisit, 5));
    BfsTrace full = dense.bfsTrace(s, 99);
    CHECK(!full.found && full.path.size() == 0 && full.enqueued == 0);
    Graph cyclic;
    for (int i = 0; i < 4; i++) cyclic.addNode("N" + to_string(i));
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j < 4; j++) cyclic.addEdge(i, j);
    }
    BfsTrace none = cyclic.bfsTrace(0, 0);
    CHECK(none.found && none.path.size() == 1 && none.enqueued == 1);
    Graph unreachable;
    for (int i = 0; i < 5; i++) unreachable.addNode("U" + to_string(i));
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j < 4; j++) unreachable.addEdge(i, j);
    }
    BfsTrace miss = unreachable.bfsTrace(0, 4);
    CHECK(!miss.found && miss.enqueued == 4 && miss.visitOrder.size() == 4 && !miss.overflowed);

    CHECK(g.addEdge(e, a, true));
    CHECK(g.dfsReachable(e, a));
    CHECK(g.dfsReachable(a, a));
    DynamicArray<int> back = g.bfsShortestPath(d, a);
    int expectBack[] = {3, 4, 0};
    CHECK(matches(back, expectBack, 3));

    g.clear();
    CHECK(g.nodeCount() == 0 && g.edgeCount() == 0);
    int fresh = g.addNode("Fresh");
    int next = g.addNode("Next");
    CHECK(fresh == 0 && next == 1);
    CHECK(g.addEdge(fresh, next));
    CHECK(g.edgeCount() == 1 && g.neighbors(fresh).size() == 1);
    CHECK(g.dfsReachable(fresh, next) && !g.dfsReachable(next, fresh));
}

void testHashTable() {
    HashTable<int> one(1);
    one.insert("alpha", 1);
    one.insert("beta", 2);
    one.insert("gamma", 3);
    CHECK(one.totalCollisionCount() == 2);
    int out = 0;
    CHECK(one.get("beta", out) && out == 2);
    CHECK(one.get("alpha", out) && out == 1);
    CHECK(one.chainLength(0) == 3);
    CHECK(one.remove("beta"));
    CHECK(!one.get("beta", out));
    CHECK(one.get("gamma", out) && out == 3);
    CHECK(one.totalCollisionCount() == 1);

    HashTable<int> t(7);
    unsigned long long h = 0;
    string key = "ab";
    for (int i = 0; i < (int)key.size(); i++) h = h * 31 + (unsigned char)key[i];
    CHECK(t.bucketIndex("ab") == (int)(h % 7));
    string keyA = "k0";
    string keyB = "";
    for (int i = 1; i < 50 && keyB.empty(); i++) {
        string cand = "k" + to_string(i);
        if (t.bucketIndex(cand) == t.bucketIndex(keyA)) keyB = cand;
    }
    CHECK(!keyB.empty());
    CHECK(t.insert(keyA, 100));
    CHECK(t.insert(keyB, 200));
    CHECK(t.totalCollisionCount() == 1);
    CHECK(t.get(keyA, out) && out == 100);
    CHECK(t.get(keyB, out) && out == 200);
    CHECK(!t.insert(keyA, 111));
    CHECK(t.get(keyA, out) && out == 111);
    CHECK(t.size() == 2);
    CHECK(t.remove(keyA));
    CHECK(!t.contains(keyA) && t.contains(keyB));
    CHECK(!t.remove("missing"));

    HashTable<int> many(7);
    for (int i = 0; i < 20; i++) many.insert("key" + to_string(i), i);
    int nonEmpty = 0;
    for (int bkt = 0; bkt < 7; bkt++) if (many.chainLength(bkt) > 0) nonEmpty++;
    CHECK(many.totalCollisionCount() == 20 - nonEmpty);
    CHECK(many.totalCollisionCount() >= 13);
    DynamicArray<HashSlot<int>> dump = many.bucketDump();
    CHECK(dump.size() == 20);
    bool slotsOk = true;
    for (int i = 0; i < dump.size(); i++) {
        if (many.bucketIndex(dump[i].key) != dump[i].bucket) slotsOk = false;
        int v = -1;
        if (!many.get(dump[i].key, v) || v != dump[i].value) slotsOk = false;
    }
    CHECK(slotsOk);
    CHECK(many.bucketCount() == 7);
    HashTable<int> copy(many);
    copy.remove("key0");
    CHECK(many.contains("key0") && !copy.contains("key0"));
    HashTable<int> assigned(3);
    assigned = copy;
    CHECK(assigned.size() == 19 && assigned.bucketCount() == 7);
    copy.insert("fresh", 5);
    copy.remove("key1");
    CHECK(!assigned.contains("fresh") && assigned.contains("key1"));
    assigned = assigned;
    CHECK(assigned.size() == 19 && assigned.get("key7", out) && out == 7);
    HashTable<int> grown(2);
    grown = many;
    CHECK(grown.bucketCount() == 7 && grown.totalCollisionCount() == many.totalCollisionCount());
}

int main() {
    testDynamicArray();
    testSorting();
    testSinglyLinkedList();
    testDoublyLinkedList();
    testCircularLinkedList();
    testStacks();
    testExpressionEngine();
    testCircularQueue();
    testPriorityQueue();
    testBinarySearchTree();
    testAVLTree();
    testHeaps();
    testHeapRemoveNeedsSiftUp();
    testSelfAssignment();
    testGraph();
    testHashTable();
    cout << "passed=" << passed << " failed=" << failed << endl;
    return failed == 0 ? 0 : 1;
}
