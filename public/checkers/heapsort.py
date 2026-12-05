"""Heapsort checker (P5.1). Runs inside Pyodide in a browser worker, never on the app server.

The student defines sift_down(a, i, n), build_heap(a) and heapsort(a), sorting a in place.
run_checks(source) returns a JSON list of {name, passed, reasonCode, message}, in this order:
  1. rule check (no sorted(), .sort() or heapq)
  2. targeted tests: each fails only on its own known buggy version (tests/fixtures/heapsort)
  3. random tests against a reference sort, and the heap property after build_heap
  4. growth: comparison counts at 1,000, 2,000 and 4,000 items
The tutor talks about the first failing test, so the targeted tests come first.
"""
import ast
import json
import math
import random
import sys


class _Budget(Exception):
    pass


class Counted:
    """A value that counts comparisons, and stops the run if a budget is exceeded."""

    __slots__ = ("v",)
    count = 0
    budget = None

    def __init__(self, v):
        self.v = v

    def _tick(self):
        Counted.count += 1
        if Counted.budget is not None and Counted.count > Counted.budget:
            raise _Budget()

    def __lt__(self, o):
        self._tick()
        return self.v < o.v

    def __le__(self, o):
        self._tick()
        return self.v <= o.v

    def __gt__(self, o):
        self._tick()
        return self.v > o.v

    def __ge__(self, o):
        self._tick()
        return self.v >= o.v

    def __eq__(self, o):
        return isinstance(o, Counted) and self.v == o.v

    def __hash__(self):
        return hash(self.v)


def _ref_sift_down(a, i, n):
    while True:
        left, right, largest = 2 * i + 1, 2 * i + 2, i
        if left < n and a[left] > a[largest]:
            largest = left
        if right < n and a[right] > a[largest]:
            largest = right
        if largest == i:
            return
        a[i], a[largest] = a[largest], a[i]
        i = largest


def _ref_build_heap(a):
    for i in range(len(a) // 2 - 1, -1, -1):
        _ref_sift_down(a, i, len(a))


def _is_heap(a, n=None):
    n = len(a) if n is None else n
    return all(not (a[(k - 1) // 2] < a[k]) for k in range(1, n))


def _rule_check(source):
    tree = ast.parse(source)
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and node.id == "sorted":
            return "uses sorted()"
        if isinstance(node, ast.Attribute) and node.attr in ("sort", "heapify", "heappush", "heappop"):
            return "uses ." + node.attr + "()"
        if isinstance(node, ast.Import) and any(alias.name == "heapq" for alias in node.names):
            return "imports heapq"
        if isinstance(node, ast.ImportFrom) and node.module == "heapq":
            return "imports from heapq"
    return None


def _load(source):
    ns = {"__name__": "student"}
    exec(compile(source, "student.py", "exec"), ns)
    missing = [f for f in ("sift_down", "build_heap", "heapsort") if not callable(ns.get(f))]
    return ns, missing


def _fresh(source):
    return _load(source)[0]


def _outcome(name, passed, message="", reason=None):
    out = {"name": name, "passed": bool(passed), "message": "" if passed else message}
    if reason and not passed:
        out["reasonCode"] = reason
    return out


def _safe(name, reason, fn):
    try:
        passed, message = fn()
        return _outcome(name, passed, message, reason)
    except _Budget:
        return _outcome(name, False, "used far more comparisons than n log n allows, so it stopped early: is this a heap sort?", reason)
    except Exception as e:  # the student's code raised
        return _outcome(name, False, "raised " + type(e).__name__ + ": " + str(e), reason)


# ---------- targeted tests (inputs found by searching against the buggy versions) ----------

def _t_child_index(source):
    def run():
        a = [1, 9, 5]
        _fresh(source)["sift_down"](a, 0, 3)
        return a == [9, 1, 5], "sift_down([1, 9, 5], 0, 3) gave " + str(a) + ": check which indexes are the children of a node"
    return run


def _t_left_only(source):
    def run():
        a = [4, 6]
        _fresh(source)["sift_down"](a, 0, 2)
        return a == [6, 4], "A node with only a left child wasn't moved down: sift_down([4, 6], 0, 2) gave " + str(a)
    return run


def _t_sift_stops_early(source):
    def run():
        a = [5, 8, 3, 7, 4]
        _fresh(source)["build_heap"](a)
        ok = _is_heap(a) and sorted(a) == [3, 4, 5, 7, 8]
        return ok, "After build_heap([5, 8, 3, 7, 4]) a parent is smaller than its child: " + str(a) + ". Does sift-down keep going after a swap?"
    return run


def _t_build_start(source):
    def run():
        a = [2, 5, 1]
        _fresh(source)["build_heap"](a)
        ok = _is_heap(a) and sorted(a) == [1, 2, 5]
        return ok, "build_heap([2, 5, 1]) gave " + str(a) + ", which isn't a max-heap: which index should building start from?"
    return run


def _t_boundary(source):
    def run():
        ns = _fresh(source)
        calls = []

        def spy(a, i, n):
            calls.append((i, n))
            _ref_sift_down(a, i, n)

        ns["sift_down"] = spy
        ns["build_heap"] = _ref_build_heap  # isolate the extraction loop
        a = [3, 1, 4, 1, 5, 9, 2, 6]
        ns["heapsort"](a)
        too_big = [n for (i, n) in calls if i == 0 and n >= len(a)]
        bad = [n for (i, n) in calls if i == 0 and n < len(a)]
        expected = list(range(len(a) - 1, 0, -1))
        ok = not too_big and (not bad or bad == expected)
        return ok, "After swapping the max to the end, sift_down was called on " + str((bad or too_big)[:3]) + " items; it should only cover the items still in the heap (" + str(expected[:3]) + "...)"
    return run


def _t_not_in_place(source):
    def run():
        a = [3, 1, 2]
        result = _fresh(source)["heapsort"](a)
        copied = a == [3, 1, 2] and isinstance(result, list) and result == [1, 2, 3]
        return not copied, "heapsort returned a sorted copy but left the input list unchanged: sort it in place"
    return run


# ---------- general tests ----------

def _t_random(source):
    def run():
        rng = random.Random(20260)
        cases = [[], [7], [2, 2], [1, 2, 3], [3, 2, 1]]
        cases += [[rng.randint(-50, 50) for _ in range(rng.randint(0, 40))] for _ in range(300)]
        cases += [[rng.randint(0, 3) for _ in range(rng.randint(2, 30))] for _ in range(100)]
        for case in cases:
            a = list(case)
            _fresh(source)["heapsort"](a)
            if a != sorted(case):
                return False, "Sorting " + str(case[:12]) + ("..." if len(case) > 12 else "") + " gave " + str(a[:12])
        return True, ""
    return run


def _t_heap_after_build(source):
    def run():
        rng = random.Random(7)
        for _ in range(200):
            case = [rng.randint(0, 99) for _ in range(rng.randint(0, 30))]
            a = list(case)
            _fresh(source)["build_heap"](a)
            if sorted(a) != sorted(case) or not _is_heap(a):
                return False, "After build_heap(" + str(case[:10]) + ") some parent is smaller than a child"
        return True, ""
    return run


def _t_growth(source):
    def run():
        rng = random.Random(3)
        counts = []
        for n in (1000, 2000, 4000):
            a = [Counted(rng.random()) for _ in range(n)]
            Counted.count = 0
            Counted.budget = int(4 * n * math.log2(n)) + 100
            try:
                _fresh(source)["heapsort"](a)
            finally:
                Counted.budget = None
            counts.append(Counted.count)
        ratio = counts[2] / max(1, counts[0])
        # n log n: about 4.8 from 1,000 to 4,000; n^2: 16.
        return ratio < 8, "Comparisons grew " + str(round(ratio, 1)) + "x from 1,000 to 4,000 items (" + ", ".join(str(c) for c in counts) + "): that's close to n^2"
    return run


def run_checks(source):
    results = []
    try:
        _, missing = _load(source)
    except Exception as e:
        return json.dumps([_outcome("code runs", False, "raised " + type(e).__name__ + ": " + str(e))])
    if missing:
        return json.dumps([_outcome("defines the functions", False, "missing: " + ", ".join(missing))])

    rule = _rule_check(source)
    results.append(_outcome("no built-in sorting", rule is None, (rule or "") + ": write the heap yourself", "forbidden_builtin"))
    results.append(_safe("child indexes", "heap_child_index", _t_child_index(source)))
    results.append(_safe("node with only a left child", "heap_left_only", _t_left_only(source)))
    results.append(_safe("sift-down keeps going", "heap_sift_stops_early", _t_sift_stops_early(source)))
    results.append(_safe("build-heap start index", "heap_build_start", _t_build_start(source)))
    results.append(_safe("shrinking heap boundary", "heap_boundary_off_by_one", _t_boundary(source)))
    results.append(_safe("sorts in place", "heap_not_in_place", _t_not_in_place(source)))
    results.append(_safe("random arrays", None, _t_random(source)))
    results.append(_safe("heap property after build", None, _t_heap_after_build(source)))
    results.append(_safe("n log n comparisons", "too_slow", _t_growth(source)))
    return json.dumps(results)


# ---------- heap tracer (M5.2): your heap vs. the correct heap ----------

TRACE_INPUT = [4, 10, 3, 5, 1, 8, 7, 2, 9, 6]


class _Traced(list):
    """A list that records a snapshot after every completed change, with the student's line number."""

    def __init__(self, data, log):
        super().__init__(data)
        self._log = log
        self._counts = sorted(data)

    def __setitem__(self, i, v):
        super().__setitem__(i, v)
        if sorted(self) != self._counts:
            return  # halfway through a swap
        frame = sys._getframe(1)
        line = frame.f_lineno if frame.f_code.co_filename == "student.py" else None
        snap = list(self)
        if not self._log or self._log[-1][0] != snap:
            self._log.append((snap, line))


def _trace(sort_fn, data):
    log = [(list(data), None)]
    sort_fn(_Traced(data, log))
    return log


def trace_reference(data=None):
    """Snapshots of a correct heapsort, for the lesson animation."""
    data = list(TRACE_INPUT if data is None else data)

    def ref(a):
        _ref_build_heap(a)
        for end in range(len(a) - 1, 0, -1):
            a[0], a[end] = a[end], a[0]
            _ref_sift_down(a, 0, end)

    return json.dumps([snap for snap, _ in _trace(ref, data)])


def trace_compare(source, data=None):
    """The first step where the student's array differs from a correct heapsort's."""
    data = list(TRACE_INPUT if data is None else data)
    ref = json.loads(trace_reference(data))
    try:
        ns = _fresh(source)
        mine = _trace(ns["heapsort"], data)
    except Exception as e:
        return json.dumps({"error": type(e).__name__ + ": " + str(e)})
    for k in range(max(len(mine), len(ref))):
        a = mine[k][0] if k < len(mine) else None
        b = ref[k] if k < len(ref) else None
        if a != b:
            prev = ref[k - 1] if k > 0 else data
            return json.dumps({"step": k, "previous": prev, "yours": a, "correct": b, "line": mine[k][1] if k < len(mine) else None, "input": data})
    return json.dumps({"step": None, "input": data})


if __name__ == "__main__" and len(sys.argv) > 1:
    print(run_checks(open(sys.argv[1]).read()))
