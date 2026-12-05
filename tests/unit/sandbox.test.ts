import { afterEach, describe, expect, it, vi } from "vitest";
import { PythonRunner, SandboxLoadError, SandboxTimeout } from "@/lib/sandbox/python-runner";

/** A fake worker: replies to calls unless the function is named "loop" (never replies). */
class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  terminated = false;
  constructor(private readonly loads = true) {
    setTimeout(() => this.onmessage?.({ data: loads ? { type: "ready" } : { type: "load-error", error: "offline" } } as MessageEvent), 10);
  }
  postMessage(msg: { id: number; fn: string; args: unknown[] }) {
    if (msg.fn === "loop") return;
    setTimeout(() => this.onmessage?.({ data: { id: msg.id, ok: true, result: `ran ${msg.fn}` } } as MessageEvent), 10);
  }
  terminate() {
    this.terminated = true;
  }
}

describe("Python sandbox runner (M5.1)", () => {
  afterEach(() => vi.useRealTimers());

  it("runs a function and returns its result", async () => {
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker);
    await expect(runner.call("/x.py", "run_checks", ["code"])).resolves.toBe("ran run_checks");
  });

  it("an infinite loop is stopped by terminating the worker, and the next run starts fresh", async () => {
    const workers: FakeWorker[] = [];
    const runner = new PythonRunner(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    });
    await expect(runner.call("/x.py", "loop", [], 50)).rejects.toBeInstanceOf(SandboxTimeout);
    expect(workers[0].terminated).toBe(true);
    await expect(runner.call("/x.py", "run_checks", [])).resolves.toBe("ran run_checks");
    expect(workers).toHaveLength(2);
  });

  it("reports a load failure plainly", async () => {
    const runner = new PythonRunner(() => new FakeWorker(false) as unknown as Worker);
    await expect(runner.call("/x.py", "run_checks", [])).rejects.toBeInstanceOf(SandboxLoadError);
  });
});
