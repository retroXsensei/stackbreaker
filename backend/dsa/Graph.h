#ifndef STACKBREAKER_GRAPH_H
#define STACKBREAKER_GRAPH_H

#include <string>
#include "DynamicArray.h"
#include "SinglyLinkedList.h"
#include "LinkedStack.h"
#include "CircularQueue.h"

using namespace std;

struct BfsTrace {
    bool found = false;
    bool overflowed = false;
    int enqueued = 0;
    DynamicArray<int> path;
    DynamicArray<int> visitOrder;
};

class Graph {
private:
    DynamicArray<string> names;
    DynamicArray<SinglyLinkedList<int>> adjacency;
    int edges = 0;

    bool validNode(int id) const { return id >= 0 && id < names.size(); }

    void dfsVisit(int node, DynamicArray<bool>& visited, DynamicArray<int>& order) const {
        visited[node] = true;
        order.pushBack(node);
        SinglyLinkedList<int>::Node* walk = adjacency[node].headNode();
        while (walk) {
            if (!visited[walk->data]) dfsVisit(walk->data, visited, order);
            walk = walk->next;
        }
    }

    DynamicArray<bool> freshVisited() const {
        DynamicArray<bool> visited(names.size() > 0 ? names.size() : 1);
        for (int i = 0; i < names.size(); i++) visited.pushBack(false);
        return visited;
    }

public:
    void clear() {
        names.clear();
        adjacency.clear();
        edges = 0;
    }

    int addNode(const string& name) {
        names.pushBack(name);
        adjacency.pushBack(SinglyLinkedList<int>());
        return names.size() - 1;
    }

    bool addEdge(int from, int to, bool bidirectional = false) {
        if (!validNode(from) || !validNode(to)) return false;
        adjacency[from].insertTail(to);
        edges++;
        if (bidirectional && from != to) {
            adjacency[to].insertTail(from);
            edges++;
        }
        return true;
    }

    int nodeCount() const { return names.size(); }
    int edgeCount() const { return edges; }

    string nodeName(int id) const {
        if (!validNode(id)) return "";
        return names[id];
    }

    DynamicArray<int> neighbors(int id) const {
        DynamicArray<int> out;
        if (!validNode(id)) return out;
        SinglyLinkedList<int>::Node* walk = adjacency[id].headNode();
        while (walk) {
            out.pushBack(walk->data);
            walk = walk->next;
        }
        return out;
    }

    bool dfsReachable(int start, int target) const {
        if (!validNode(start) || !validNode(target)) return false;
        if (start == target) return true;
        DynamicArray<bool> visited = freshVisited();
        LinkedStack<int> pending;
        pending.push(start);
        visited[start] = true;
        while (!pending.isEmpty()) {
            int node = pending.pop();
            SinglyLinkedList<int>::Node* walk = adjacency[node].headNode();
            while (walk) {
                int next = walk->data;
                if (next == target) return true;
                if (!visited[next]) {
                    visited[next] = true;
                    pending.push(next);
                }
                walk = walk->next;
            }
        }
        return false;
    }

    DynamicArray<int> dfsOrder(int start) const {
        DynamicArray<int> order;
        if (!validNode(start)) return order;
        DynamicArray<bool> visited = freshVisited();
        dfsVisit(start, visited, order);
        return order;
    }

    BfsTrace bfsTrace(int start, int target) const {
        BfsTrace result;
        if (!validNode(start) || !validNode(target)) return result;
        DynamicArray<bool> visited = freshVisited();
        DynamicArray<int> parent(names.size());
        for (int i = 0; i < names.size(); i++) parent.pushBack(-1);
        CircularQueue<int> frontier(names.size());
        visited[start] = true;
        if (frontier.enqueue(start)) result.enqueued++;
        result.found = start == target;
        while (!frontier.isEmpty() && !result.found) {
            int node = frontier.dequeue();
            result.visitOrder.pushBack(node);
            SinglyLinkedList<int>::Node* walk = adjacency[node].headNode();
            while (walk) {
                int next = walk->data;
                if (!visited[next]) {
                    visited[next] = true;
                    parent[next] = node;
                    if (next == target) {
                        result.found = true;
                        break;
                    }
                    if (frontier.enqueue(next)) result.enqueued++;
                    else result.overflowed = true;
                }
                walk = walk->next;
            }
        }
        if (!result.found) return result;
        DynamicArray<int> reversed;
        for (int at = target; at != -1; at = parent[at]) reversed.pushBack(at);
        for (int i = reversed.size() - 1; i >= 0; i--) result.path.pushBack(reversed[i]);
        return result;
    }

    DynamicArray<int> bfsShortestPath(int start, int target) const {
        return bfsTrace(start, target).path;
    }
};

#endif
