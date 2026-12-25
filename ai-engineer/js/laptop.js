// "Do it on your laptop": exact steps, then the learner pastes the output or a GitHub link.
import { button, h, p, rich } from "./dom.js";
import { changeLesson, completeLesson, markStudied, peekLesson } from "./store.js";

// Common shapes of API keys and tokens. They must never be saved in the browser.
const SECRET = /\b(sk-[\w-]{16,}|gsk_\w{16,}|AIza[\w-]{20,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|hf_\w{20,}|AKIA[A-Z0-9]{16})/;

export function laptopTask({ id, lesson, onDone }) {
  const { steps, report } = lesson.laptop;
  const saved = peekLesson(id).laptop;
  const field = h("textarea", { id: "laptop-report", rows: "5", class: "typed", spellcheck: "false" });
  field.value = saved;
  const status = h("p", { role: "status" });
  const store = button(saved ? "Save again" : "Save my result", () => {
    const text = field.value.trim();
    if (text.length < 10) {
      status.textContent = "Paste your output or a GitHub link first.";
      return;
    }
    if (SECRET.test(text)) {
      status.textContent = "Not saved. This looks like it has an API key or token in it. Remove it first.";
      return;
    }
    changeLesson(id, { laptop: text.slice(0, 5000) });
    completeLesson(id, lesson);
    markStudied();
    if (saved) status.textContent = "Saved.";
    else onDone();
  });
  return h("section", { class: "laptop" },
    h("h3", {}, "Do it on your laptop"),
    h("ol", {}, steps.map((step) => h("li", {}, rich(step.text), step.command && h("pre", { tabindex: "0" }, step.command)))),
    h("label", { for: "laptop-report" }, report), field,
    p("Self-reported. The app cannot check this. Do not paste passwords or API keys.", "muted"),
    h("div", { class: "row" }, store), status);
}
