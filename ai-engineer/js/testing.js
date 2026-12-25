// Builds and marks the unit tests, the final assessment and the placement test.
import { shuffled } from "./questions.js";
import { firstAnswer, addDays, today } from "./schedule.js";
import { changeLesson, getState, markStudied, save } from "./store.js";
import { isDone } from "./progress.js";

export const UNIT_TEST = { count: 15, older: 5, pass: 12 };
export const FINAL = { count: 40, pass: 32 };

// Takes questions from as many lessons as possible. Reserve questions come first.
export function pick(entries, count) {
  const groups = {};
  for (const entry of shuffled(entries)) (groups[entry.lesson.id] ??= []).push(entry);
  const lists = shuffled(Object.values(groups));
  lists.forEach((list) => list.sort((a, b) => (a.q.use === "quiz") - (b.q.use === "quiz")));
  const chosen = [];
  for (let round = 0; chosen.length < count && lists.some((l) => l[round]); round++) {
    for (const list of lists) if (list[round] && chosen.length < count) chosen.push(list[round]);
  }
  return chosen.map((entry) => entry.q.id);
}

export function unitTest(unit, questions) {
  const all = [...questions.values()];
  const older = pick(all.filter((e) => e.unit.id < unit.id), UNIT_TEST.older);
  const own = pick(all.filter((e) => e.unit.id === unit.id), UNIT_TEST.count - older.length);
  return shuffled([...own, ...older]);
}

export function finalTest(units, questions) {
  const all = [...questions.values()];
  const each = Math.ceil(FINAL.count / units.length);
  return shuffled(units.flatMap((u) => pick(all.filter((e) => e.unit.id === u.id), each))).slice(0, FINAL.count);
}

// Two reserve questions for each lesson that is not done yet, in lesson order.
export function placementTest(unit, questions) {
  const all = [...questions.values()];
  return unit.lessons.filter((l) => !isDone(l.id)).flatMap((l) =>
    shuffled(all.filter((e) => e.lesson.id === l.id && e.q.use === "reserve")).slice(0, 2).map((e) => e.q.id));
}

export function startTest(id, order) {
  getState().active = { id, order, given: [], marks: [], finished: false };
  save();
}

export function answerTest(answer, right, questions) {
  const active = getState().active;
  const id = active.order[active.marks.length];
  active.given.push(answer);
  active.marks.push(right ? 1 : 0);
  if (active.id.startsWith("placement") && !right) {
    // One wrong answer is enough to know that this lesson is needed.
    const lesson = questions.get(id).lesson.id;
    const at = active.marks.length;
    active.order = active.order.filter((other, i) => i < at || questions.get(other).lesson.id !== lesson);
  }
  if (active.marks.length === active.order.length) finishTest(questions);
  save();
  markStudied();
}

export function skippedLessons(active, questions) {
  const right = {};
  active.marks.forEach((mark, i) => {
    const { lesson } = questions.get(active.order[i]);
    right[lesson.id] = (right[lesson.id] ?? 0) + mark;
  });
  return Object.keys(right).filter((id) => right[id] === 2);
}

export function finishTest(questions) {
  const state = getState();
  const active = state.active;
  if (active.finished) return;
  active.finished = true;
  const score = active.marks.reduce((sum, m) => sum + m, 0);
  const total = active.marks.length;
  let passed = null;
  let note = "";
  if (active.id.startsWith("placement")) {
    const skipped = skippedLessons(active, questions);
    note = `${skipped.length} ${skipped.length === 1 ? "lesson" : "lessons"} skipped`;
    for (const id of skipped) changeLesson(id, { skipped: today() });
    // Skipped lessons still come back in reviews, so they are not forgotten.
    active.order.slice(0, total).forEach((id) => {
      const lesson = questions.get(id).lesson.id;
      if (skipped.includes(lesson)) state.questions[id] ??= { lesson, due: addDays(today(), 3), box: 1, last: 1 };
    });
  } else {
    passed = score >= (active.id === "final" ? FINAL.pass : UNIT_TEST.pass);
    active.order.forEach((id, i) => {
      if (!active.marks[i]) firstAnswer(state.questions, id, questions.get(id).lesson.id, 0);
    });
  }
  state.tests.push({ id: active.id, date: today(), score, total, passed, note });
  save();
}

export function dropTest() {
  getState().active = null;
  save();
}

export function testName(id) {
  const [kind, unit] = id.split("-");
  return { unit: `Unit ${unit} test`, placement: `Unit ${unit} placement test`, final: "Final assessment" }[kind] ?? id;
}
