// Questions about progress that more than one screen asks.
import { getState, peekLesson } from "./store.js";

export const isDone = (id) => Boolean(peekLesson(id).doneOn);
export const isStarted = (id) => Boolean(getState().lessons[id]);
export const doneCount = (unit) => unit.lessons.filter((l) => isDone(l.id)).length;

// A unit opens when the test before it is passed. Tests arrive in Phase 2,
// so for now only Unit 1 can be open.
export const isOpen = (unit) => unit.id === 1;

// The lesson for the Continue button: a started one first, then the next new one.
export function nextLesson(units) {
  const open = units.filter((u) => u.file && isOpen(u)).flatMap((u) => u.lessons);
  return open.find((l) => isStarted(l.id) && !isDone(l.id)) ?? open.find((l) => !isDone(l.id)) ?? null;
}
