import { button, h, link, p } from "../dom.js";
import { getInterview, getQuestions } from "../content.js";
import { interviewCard } from "../interview.js";
import { askOnce, rightAnswer } from "../questions.js";
import { addDays, dueToday, reviewAnswer, today } from "../schedule.js";
import { getState, markStudied, save } from "../store.js";

export async function review() {
  const lessons = await getQuestions();
  const interview = new Map((await getInterview()).map((q) => [q.id, q]));
  const known = (id) => lessons.has(id) || interview.has(id);
  const records = getState().questions;
  const queue = dueToday(records).filter(known).sort((a, b) => records[a].due.localeCompare(records[b].due));
  const box = h("div", {});
  let at = 0;
  let right = 0;

  const focusTitle = () => {
    const title = box.querySelector("h2");
    title.tabIndex = -1;
    title.focus();
  };

  function empty() {
    const dates = Object.keys(getState().questions).filter(known).map((id) => getState().questions[id].due).sort();
    if (!dates.length) {
      return [h("h2", {}, "Nothing to review yet"), p("Finish a quiz in a lesson. Its questions come back here the next day."), link("#/learn", "Go to Learn", "button")];
    }
    const next = dates.filter((d) => d === dates[0]).length;
    return [h("h2", {}, "Nothing is due today"),
      p(`Next review: ${dates[0] === addDays(today(), 1) ? "tomorrow" : dates[0]}, ${next} ${next === 1 ? "question" : "questions"}.`),
      link("#/today", "Go to Today", "button")];
  }

  function draw() {
    if (at === queue.length) {
      box.replaceChildren(h("h2", {}, "Review done"),
        p(`${right} of ${queue.length} right. Questions you missed come back tomorrow.`), link("#/today", "Go to Today", "button"));
      return;
    }
    const id = queue[at];
    const after = h("div", { class: "feedback", role: "status" });
    const settle = (ok) => {
      reviewAnswer(getState().questions, id, ok);
      save();
      markStudied();
      if (ok) right += 1;
      at += 1;
      const next = button(at === queue.length ? "Finish" : "Next question", () => { draw(); focusTitle(); });
      return { next, when: p(`It comes back on ${getState().questions[id].due}.`, "muted") };
    };
    const title = h("h2", {}, `Question ${at + 1} of ${queue.length}`);

    if (interview.has(id)) {
      const q = interview.get(id);
      const card = interviewCard(q, (rating) => {
        const { next, when } = settle(rating === "strong");
        after.replaceChildren(when, next);
        next.focus();
      });
      box.replaceChildren(title, p(`Interview: ${q.topic}`, "muted"), p(q.question, "lead"), card, after);
      return;
    }
    const { q, lesson } = lessons.get(id);
    const card = askOnce(q, "Check answer", (answer, ok) => {
      const { next, when } = settle(ok);
      after.replaceChildren(
        h("p", { class: "label" }, ok ? "Right" : "Not right"),
        ...(ok ? [] : [p("The right answer is:"), rightAnswer(q)]),
        p(q.explain), when,
        ...(ok ? [] : [h("p", {}, "Read it again: ", link(`#/lesson/${lesson.id}`, `${lesson.id} ${lesson.title}`))]),
        next);
      next.focus();
    });
    box.replaceChildren(title, p(`${lesson.id} ${lesson.title}`, "muted"), card, after);
  }

  if (queue.length) draw();
  else box.append(...empty());
  return [h("h1", {}, "Review"), p("Old questions come back after 1, 3, 7, 14 and 30 days. You get one try. A wrong answer comes back the next day."), box];
}
