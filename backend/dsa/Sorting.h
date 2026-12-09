#ifndef STACKBREAKER_SORTING_H
#define STACKBREAKER_SORTING_H

#include <chrono>
#include "DynamicArray.h"

using namespace std;

struct SortStats {
    long long comparisons = 0;
    long long swaps = 0;
    double durationMs = 0.0;
    DynamicArray<int> midSplits;
};

struct AscendingOrder {
    template <typename T>
    bool operator()(const T& a, const T& b) const { return a < b; }
};

inline double elapsedMs(chrono::steady_clock::time_point start) {
    chrono::duration<double, milli> span = chrono::steady_clock::now() - start;
    return span.count();
}

template <typename T, typename Compare>
SortStats bubbleSort(DynamicArray<T>& arr, Compare before) {
    SortStats stats;
    auto start = chrono::steady_clock::now();
    int n = arr.size();
    for (int pass = 0; pass < n - 1; pass++) {
        bool swapped = false;
        for (int i = 0; i < n - 1 - pass; i++) {
            stats.comparisons++;
            if (before(arr[i + 1], arr[i])) {
                arr.swap(i, i + 1);
                stats.swaps++;
                swapped = true;
            }
        }
        if (!swapped) break;
    }
    stats.durationMs = elapsedMs(start);
    return stats;
}

template <typename T, typename Compare>
SortStats insertionSort(DynamicArray<T>& arr, Compare before) {
    SortStats stats;
    auto start = chrono::steady_clock::now();
    int n = arr.size();
    for (int i = 1; i < n; i++) {
        T key = arr[i];
        int j = i - 1;
        while (j >= 0) {
            stats.comparisons++;
            if (!before(key, arr[j])) break;
            arr[j + 1] = arr[j];
            stats.swaps++;
            j--;
        }
        arr[j + 1] = key;
    }
    stats.durationMs = elapsedMs(start);
    return stats;
}

template <typename T, typename Compare>
SortStats selectionSort(DynamicArray<T>& arr, Compare before) {
    SortStats stats;
    auto start = chrono::steady_clock::now();
    int n = arr.size();
    for (int i = 0; i < n - 1; i++) {
        int best = i;
        for (int j = i + 1; j < n; j++) {
            stats.comparisons++;
            if (before(arr[j], arr[best])) best = j;
        }
        if (best != i) {
            arr.swap(i, best);
            stats.swaps++;
        }
    }
    stats.durationMs = elapsedMs(start);
    return stats;
}

template <typename T, typename Compare>
void mergeRange(DynamicArray<T>& arr, T* buffer, int left, int right, Compare& before, SortStats& stats) {
    if (left >= right) return;
    int mid = left + (right - left) / 2;
    stats.midSplits.pushBack(mid);
    mergeRange(arr, buffer, left, mid, before, stats);
    mergeRange(arr, buffer, mid + 1, right, before, stats);
    int i = left;
    int j = mid + 1;
    int k = left;
    while (i <= mid && j <= right) {
        stats.comparisons++;
        if (before(arr[j], arr[i])) {
            buffer[k] = arr[j];
            j++;
        } else {
            buffer[k] = arr[i];
            i++;
        }
        k++;
    }
    while (i <= mid) {
        buffer[k] = arr[i];
        i++;
        k++;
    }
    while (j <= right) {
        buffer[k] = arr[j];
        j++;
        k++;
    }
    for (int p = left; p <= right; p++) {
        arr[p] = buffer[p];
        stats.swaps++;
    }
}

template <typename T, typename Compare>
SortStats mergeSort(DynamicArray<T>& arr, Compare before) {
    SortStats stats;
    auto start = chrono::steady_clock::now();
    int n = arr.size();
    if (n > 1) {
        T* buffer = new T[n];
        mergeRange(arr, buffer, 0, n - 1, before, stats);
        delete[] buffer;
    }
    stats.durationMs = elapsedMs(start);
    return stats;
}

template <typename T, typename Compare>
int partitionRange(DynamicArray<T>& arr, int low, int high, Compare& before, SortStats& stats) {
    int mid = low + (high - low) / 2;
    arr.swap(mid, high);
    stats.swaps++;
    T pivot = arr[high];
    int store = low;
    for (int i = low; i < high; i++) {
        stats.comparisons++;
        if (before(arr[i], pivot)) {
            if (i != store) {
                arr.swap(i, store);
                stats.swaps++;
            }
            store++;
        }
    }
    if (store != high) {
        arr.swap(store, high);
        stats.swaps++;
    }
    return store;
}

template <typename T, typename Compare>
void quickRange(DynamicArray<T>& arr, int low, int high, Compare& before, SortStats& stats) {
    while (low < high) {
        int p = partitionRange(arr, low, high, before, stats);
        if (p - low < high - p) {
            quickRange(arr, low, p - 1, before, stats);
            low = p + 1;
        } else {
            quickRange(arr, p + 1, high, before, stats);
            high = p - 1;
        }
    }
}

template <typename T, typename Compare>
SortStats quickSort(DynamicArray<T>& arr, Compare before) {
    SortStats stats;
    auto start = chrono::steady_clock::now();
    if (arr.size() > 1) quickRange(arr, 0, arr.size() - 1, before, stats);
    stats.durationMs = elapsedMs(start);
    return stats;
}

template <typename T>
SortStats bubbleSort(DynamicArray<T>& arr) { return bubbleSort(arr, AscendingOrder()); }

template <typename T>
SortStats insertionSort(DynamicArray<T>& arr) { return insertionSort(arr, AscendingOrder()); }

template <typename T>
SortStats selectionSort(DynamicArray<T>& arr) { return selectionSort(arr, AscendingOrder()); }

template <typename T>
SortStats mergeSort(DynamicArray<T>& arr) { return mergeSort(arr, AscendingOrder()); }

template <typename T>
SortStats quickSort(DynamicArray<T>& arr) { return quickSort(arr, AscendingOrder()); }

#endif
