import { h, link, p, progressBar } from "../dom.js";
import { getUnits } from "../content.js";
import { doneCount, isDone, isOpen, isStarted, nextLesson } from "../progress.js";

export async function learn() {
  const units = await getUnits();
  const next = nextLesson(units);
  return [
    h("h1", {}, "Learn"),
    p("8 units. Pass the test of one unit to open the next. Tests and the placement test come in Phase 2."),
    h("ol", { class: "units" }, units.map((unit) => {
      const open = isOpen(unit) && unit.file;
      const done = doneCount(unit);
      return h("li", {},
        h("details", { open: Boolean(open) },
          h("summary", {},
            h("span", { class: "unit-name" }, `Unit ${unit.id}: ${unit.title}`),
            h("span", { class: "muted" }, open ? `${done} of ${unit.lessons.length} lessons done` : "Locked"),
            open && progressBar(done, unit.lessons.length, `Unit ${unit.id} progress`)),
          !open && p(`Pass the Unit ${unit.id - 1} test to open this unit.`, "muted"),
          h("ol", { class: "lessons" }, unit.lessons.map((l) => h("li", {},
            h("span", { class: "number" }, l.id),
            open ? link(`#/lesson/${l.id}`, l.title) : h("span", {}, l.title),
            open && h("span", { class: "muted" },
              isDone(l.id) ? "Done" : isStarted(l.id) ? "Started" : l.id === next?.id ? "Next" : ""))))));
    })),
  ];
}
