import { h, link, p, progressBar } from "../dom.js";
import { getUnits } from "../content.js";
import { peekLesson } from "../store.js";
import { doneCount, isDone, isOpen, isStarted, lessonsDone, nextAction, passedOn } from "../progress.js";

export async function learn() {
  const units = await getUnits();
  const next = nextAction(units).lesson;
  const lessonState = (id) => (peekLesson(id).doneOn ? "Done" : peekLesson(id).skipped ? "Skipped" : isStarted(id) ? "Started" : id === next?.id ? "Next" : "");
  return [
    h("h1", {}, "Learn"),
    h("p", {}, "8 units. Pass the test of one unit to open the next. To skip lessons you know, take the ", link("#/tests", "placement test"), "."),
    h("ol", { class: "units" }, units.map((unit) => {
      const unlocked = isOpen(unit);
      const open = Boolean(unlocked && unit.file);
      const done = doneCount(unit);
      return h("li", {},
        h("details", { open: open && !passedOn(`unit-${unit.id}`) },
          h("summary", {},
            h("span", { class: "unit-name" }, `Unit ${unit.id}: ${unit.title}`),
            h("span", { class: "muted" }, open ? `${done} of ${unit.lessons.length} lessons done` : unlocked ? "Not written yet" : "Locked"),
            open && progressBar(done, unit.lessons.length, `Unit ${unit.id} progress`)),
          !open && p(unlocked ? "You opened this unit. Its lessons are not written yet." : `Pass the Unit ${unit.id - 1} test to open this unit.`, "muted"),
          h("ol", { class: "lessons" }, unit.lessons.map((l) => h("li", {},
            h("span", { class: "number" }, l.id),
            open && !l.todo ? link(`#/lesson/${l.id}`, l.title) : h("span", {}, l.title),
            open && h("span", { class: "muted" }, l.todo ? "Not written yet" : lessonState(l.id))))),
          open && lessonsDone(unit) && h("p", {}, link("#/tests", passedOn(`unit-${unit.id}`) ? "Unit test passed. Open Tests" : `Take the Unit ${unit.id} test`))));
    })),
  ];
}
