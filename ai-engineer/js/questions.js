// Shows one question and marks the answer. The quiz, Review and Tests all use it.
import { h, p, rich } from "./dom.js";
import { text } from "./content.js";
import { codeBlock, tidy } from "./parts.js";

export function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const loose = (value) => value.replace(/\s+/g, "").replaceAll("'", '"');

export function isRight(question, answer) {
  if (question.type === "predict") return tidy(answer) === tidy(text(question.answer));
  if (question.type === "blank") return [question.answer, ...(question.accept ?? [])].some((a) => loose(a) === loose(answer));
  return answer === String(question.answer);
}

// The input for one question. read() gives the answer, or "" when empty.
export function answerInput(q) {
  if (q.type === "mcq" || q.type === "bug") {
    const node = h("fieldset", {}, h("legend", {}, "Choose one"),
      shuffled(q.options.map((option, i) => [option, i])).map(([option, i]) =>
        h("label", { class: "option" }, h("input", { type: "radio", name: "answer", value: String(i) }), h("span", {}, rich(option)))));
    return { node, read: () => node.querySelector("input:checked")?.value ?? "", rule: (value) => {
      const input = node.querySelector(`input[value="${value}"]`);
      input.checked = false;
      input.disabled = true;
      input.closest("label").classList.add("out");
    } };
  }
  const multi = q.type === "predict";
  const field = h(multi ? "textarea" : "input", {
    id: "answer", rows: multi ? "4" : null, type: multi ? null : "text",
    autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", class: "typed",
  });
  return {
    node: h("div", {}, h("label", { for: "answer" }, multi ? "Type the exact output. Use a new line for each print." : "What goes in the blank?"), field),
    read: () => field.value,
  };
}

export function rightAnswer(q) {
  if (q.type === "predict") return h("pre", { class: "output" }, text(q.answer));
  if (q.type === "blank") return h("pre", { class: "output" }, q.answer);
  return h("p", {}, rich(q.options[q.answer]));
}

export const questionText = (q) => [p(q.prompt), ...(q.code ? [codeBlock(text(q.code))] : [])];

// One question with one try. `onAnswer(answer, right, form)` runs once.
export function askOnce(q, label, onAnswer) {
  const input = answerInput(q);
  const status = h("p", { role: "status" });
  let used = false;
  const form = h("form", {
    onsubmit: (event) => {
      event.preventDefault();
      if (used) return;
      const answer = input.read();
      if (!answer.trim()) {
        status.textContent = q.options ? "Choose an answer first." : "Type an answer first.";
        return;
      }
      used = true;
      status.remove();
      form.querySelectorAll("input, textarea").forEach((field) => (field.disabled = true));
      form.querySelector("button").remove();
      onAnswer(answer, isRight(q, answer));
    },
  }, input.node, h("div", { class: "row" }, h("button", { type: "submit" }, label)), status);
  return h("div", {}, questionText(q), form);
}

// The answer as the learner sees it. Options are stored by position.
export function givenAnswer(q, answer) {
  return q.options ? h("p", {}, rich(q.options[Number(answer)] ?? "")) : h("pre", { class: "output" }, answer);
}
