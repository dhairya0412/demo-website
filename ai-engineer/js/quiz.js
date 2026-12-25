// One quiz: 5 questions, one at a time. Wrong answer: hint, then one more try for half a mark.
import { button, h, p, rich } from "./dom.js";
import { text } from "./content.js";
import { codeBlock } from "./parts.js";
import { answerInput, isRight, rightAnswer, shuffled } from "./questions.js";
import { firstAnswer } from "./schedule.js";
import { changeLesson, getState, markStudied, peekLesson, save } from "./store.js";

export const PASS = 4;

export function quizStep({ id, lesson, go, nextButton, setQuestion }) {
  const box = h("div", {});
  const pool = lesson.questions.filter((q) => q.use === "quiz");
  const byId = Object.fromEntries(pool.map((q) => [q.id, q]));
  const total = (marks) => marks.reduce((sum, m) => sum + m, 0);
  const headingFocus = () => {
    const title = box.querySelector("h2");
    title.tabIndex = -1;
    title.focus();
  };

  const begin = () => {
    changeLesson(id, { quiz: { order: shuffled(pool.map((q) => q.id)), marks: [], missed: "" } });
    ask();
  };

  function summary() {
    setQuestion("");
    const { quiz, quizBest, quizPassed } = peekLesson(id);
    const score = total(quiz.marks);
    const passed = score >= PASS;
    box.replaceChildren(
      h("h2", {}, `Quiz score: ${score} out of ${pool.length}`),
      p(passed ? "You passed. Now write code from memory."
        : quizPassed ? `You passed this quiz before. Your best score is ${quizBest}.`
        : `You need ${PASS} to pass. Read the concept again, then take the quiz again.`),
      h("ol", { class: "marks" }, quiz.order.map((qid, i) => h("li", {}, rich(byId[qid].prompt),
        h("span", { class: "muted" }, [" 0 marks", " half a mark", " 1 mark"][quiz.marks[i] * 2])))),
      h("div", { class: "row" },
        quizPassed && nextButton(),
        button("Take the quiz again", () => { begin(); headingFocus(); }, quizPassed ? "quiet" : ""),
        !passed && button("Read the concept again", () => go(1), "quiet")));
  }

  function ask() {
    const { quiz } = peekLesson(id);
    const usable = quiz && quiz.order.length === pool.length && quiz.order.every((qid) => byId[qid]);
    if (!usable) return begin();
    const at = quiz.marks.length;
    if (at >= pool.length) return summary();

    const q = byId[quiz.order[at]];
    const code = q.code && text(q.code);
    setQuestion([q.prompt, code].filter(Boolean).join("\n"));
    const input = answerInput(q);
    const feedback = h("div", { class: "feedback", role: "status" });
    const send = h("button", { type: "submit" }, "Check answer");

    const finish = (mark) => {
      const now = peekLesson(id).quiz;
      const marks = [...now.marks, mark];
      firstAnswer(getState().questions, q.id, id, mark);
      const changes = { quiz: { ...now, marks, missed: "" } };
      if (marks.length === pool.length) {
        const score = total(marks);
        changes.quizBest = Math.max(peekLesson(id).quizBest, score);
        if (score >= PASS) changes.quizPassed = true;
      }
      changeLesson(id, changes);
      markStudied();
      form.querySelectorAll("input, textarea").forEach((field) => (field.disabled = true));
      const next = button(marks.length === pool.length ? "See my score" : "Next question", () => { ask(); headingFocus(); });
      send.remove();
      feedback.replaceChildren(
        h("p", { class: "label" }, mark === 1 ? "Right. 1 mark." : mark ? "Right this time. Half a mark." : "Not right. 0 marks."),
        ...(mark ? [] : [p("The right answer is:"), rightAnswer(q)]),
        p(q.explain), next);
      next.focus();
    };

    const showHint = () => feedback.replaceChildren(
      h("p", { class: "label" }, "Not right yet"), p(`Hint: ${q.hint}`), p("You have one more try, for half a mark."));

    const form = h("form", {
      onsubmit: (event) => {
        event.preventDefault();
        const answer = input.read();
        if (!answer.trim()) {
          feedback.replaceChildren(p(q.options ? "Choose an answer first." : "Type an answer first."));
          return;
        }
        const missed = peekLesson(id).quiz.missed === q.id;
        if (isRight(q, answer)) return finish(missed ? 0.5 : 1);
        if (missed) return finish(0);
        const now = peekLesson(id).quiz;
        changeLesson(id, { quiz: { ...now, missed: q.id } });
        input.rule?.(answer);
        showHint();
      },
    }, input.node, h("div", { class: "row" }, send));

    box.replaceChildren(
      h("h2", {}, `Question ${at + 1} of ${pool.length}`),
      p(q.prompt), ...(code ? [codeBlock(code)] : []), form, feedback);
    if (quiz.missed === q.id) showHint();
  }

  ask();
  save();
  return box;
}
