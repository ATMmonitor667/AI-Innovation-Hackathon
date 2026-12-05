/* Python sandbox (M5.1): Pyodide in a web worker. Student code runs here, never on the app server.
 * The page enforces the time limit by terminating this worker (see src/lib/sandbox/python-runner.ts).
 * Messages in:  { id, scriptUrl, fn, args }   (loads scriptUrl once, then calls fn(*args))
 * Messages out: { type: "ready" } | { type: "load-error", error } | { id, ok, result | error }
 */
const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/";

let pyodide = null;
const loaded = new Set();

const ready = (async () => {
  try {
    importScripts(PYODIDE_URL + "pyodide.js");
    pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
    postMessage({ type: "ready" });
  } catch (err) {
    postMessage({ type: "load-error", error: String((err && err.message) || err) });
  }
})();

onmessage = async (event) => {
  const { id, scriptUrl, fn, args } = event.data;
  await ready;
  if (!pyodide) return postMessage({ id, ok: false, error: "Python didn't load." });
  try {
    if (!loaded.has(scriptUrl)) {
      const source = await (await fetch(scriptUrl)).text();
      pyodide.runPython(source);
      loaded.add(scriptUrl);
    }
    const f = pyodide.globals.get(fn);
    const result = f(...args);
    postMessage({ id, ok: true, result: String(result) });
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
