// Runs Python away from the page, so a slow program never freezes the screen.
import { loadPyodide } from "../vendor/pyodide/pyodide.mjs";

let handle;

async function start() {
  const base = new URL("../", import.meta.url);
  const [pyodide, response] = await Promise.all([
    loadPyodide({ indexURL: new URL("vendor/pyodide/", base).href }),
    fetch(new URL("py/harness.py", base), { cache: "no-cache" }),
  ]);
  if (!response.ok) throw new Error("py/harness.py was not found");
  pyodide.FS.writeFile("/home/pyodide/harness.py", await response.text());
  handle = pyodide.pyimport("harness").handle;
}

const started = start().then(
  () => postMessage({ type: "ready" }),
  (error) => postMessage({ type: "failed", message: String(error.message || error) }),
);

onmessage = async ({ data }) => {
  await started;
  try {
    postMessage({ type: "result", id: data.id, result: JSON.parse(handle(JSON.stringify(data.job))) });
  } catch (error) {
    // Python itself broke, for example from very deep recursion.
    postMessage({ type: "crashed", id: data.id, message: String(error.message || error) });
  }
};
