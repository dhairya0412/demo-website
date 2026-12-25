// Questions about progress that more than one screen asks.
import { getState, peekLesson, safeLink } from "./store.js";

export const isDone = (id) => Boolean(peekLesson(id).doneOn || peekLesson(id).skipped);
export const isStarted = (id) => Boolean(getState().lessons[id]);
export const doneCount = (unit) => unit.lessons.filter((l) => isDone(l.id)).length;
// In curriculum.json, "todo" marks a lesson that is not written yet.
export const written = (unit) => (unit.file ? unit.lessons.filter((l) => !l.todo) : []);
export const lessonsDone = (unit) => Boolean(unit.file) && doneCount(unit) === unit.lessons.length;

export const passedOn = (testId) => getState().tests.find((t) => t.id === testId && t.passed)?.date ?? "";
export const projectOn = (unit) => peekLesson(`project-${unit.id}`).doneOn;

// A unit opens when the test of the unit before it is passed.
export const isOpen = (unit) => unit.id === 1 || Boolean(passedOn(`unit-${unit.id - 1}`));
export const finalOpen = (units) => units.every((u) => u.file && passedOn(`unit-${u.id}`));

// What the Continue button opens.
export function nextAction(units) {
  const open = units.filter((u) => u.file && isOpen(u));
  const lessons = open.flatMap(written);
  const lesson = lessons.find((l) => isStarted(l.id) && !isDone(l.id)) ?? lessons.find((l) => !isDone(l.id));
  if (lesson) {
    return { href: `#/lesson/${lesson.id}`, lesson, label: "Continue",
      text: `${isStarted(lesson.id) ? "You are in" : "Next"}: lesson ${lesson.id}, ${lesson.title}` };
  }
  const test = open.find((u) => lessonsDone(u) && !passedOn(`unit-${u.id}`));
  if (test) return { href: "#/tests", label: `Go to the Unit ${test.id} test`, text: `You finished the lessons in Unit ${test.id}. Now take the test.` };
  const project = open.find((u) => passedOn(`unit-${u.id}`) && !projectOn(u));
  if (project) return { href: `#/tests/project-${project.id}`, label: "Open the mini project", text: `You passed the Unit ${project.id} test. Now build the mini project.` };
  if (finalOpen(units) && !passedOn("final")) return { href: "#/tests", label: "Go to the final assessment", text: "You passed every unit. The final assessment is open." };
  if (passedOn("final")) return { href: "#/career", label: "Go to Career", text: "You finished the course. Now build your portfolio and apply." };
  const waiting = units.find((u) => written(u).length < u.lessons.length);
  const what = written(waiting).length ? `The next lessons in Unit ${waiting.id} are` : `Unit ${waiting.id} is`;
  return { href: "#/career", label: "Go to Career", text: `${what} not written yet. Until then, practise interview questions and do your reviews.` };
}

// Skill levels: 0 not started, 1 lessons passed, 2 built a project, 3 can defend it.
export const LEVELS = ["Not started", "Lessons passed", "Built a project", "Can defend it in an interview"];
const WEIGHT = [0, 0.35, 0.7, 1];

export function skillLevel(skill) {
  const proof = getState().skills[skill.id];
  if (proof && safeLink(proof.link)) return proof.level;
  return skill.lessons.every(isDone) ? 1 : 0;
}

// Levels weighted by demand. All skills at level 1 give exactly 35.
export function readiness(skills) {
  const all = skills.reduce((sum, s) => sum + s.demand, 0);
  return Math.round((skills.reduce((sum, s) => sum + s.demand * WEIGHT[skillLevel(s)], 0) / all) * 100);
}
