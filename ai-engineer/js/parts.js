// Pieces that several lesson steps share: code blocks, output boxes and the Run area.
import { button, h, p } from "./dom.js";
import { createEditor } from "./editor.js";
import { runCode, warmUp } from "./runner.js";

export function codeBlock(code) {
  return h("pre", { class: "code numbered", tabindex: "0", role: "group", "aria-label": "Code" },
    code.split("\n").map((row) => h("span", { class: "line" }, `${row}\n`)));
}

export const tidy = (text) => text.trim().split("\n").map((row) => row.trimEnd()).join("\n");

export function errorBox(error) {
  return h("div", { class: "problem" },
    h("p", { class: "label" }, "Error"),
    h("pre", {}, error.text),
    error.help && p(error.help));
}

export function showResult(box, result) {
  box.replaceChildren(...[
    (result.out || !result.error) && h("div", {},
      h("p", { class: "label" }, "Output"),
      h("pre", { class: "output" }, result.out || "Your code printed nothing.")),
    result.error && errorBox(result.error),
  ].filter(Boolean));
}

// Shows a waiting text while Python loads or runs.
export async function withStatus(box, buttons, job) {
  const usable = buttons.filter((b) => !b.disabled);
  const focused = document.activeElement;
  usable.forEach((b) => (b.disabled = true));
  box.replaceChildren(p("Python is loading. The first time can take some seconds."));
  let waiting = true;
  warmUp().then(() => waiting && box.replaceChildren(p("Running...")), () => {});
  try {
    return await job();
  } finally {
    waiting = false;
    usable.forEach((b) => (b.disabled = false));
    if (usable.includes(focused) && document.activeElement === document.body) focused.focus();
  }
}

// The example code with Run and Reset. `onRun` gets the result.
export function playground({ code, locked, note, onRun, work }) {
  const output = h("div", { class: "result", role: "status" });
  const run = async () => {
    if (runButton.disabled) return;
    const used = editor.get();
    const result = await withStatus(output, [runButton], () => runCode(used));
    Object.assign(work, { code: used, output: result.out, error: result.error?.text ?? "" });
    showResult(output, result);
    onRun?.(result);
  };
  const editor = createEditor({ code, label: "Example code", readOnly: locked, onRun: run, onChange: (text) => (work.code = text) });
  const runButton = button("Run", run);
  const reset = button("Reset code", () => editor.set(code), "quiet");
  runButton.disabled = locked;
  reset.hidden = locked;
  const hint = h("p", { class: "muted" }, note ?? "");
  work.code = code;
  return {
    node: h("div", { class: "playground" }, editor.dom, h("div", { class: "row" }, runButton, reset), hint, output),
    unlockRun: () => { runButton.disabled = false; hint.textContent = ""; },
    unlockEdit: () => { editor.lock(false); reset.hidden = false; hint.textContent = "Now change the code and run it again."; },
    focusRun: () => runButton.focus(),
  };
}
