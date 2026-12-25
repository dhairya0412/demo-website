// Page side of the Python runner. Stops any program after 10 seconds.
const LIMIT_MS = 10000;

let worker = null;
let ready = null;
let nextId = 1;
let queue = Promise.resolve();
let current = null;

function stop() {
  worker?.terminate();
  worker = null;
  ready = null;
}

export function warmUp() {
  if (ready) return ready;
  worker = new Worker(new URL("./py-worker.js", import.meta.url), { type: "module" });
  const mine = worker;
  ready = new Promise((resolve, reject) => {
    const fail = (message) => {
      if (worker === mine) stop();
      reject(new Error(message));
      current?.({ type: "crashed", message });
    };
    mine.onmessage = ({ data }) => {
      if (data.type === "ready") resolve();
      else if (data.type === "failed") fail(data.message);
      else current?.(data);
    };
    mine.onerror = (event) => fail(event.message || "The Python worker did not load.");
  });
  ready.catch(() => {});
  return ready;
}

const problem = (type, text, help) => ({ out: "", error: { type, line: null, text, help }, results: [] });

async function runJob(job) {
  try {
    await warmUp();
  } catch (error) {
    return problem("LoadError", `Python did not load. ${error.message}`, "Reload the page and try again.");
  }
  return new Promise((resolve) => {
    const id = nextId++;
    const finish = (value) => {
      clearTimeout(timer);
      current = null;
      resolve(value);
    };
    let timer;
    current = (data) => {
      // The time limit starts with the learner's code, not with loading a package.
      if (data.type === "running" && data.id === id) {
        timer = setTimeout(() => {
          stop();
          warmUp();
          finish(problem("TimeLimit", "Stopped after 10 seconds.", "Your code may have a loop that never ends."));
        }, LIMIT_MS);
      }
      if (data.type === "no-package" && data.id === id) {
        finish(problem("LoadError", `Pydantic did not load. ${data.message}`, "Reload the page and try again."));
      }
      if (data.type === "result" && data.id === id) finish(data.result);
      if (data.type === "crashed") {
        stop();
        finish(problem("Crash", "Python stopped working and was restarted.", "Check for code that calls itself forever."));
      }
    };
    worker.postMessage({ id, job });
  });
}

// One job at a time.
function enqueue(job) {
  const next = queue.then(() => runJob(job));
  queue = next.catch(() => {});
  return next;
}

export const runCode = (code) => enqueue({ type: "run", code });
export const runTests = (code, tests) => enqueue({ type: "tests", code, tests });
