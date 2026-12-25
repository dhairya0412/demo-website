// One interview question. The learner writes first. Then the model answer appears.
import { button, h, p } from "./dom.js";
import { addDays, today } from "./schedule.js";
import { getState, markStudied, save } from "./store.js";

const MIN_WORDS = 10;

export function interviewCard(q, onRated) {
  const field = h("textarea", { id: "own-answer", rows: "7" });
  const status = h("p", { role: "status" });
  const model = h("div", {});
  const show = button("Show the model answer", () => {
    const words = field.value.trim().split(/\s+/).filter(Boolean).length;
    if (words < MIN_WORDS) {
      status.textContent = `Write your own answer first. Use at least ${MIN_WORDS} words. You have ${words}.`;
      return;
    }
    status.textContent = "";
    field.readOnly = true;
    show.remove();
    const rate = (rating) => () => {
      getState().interview[q.id] = { answer: field.value.trim().slice(0, 5000), rating, on: today() };
      buttons.remove();
      onRated(rating);
      save();
      markStudied();
    };
    const buttons = h("div", {}, p("Compare the two. Did you say the main points?"),
      h("div", { class: "row" }, button("Yes, mine was strong", rate("strong")), button("No, mine was weak", rate("weak"), "quiet")));
    const title = h("h3", { tabindex: "-1" }, "Model answer");
    model.replaceChildren(title, p(q.answer), buttons);
    title.focus();
  });
  return h("div", {}, h("label", { for: "own-answer" }, "Your answer. Write it as you would say it."), field,
    h("div", { class: "row" }, show), status, model);
}

// A weak answer goes to Review and comes back tomorrow.
export function planWeak(id) {
  getState().questions[id] = { lesson: "interview", due: addDays(today(), 1), box: 0, last: 0 };
}
