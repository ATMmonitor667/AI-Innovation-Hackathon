# Known buggy version: too_slow
def sift_down(a, i, n):
    while True:
        left = 2 * i + 1
        right = 2 * i + 2
        largest = i
        if left < n and a[left] > a[largest]:
            largest = left
        if right < n and a[right] > a[largest]:
            largest = right
        if largest == i:
            return
        a[i], a[largest] = a[largest], a[i]
        i = largest


def build_heap(a):
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):
        sift_down(a, i, n)


def heapsort(a):
    # Selection sort: correct but O(n^2).
    n = len(a)
    for end in range(n - 1, 0, -1):
        best = 0
        for j in range(1, end + 1):
            if a[j] > a[best]:
                best = j
        a[best], a[end] = a[end], a[best]
