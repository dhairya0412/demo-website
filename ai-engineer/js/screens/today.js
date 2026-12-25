import { h, link, p } from "../dom.js";
import { getInterview, getQuestions, getUnits } from "../content.js";
import { getState } from "../store.js";
import { dueToday, streak, weakLessons, today as todayText } from "../schedule.js";
import { nextAction } from "../progress.js";

export async function today() {
  const units = await getUnits();
  const known = new Set([...(await getQuestions()).keys(), ...(await getInterview()).map((q) => q.id)]);
  const state = getState();
  const next = nextAction(units);
  const titles = Object.fromEntries(units.flatMap((u) => u.lessons.map((l) => [l.id, l.title])));
  const days = streak(state.days);
  const due = dueToday(state.questions).filter((id) => known.has(id)).length;
  const planned = Object.keys(state.questions).length;
  const weak = weakLessons(state.questions).filter((w) => titles[w.lesson]);
  const studied = state.days.includes(todayText());
  const fresh = !Object.keys(state.lessons).length && !state.tests.length;
  const calls = state.jobs.filter((j) => j.followUp && j.followUp <= todayText() && !["Offer", "Rejected"].includes(j.status));

  return [
    h("h1", {}, "Today"),
    h("section", { class: "start" },
      h("p", { class: "lead" }, next.text),
      link(next.href, fresh ? "Start lesson 1.1" : next.label, "button big"),
      fresh && h("p", { class: "gap" }, "Do you know some Python already? ", link("#/tests", "Take the placement test"), " to skip lessons.")),
    h("div", { class: "facts" },
      h("section", {},
        h("h2", {}, "Reviews due today"),
        h("p", { class: "figure" }, String(due)),
        due ? link("#/review", "Start review", "button") : p(planned ? "Nothing is due today." : "Finish a quiz. Its questions come back here the next day.")),
      h("section", {},
        h("h2", {}, "Weak topics"),
        weak.length
          ? h("ul", { class: "plain" }, weak.map((w) => h("li", {},
              link(`#/lesson/${w.lesson}`, titles[w.lesson]), ` ${w.wrong} of ${w.total} not right first time`)))
          : p(planned ? "No weak topics right now." : "A topic shows here when you miss 2 or more of its questions.")),
      h("section", {},
        h("h2", {}, "Study streak"),
        h("p", { class: "figure" }, `${days} ${days === 1 ? "day" : "days"}`),
        p(studied ? "You studied today." : days ? "Finish one lesson step or review today to keep it." : "Finish one lesson step to start it."))),
    calls.length > 0 && h("section", { class: "gap" }, h("h2", {}, "Job follow-ups due"),
      h("ul", {}, calls.map((j) => h("li", {}, `${j.company}: ${j.role}`))), link("#/career/jobs", "Open the job tracker")),
  ].filter(Boolean);
}
