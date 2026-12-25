import { h, link, p } from "../dom.js";
import { getUnits } from "../content.js";
import { getState } from "../store.js";
import { dueToday, streak, weakLessons, today as todayText } from "../schedule.js";
import { isStarted, nextLesson } from "../progress.js";

export async function today() {
  const units = await getUnits();
  const state = getState();
  const next = nextLesson(units);
  const titles = Object.fromEntries(units.flatMap((u) => u.lessons.map((l) => [l.id, l.title])));
  const days = streak(state.days);
  const due = dueToday(state.questions).length;
  const planned = Object.keys(state.questions).length;
  const weak = weakLessons(state.questions).filter((w) => titles[w.lesson]);
  const studied = state.days.includes(todayText());

  const start = next
    ? [
        h("p", { class: "lead" }, `${isStarted(next.id) ? "You are in" : "Next"}: lesson ${next.id}, ${next.title}`),
        link(`#/lesson/${next.id}`, state.days.length || isStarted(next.id) ? "Continue" : "Start lesson 1.1", "button big"),
      ]
    : [
        h("p", { class: "lead" }, "You finished every lesson in Unit 1. The unit test comes in Phase 2."),
        link("#/learn", "Look at your lessons", "button big"),
      ];

  return [
    h("h1", {}, "Today"),
    h("section", { class: "start" }, start),
    h("div", { class: "facts" },
      h("section", {},
        h("h2", {}, "Study streak"),
        h("p", { class: "figure" }, `${days} ${days === 1 ? "day" : "days"}`),
        p(studied ? "You studied today." : days ? "Finish one lesson step today to keep it." : "Finish one lesson step to start it.")),
      h("section", {},
        h("h2", {}, "Reviews due today"),
        h("p", { class: "figure" }, String(due)),
        p(due ? "They are saved for the Review screen, which comes in Phase 2."
          : planned ? "Nothing is due today." : "Finish a quiz. Its questions come back here the next day.")),
      h("section", {},
        h("h2", {}, "Weak topics"),
        weak.length
          ? h("ul", { class: "plain" }, weak.map((w) => h("li", {},
              link(`#/lesson/${w.lesson}`, titles[w.lesson]), ` ${w.wrong} of ${w.total} not right first time`)))
          : p(planned ? "No weak topics right now." : "A topic shows here when you miss 2 or more of its questions.")),
    ),
  ];
}
