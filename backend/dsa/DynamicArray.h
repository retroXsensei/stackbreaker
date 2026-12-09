#ifndef STACKBREAKER_DYNAMIC_ARRAY_H
#define STACKBREAKER_DYNAMIC_ARRAY_H

using namespace std;

template <typename T>
class DynamicArray {
private:
    T* data;
    int count;
    int cap;

    void grow() {
        int newCap = cap * 2;
        T* bigger = new T[newCap];
        for (int i = 0; i < count; i++) bigger[i] = data[i];
        delete[] data;
        data = bigger;
        cap = newCap;
    }

public:
    explicit DynamicArray(int initialCapacity = 4) {
        cap = initialCapacity > 0 ? initialCapacity : 1;
        count = 0;
        data = new T[cap];
    }

    DynamicArray(const DynamicArray& other) {
        cap = other.cap;
        count = other.count;
        data = new T[cap];
        for (int i = 0; i < count; i++) data[i] = other.data[i];
    }

    DynamicArray& operator=(const DynamicArray& other) {
        if (this == &other) return *this;
        T* fresh = new T[other.cap];
        for (int i = 0; i < other.count; i++) fresh[i] = other.data[i];
        delete[] data;
        data = fresh;
        cap = other.cap;
        count = other.count;
        return *this;
    }

    ~DynamicArray() {
        delete[] data;
    }

    void pushBack(const T& value) {
        if (count == cap) grow();
        data[count] = value;
        count++;
    }

    bool removeAt(int index) {
        if (index < 0 || index >= count) return false;
        for (int i = index; i < count - 1; i++) data[i] = data[i + 1];
        count--;
        return true;
    }

    bool swap(int i, int j) {
        if (i < 0 || j < 0 || i >= count || j >= count) return false;
        if (i == j) return true;
        T temp = data[i];
        data[i] = data[j];
        data[j] = temp;
        return true;
    }

    T& operator[](int index) { return data[index]; }
    const T& operator[](int index) const { return data[index]; }

    T& get(int index) { return data[index]; }
    const T& get(int index) const { return data[index]; }

    void set(int index, const T& value) {
        if (index >= 0 && index < count) data[index] = value;
    }

    T& back() { return data[count - 1]; }
    const T& back() const { return data[count - 1]; }

    void popBack() {
        if (count > 0) count--;
    }

    int indexOf(const T& value) const {
        for (int i = 0; i < count; i++) {
            if (data[i] == value) return i;
        }
        return -1;
    }

    int size() const { return count; }
    int capacity() const { return cap; }
    bool isEmpty() const { return count == 0; }
    void clear() { count = 0; }

    template <typename Visitor>
    void traverse(Visitor visit) const {
        for (int i = 0; i < count; i++) visit(data[i]);
    }

    T sum() const {
        T total = T();
        for (int i = 0; i < count; i++) total = total + data[i];
        return total;
    }

    T findMin() const {
        if (count == 0) return T();
        T best = data[0];
        for (int i = 1; i < count; i++) {
            if (data[i] < best) best = data[i];
        }
        return best;
    }

    T findMax() const {
        if (count == 0) return T();
        T best = data[0];
        for (int i = 1; i < count; i++) {
            if (best < data[i]) best = data[i];
        }
        return best;
    }
};

#endif
