/**
 * Runs Python functions in the sandbox worker (M5.1) with a hard time limit
 * on the student's code. Loading Pyodide the first time gets its own, longer
 * limit. On a timeout the worker is terminated (stopping an infinite loop
 * without freezing the tab) and a fresh one starts on the next run.
 */
export const RUN_TIMEOUT_MS = 8000;
export const LOAD_TIMEOUT_MS = 60_000;
const WORKER_URL = "/workers/python-worker.js";

export class SandboxTimeout extends Error {
  constructor() {
    super("Your code ran too long and was stopped. Is there a loop that never ends?");
  }
}

export class SandboxLoadError extends Error {}

type Pending = { resolve: (v: string) => void; reject: (e: Error) => void; timer?: ReturnType<typeof setTimeout> };

export class PythonRunner {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private pending = new Map<number, Pending>();
  private seq = 0;

  constructor(private readonly makeWorker: () => Worker = () => new Worker(WORKER_URL)) {}

  /** Starts loading Python early, e.g. when the editor opens. */
  warmUp(): Promise<void> {
    if (this.ready) return this.ready;
    const worker = this.makeWorker();
    this.worker = worker;
    this.ready = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.reset();
        reject(new SandboxLoadError("Python took too long to load. Check the connection and try again."));
      }, LOAD_TIMEOUT_MS);
      worker.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        if (msg?.type === "ready") {
          clearTimeout(timer);
          resolve();
        } else if (msg?.type === "load-error") {
          clearTimeout(timer);
          this.reset();
          reject(new SandboxLoadError(`Python didn't load: ${msg.error}`));
        } else if (typeof msg?.id === "number") {
          const p = this.pending.get(msg.id);
          if (!p) return;
          clearTimeout(p.timer);
          this.pending.delete(msg.id);
          if (msg.ok) p.resolve(msg.result);
          else p.reject(new Error(msg.error));
        }
      };
    });
    return this.ready;
  }

  async call(scriptUrl: string, fn: string, args: unknown[], timeoutMs = RUN_TIMEOUT_MS): Promise<string> {
    await this.warmUp();
    const worker = this.worker!;
    const id = ++this.seq;
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.reset();
        reject(new SandboxTimeout());
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      worker.postMessage({ id, scriptUrl, fn, args });
    });
  }

  /** Stops the worker; anything still running is cancelled. */
  reset() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(new SandboxTimeout());
    }
    this.pending.clear();
  }
}
