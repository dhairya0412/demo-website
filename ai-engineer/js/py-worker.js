// Runs Python away from the page, so a slow program never freezes the screen.
import { loadPyodide } from "../vendor/pyodide/pyodide.mjs";

// Lesson modules. validate.py uses the same files.
const FILES = ["harness.py", "fake_web.py", "fake_llm.py"];

let handle;
let python;
let hasPydantic = false;

async function start() {
  const base = new URL("../", import.meta.url);
  const [pyodide, ...sources] = await Promise.all([
    loadPyodide({ indexURL: new URL("vendor/pyodide/", base).href }),
    ...FILES.map(async (name) => {
      const response = await fetch(new URL(`py/${name}`, base), { cache: "no-cache" });
      if (!response.ok) throw new Error(`py/${name} was not found`);
      return response.text();
    }),
  ]);
  FILES.forEach((name, i) => pyodide.FS.writeFile(`/home/pyodide/${name}`, sources[i]));
  python = pyodide;
  handle = pyodide.pyimport("harness").handle;
}

// Pydantic is 2 MB, so it is loaded only for code that uses it.
async function loadPackages(job) {
  if (hasPydantic || !JSON.stringify(job).includes("pydantic")) return;
  await python.loadPackage("pydantic", { messageCallback: () => {} });
  try {
    python.pyimport("pydantic").destroy();
  } catch {
    throw new Error("A file is missing or the connection stopped.");
  }
  hasPydantic = true;
}

const started = start().then(
  () => postMessage({ type: "ready" }),
  (error) => postMessage({ type: "failed", message: String(error.message || error) }),
);

onmessage = async ({ data }) => {
  await started;
  try {
    await loadPackages(data.job);
  } catch (error) {
    postMessage({ type: "no-package", id: data.id, message: String(error.message || error) });
    return;
  }
  postMessage({ type: "running", id: data.id });
  try {
    postMessage({ type: "result", id: data.id, result: JSON.parse(handle(JSON.stringify(data.job))) });
  } catch (error) {
    // Python itself broke, for example from very deep recursion.
    postMessage({ type: "crashed", id: data.id, message: String(error.message || error) });
  }
};
