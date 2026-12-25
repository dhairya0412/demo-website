// The "Write it" step: blank editor, hidden tests, solution after 2 real tries.
import { button, h, p } from "./dom.js";
import { text } from "./content.js";
import { createEditor } from "./editor.js";
import { codeBlock, errorBox, showResult, withStatus } from "./parts.js";
import { runCode, runTests } from "./runner.js";
import { plan, today } from "./schedule.js";
import { changeLesson, getState, markStudied, peekLesson } from "./store.js";

const NEEDED = 2;

// Code without comments, blank lines and extra spaces.
const core = (code) => code.split("\n").map((r) => r.replace(/^\s*#.*$/, "").replace(/\s+/g, " ").trim()).filter(Boolean);

// A unit project uses the same step: `project` is true and there is no quiz before it.
export function writeStep({ id, lesson, work, nextButton, project = false }) {
  const { task } = lesson;
  const tests = task.tests.map((t) => ({ name: t.name, code: text(t.code) }));
  const result = h("div", { class: "result", role: "status" });
  const solution = h("div", { class: "solution" });
  const done = h("div", {});

  const editor = createEditor({
    code: peekLesson(id).draft || text(task.starter),
    label: "Your code",
    onRun: () => run(),
    onChange: (code) => { work.code = code; changeLesson(id, { draft: code }); },
  });
  work.code = editor.get();
  const checkButton = button("Check my code", () => check());
  const runButton = button("Run", () => run(), "quiet");
  const remember = (code, r) => Object.assign(work, { code, output: r.out, error: r.error?.text ?? "" });

  async function run() {
    if (runButton.disabled) return;
    const code = editor.get();
    const r = await withStatus(result, [runButton, checkButton], () => runCode(code));
    remember(code, r);
    showResult(result, r);
  }

  async function check() {
    const code = editor.get();
    if (!core(code).length) {
      result.replaceChildren(p("The editor is empty. Write your code first."));
      return;
    }
    const r = await withStatus(result, [runButton, checkButton], () => runTests(code, tests));
    remember(code, r);
    const failed = r.results.filter((t) => !t.passed);
    if (!r.error && failed.length) work.error = failed.map((t) => `Failed test: ${t.name}\n${t.message}`).join("\n");
    const passed = !r.error && !failed.length;
    let tryNote = "";
    if (passed) pass();
    else if (r.error?.type !== "LoadError") tryNote = countTry(code);
    result.replaceChildren(...[
      h("p", { class: "label" }, passed ? "All tests passed" : `${r.results.length - failed.length} of ${tests.length} tests passed`),
      r.error && errorBox(r.error),
      !r.error && h("ul", { class: "tests" }, r.results.map((t) => h("li", { class: t.passed ? "pass" : "fail" },
        h("strong", {}, t.passed ? "Pass" : "Fail"), h("span", {}, t.name), !t.passed && h("p", {}, t.message)))),
      tryNote && p(tryNote, "muted"),
    ].filter(Boolean));
    showSolution();
  }

  // A real try has 2 or more lines of code and differs from the last try.
  function countTry(code) {
    const saved = peekLesson(id);
    if (saved.codePassed || saved.tries >= NEEDED) return "";
    const lines = core(code);
    const mark = lines.join("\n");
    if (lines.length < 2) return "This did not count as a try. Write at least 2 lines of code.";
    if (mark === saved.lastTry || mark === core(text(task.starter)).join("\n")) return "This did not count as a new try. Change your code first.";
    changeLesson(id, { tries: saved.tries + 1, lastTry: mark });
    markStudied();
    return "";
  }

  function pass() {
    const saved = peekLesson(id);
    if (!saved.doneOn && saved.quizPassed) {
      for (const q of lesson.questions) if (q.use === "reserve") plan(getState().questions, q.id, id);
    }
    changeLesson(id, { codePassed: true, doneOn: saved.doneOn || (saved.quizPassed || project ? today() : "") });
    markStudied();
    showDone();
  }

  function showDone() {
    done.replaceChildren(...(peekLesson(id).codePassed
      ? [h("p", { class: "lead" }, project ? "You passed this project." : "You passed this task."), h("div", { class: "row" }, nextButton())] : []));
  }

  function openSolution(open) {
    changeLesson(id, open ? { solutionOpen: true, solutionSeen: true } : { solutionOpen: false });
    if (!open) {
      editor.set(text(task.starter));
      result.replaceChildren();
    }
    showSolution();
    if (open) solution.querySelector("button").focus();
    else editor.focus();
  }

  function showSolution() {
    const { codePassed, tries, solutionOpen } = peekLesson(id);
    const solutionCode = codeBlock(text(task.solution));
    workArea.hidden = solutionOpen && !codePassed;
    if (codePassed) {
      solution.replaceChildren(h("details", {}, h("summary", {}, "Compare with our solution"), solutionCode));
    } else if (solutionOpen) {
      solution.replaceChildren(h("h3", {}, "Solution"),
        p(`Read each line. Then close it and write the code yourself. ${project ? "Your code will be cleared" : "The editor will be empty"}. The ${project ? "project" : "lesson"} counts only when your own code passes.`),
        solutionCode, button("Close it and write my own", () => openSolution(false)));
    } else if (tries >= NEEDED) {
      solution.replaceChildren(button("Show the solution", () => openSolution(true), "quiet"),
        p("If you open it, your code is cleared and you write it again from memory.", "muted"));
    } else {
      solution.replaceChildren(p(`The solution unlocks after ${NEEDED} real tries. You have made ${tries}.`, "muted"));
    }
  }

  const workArea = h("div", {}, editor.dom, h("div", { class: "row" }, checkButton, runButton),
    p("Tab adds spaces. To leave the editor by keyboard, press Escape, then Tab.", "muted"), result);
  showSolution();
  showDone();

  return h("div", {},
    !project && h("h2", {}, "Write it"),
    ...task.prompt.map((row) => p(row, "task-line")),
    workArea, done, solution);
}
