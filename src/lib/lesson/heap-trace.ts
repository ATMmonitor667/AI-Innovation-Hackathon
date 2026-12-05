/**
 * Heapsort, recorded step by step for the heapsort story video. Every array
 * the video shows must appear, in order, in this trace (checked in tests), so
 * the animation can't drift from what heapsort really does.
 */
export interface HeapStep {
  kind: "start" | "swap" | "move-to-end";
  /** The array after this step. */
  array: number[];
  /** Positions 0..heapSize-1 are still the heap; the rest are sorted. */
  heapSize: number;
  /** The two positions that changed places. */
  swapped?: [number, number];
}

export function heapsortTrace(input: readonly number[]): HeapStep[] {
  const a = [...input];
  const steps: HeapStep[] = [{ kind: "start", array: [...a], heapSize: a.length }];
  const swap = (i: number, j: number, kind: HeapStep["kind"], heapSize: number) => {
    [a[i], a[j]] = [a[j], a[i]];
    steps.push({ kind, array: [...a], heapSize, swapped: [i, j] });
  };
  const siftDown = (start: number, size: number) => {
    let i = start;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let big = i;
      if (l < size && a[l] > a[big]) big = l;
      if (r < size && a[r] > a[big]) big = r;
      if (big === i) return;
      swap(i, big, "swap", size);
      i = big;
    }
  };
  for (let i = Math.floor(a.length / 2) - 1; i >= 0; i--) siftDown(i, a.length);
  for (let end = a.length - 1; end > 0; end--) {
    swap(0, end, "move-to-end", end);
    siftDown(0, end);
  }
  return steps;
}

/** True when every parent is at least as big as its children, within the heap part. */
export function isMaxHeap(array: readonly number[], heapSize = array.length): boolean {
  for (let i = 0; i < heapSize; i++) {
    for (const c of [2 * i + 1, 2 * i + 2]) if (c < heapSize && array[c] > array[i]) return false;
  }
  return true;
}
