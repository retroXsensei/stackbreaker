#ifndef STACKBREAKER_ARRAY_STACK_H
#define STACKBREAKER_ARRAY_STACK_H

#include <string>
#include <cmath>
#include <cstdlib>
#include "DynamicArray.h"

using namespace std;

template <typename T>
class ArrayStack {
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
    explicit ArrayStack(int initialCapacity = 8) {
        cap = initialCapacity > 0 ? initialCapacity : 1;
        count = 0;
        data = new T[cap];
    }

    ArrayStack(const ArrayStack& other) {
        cap = other.cap;
        count = other.count;
        data = new T[cap];
        for (int i = 0; i < count; i++) data[i] = other.data[i];
    }

    ArrayStack& operator=(const ArrayStack& other) {
        if (this == &other) return *this;
        T* fresh = new T[other.cap];
        for (int i = 0; i < other.count; i++) fresh[i] = other.data[i];
        delete[] data;
        data = fresh;
        cap = other.cap;
        count = other.count;
        return *this;
    }

    ~ArrayStack() {
        delete[] data;
    }

    void push(const T& value) {
        if (count == cap) grow();
        data[count] = value;
        count++;
    }

    T pop() {
        if (count == 0) return T();
        count--;
        return data[count];
    }

    T peek() const {
        if (count == 0) return T();
        return data[count - 1];
    }

    const T& at(int indexFromBottom) const { return data[indexFromBottom]; }
    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
    void clear() { count = 0; }
};

struct TraceStep {
    string token;
    string action;
    string stackSnapshot;
};

class ExpressionEngine {
public:
    DynamicArray<TraceStep> trace;
    bool valid = true;

    static string formatNumber(double value) {
        double rounded = round(value);
        if (fabs(value - rounded) < 1e-9 && fabs(rounded) < 1e15) {
            return to_string((long long)rounded);
        }
        string text = to_string(value);
        int end = (int)text.size();
        while (end > 0 && text[end - 1] == '0') end--;
        if (end > 0 && text[end - 1] == '.') end--;
        return text.substr(0, end);
    }

    static bool isOperator(const string& token) {
        return token == "+" || token == "-" || token == "*" || token == "/" || token == "^";
    }

    static int precedence(const string& op) {
        if (op == "^") return 3;
        if (op == "*" || op == "/") return 2;
        if (op == "+" || op == "-") return 1;
        return 0;
    }

    static DynamicArray<string> tokenize(const string& expr) {
        DynamicArray<string> tokens;
        int i = 0;
        int n = (int)expr.size();
        while (i < n) {
            char c = expr[i];
            if (c == ' ' || c == '\t') {
                i++;
                continue;
            }
            bool operandChar = (c >= '0' && c <= '9') || c == '.' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
            if (operandChar) {
                int start = i;
                while (i < n) {
                    char d = expr[i];
                    bool more = (d >= '0' && d <= '9') || d == '.' || (d >= 'a' && d <= 'z') || (d >= 'A' && d <= 'Z') || d == '_';
                    if (!more) break;
                    i++;
                }
                tokens.pushBack(expr.substr(start, i - start));
                continue;
            }
            tokens.pushBack(string(1, c));
            i++;
        }
        return tokens;
    }

    string infixToPostfix(const string& expr) {
        trace.clear();
        valid = true;
        DynamicArray<string> tokens = tokenize(expr);
        ArrayStack<string> ops;
        DynamicArray<string> output;
        for (int i = 0; i < tokens.size(); i++) {
            const string& tok = tokens[i];
            if (tok == "(") {
                ops.push(tok);
                record(tok, "push", ops);
            } else if (tok == ")") {
                while (!ops.isEmpty() && ops.peek() != "(") output.pushBack(ops.pop());
                if (ops.isEmpty()) {
                    valid = false;
                    record(tok, "error-unmatched", ops);
                } else {
                    ops.pop();
                    record(tok, "pop-until-paren", ops);
                }
            } else if (isOperator(tok)) {
                while (!ops.isEmpty() && isOperator(ops.peek())) {
                    int top = precedence(ops.peek());
                    int cur = precedence(tok);
                    bool pops = top > cur || (top == cur && tok != "^");
                    if (!pops) break;
                    output.pushBack(ops.pop());
                }
                ops.push(tok);
                record(tok, "push-operator", ops);
            } else {
                output.pushBack(tok);
                record(tok, "output", ops);
            }
        }
        while (!ops.isEmpty()) {
            string top = ops.pop();
            if (top == "(") valid = false;
            else output.pushBack(top);
            record(top, top == "(" ? "error-unmatched" : "flush", ops);
        }
        return join(output);
    }

    string infixToPrefix(const string& expr) {
        trace.clear();
        valid = true;
        DynamicArray<string> tokens = tokenize(expr);
        ArrayStack<string> ops;
        DynamicArray<string> output;
        for (int i = tokens.size() - 1; i >= 0; i--) {
            string tok = tokens[i];
            if (tok == ")") {
                ops.push(tok);
                record(tok, "push", ops);
            } else if (tok == "(") {
                while (!ops.isEmpty() && ops.peek() != ")") output.pushBack(ops.pop());
                if (ops.isEmpty()) {
                    valid = false;
                    record(tok, "error-unmatched", ops);
                } else {
                    ops.pop();
                    record(tok, "pop-until-paren", ops);
                }
            } else if (isOperator(tok)) {
                while (!ops.isEmpty() && isOperator(ops.peek())) {
                    int top = precedence(ops.peek());
                    int cur = precedence(tok);
                    bool pops = top > cur || (top == cur && tok == "^");
                    if (!pops) break;
                    output.pushBack(ops.pop());
                }
                ops.push(tok);
                record(tok, "push-operator", ops);
            } else {
                output.pushBack(tok);
                record(tok, "output", ops);
            }
        }
        while (!ops.isEmpty()) {
            string top = ops.pop();
            if (top == ")") valid = false;
            else output.pushBack(top);
            record(top, top == ")" ? "error-unmatched" : "flush", ops);
        }
        DynamicArray<string> reversed;
        for (int i = output.size() - 1; i >= 0; i--) reversed.pushBack(output[i]);
        return join(reversed);
    }

    double evaluatePostfix(const string& postfix) {
        trace.clear();
        valid = true;
        DynamicArray<string> tokens = tokenize(postfix);
        ArrayStack<double> values;
        for (int i = 0; i < tokens.size(); i++) {
            const string& tok = tokens[i];
            if (isOperator(tok)) {
                if (values.size() < 2) {
                    valid = false;
                    recordValues(tok, "error-underflow", values);
                    return 0.0;
                }
                double right = values.pop();
                double left = values.pop();
                double result = 0.0;
                if (!apply(tok, left, right, result)) {
                    recordValues(tok, "error-divide-by-zero", values);
                    return 0.0;
                }
                values.push(result);
                recordValues(tok, "apply", values);
            } else {
                values.push(atof(tok.c_str()));
                recordValues(tok, "push", values);
            }
        }
        if (values.size() != 1) {
            valid = false;
            recordValues("", "error-leftover", values);
            return 0.0;
        }
        return values.peek();
    }

    double evaluatePrefix(const string& prefix) {
        trace.clear();
        valid = true;
        DynamicArray<string> tokens = tokenize(prefix);
        ArrayStack<double> values;
        for (int i = tokens.size() - 1; i >= 0; i--) {
            const string& tok = tokens[i];
            if (isOperator(tok)) {
                if (values.size() < 2) {
                    valid = false;
                    recordValues(tok, "error-underflow", values);
                    return 0.0;
                }
                double left = values.pop();
                double right = values.pop();
                double result = 0.0;
                if (!apply(tok, left, right, result)) {
                    recordValues(tok, "error-divide-by-zero", values);
                    return 0.0;
                }
                values.push(result);
                recordValues(tok, "apply", values);
            } else {
                values.push(atof(tok.c_str()));
                recordValues(tok, "push", values);
            }
        }
        if (values.size() != 1) {
            valid = false;
            recordValues("", "error-leftover", values);
            return 0.0;
        }
        return values.peek();
    }

private:
    bool apply(const string& op, double left, double right, double& result) {
        if (op == "+") result = left + right;
        else if (op == "-") result = left - right;
        else if (op == "*") result = left * right;
        else if (op == "/") {
            if (fabs(right) < 1e-12) {
                valid = false;
                return false;
            }
            result = left / right;
        } else result = pow(left, right);
        return true;
    }

    static string join(const DynamicArray<string>& parts) {
        string out;
        for (int i = 0; i < parts.size(); i++) {
            if (i > 0) out += " ";
            out += parts[i];
        }
        return out;
    }

    void record(const string& token, const string& action, const ArrayStack<string>& stack) {
        string snap = "[";
        for (int i = 0; i < stack.size(); i++) {
            if (i > 0) snap += ", ";
            snap += stack.at(i);
        }
        snap += "]";
        trace.pushBack(TraceStep{token, action, snap});
    }

    void recordValues(const string& token, const string& action, const ArrayStack<double>& stack) {
        string snap = "[";
        for (int i = 0; i < stack.size(); i++) {
            if (i > 0) snap += ", ";
            snap += formatNumber(stack.at(i));
        }
        snap += "]";
        trace.pushBack(TraceStep{token, action, snap});
    }
};

#endif
