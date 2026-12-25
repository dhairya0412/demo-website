// All progress lives here, in localStorage, on this device only.
import { today } from "./schedule.js";

const KEY = "ai-engineer-dashboard";
const VERSION = 1;

const emptyState = () => ({
  app: KEY, version: VERSION, theme: "", days: [], lastExport: "", lessons: {}, questions: {},
});

const emptyLesson = () => ({
  step: 0, maxStep: 0, prediction: "", predictionRight: null,
  quiz: null, quizBest: 0, quizPassed: false,
  draft: "", tries: 0, lastTry: "", solutionSeen: false, solutionOpen: false,
  codePassed: false, doneOn: "",
});

const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[\w.-]{1,30}$/;

// Keep only known fields with the right type. A damaged or edited file cannot break the app.
function clean(raw) {
  if (!isObject(raw) || raw.app !== KEY || raw.version !== VERSION || !isObject(raw.lessons) || !isObject(raw.questions)) {
    throw new Error("This is not a backup file from this dashboard.");
  }
  const state = emptyState();
  if (["light", "dark"].includes(raw.theme)) state.theme = raw.theme;
  if (DAY.test(raw.lastExport)) state.lastExport = raw.lastExport;
  if (Array.isArray(raw.days)) state.days = [...new Set(raw.days.filter((d) => DAY.test(d)))].sort();
  for (const [id, saved] of Object.entries(raw.lessons)) {
    if (!ID.test(id) || !isObject(saved)) continue;
    const lesson = emptyLesson();
    for (const key of Object.keys(lesson)) {
      if (key === "predictionRight") lesson[key] = typeof saved[key] === "boolean" ? saved[key] : null;
      else if (key === "quiz") lesson[key] = cleanQuiz(saved[key]);
      else if (typeof saved[key] === typeof lesson[key]) lesson[key] = saved[key];
    }
    lesson.maxStep = Math.min(6, Math.max(0, Math.trunc(lesson.maxStep) || 0));
    lesson.step = Math.min(lesson.maxStep, Math.max(0, Math.trunc(lesson.step) || 0));
    state.lessons[id] = lesson;
  }
  for (const [id, q] of Object.entries(raw.questions)) {
    if (!ID.test(id) || !isObject(q) || !DAY.test(q.due)) continue;
    state.questions[id] = {
      lesson: String(q.lesson ?? "").slice(0, 30), due: q.due,
      box: Math.min(4, Math.max(0, Math.trunc(q.box) || 0)),
      last: [0, 0.5, 1].includes(q.last) ? q.last : null,
    };
  }
  return state;
}

function cleanQuiz(quiz) {
  if (!isObject(quiz) || !Array.isArray(quiz.order) || !Array.isArray(quiz.marks)) return null;
  if (!quiz.order.every((id) => typeof id === "string") || !quiz.marks.every((m) => [0, 0.5, 1].includes(m))) return null;
  return { order: quiz.order, marks: quiz.marks, missed: typeof quiz.missed === "string" ? quiz.missed : "" };
}

let state = emptyState();
export let loadProblem = "";

function read() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    if (text) state = clean(JSON.parse(text));
  } catch (error) {
    state = emptyState();
    loadProblem = "Your saved progress could not be read. Import a backup on the Backup page.";
    try {
      if (text) localStorage.setItem(`${KEY}-damaged`, text);
    } catch { /* storage is blocked */ }
  }
}
read();

export const getState = () => state;

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    document.dispatchEvent(new CustomEvent("save-failed"));
    return false;
  }
}

// Reading a lesson does not create a record. Changing it does.
export const peekLesson = (id) => state.lessons[id] ?? emptyLesson();

export function changeLesson(id, changes) {
  state.lessons[id] = { ...peekLesson(id), ...changes };
  save();
  return state.lessons[id];
}

export function markStudied() {
  const day = today();
  if (!state.days.includes(day)) {
    state.days = [...state.days, day].sort();
    save();
  }
}

export function exportText() {
  state.lastExport = today();
  save();
  return JSON.stringify(state, null, 2);
}

export const readBackup = (text) => {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  return clean(raw);
};

export function replaceState(next) {
  state = next;
  loadProblem = "";
  return save();
}

export const resetState = () => replaceState({ ...emptyState(), theme: state.theme });

// Another tab saved something. Use the newest data here too.
addEventListener("storage", (event) => {
  if (event.key !== KEY) return;
  if (event.newValue === null) state = emptyState();
  else read();
  document.dispatchEvent(new CustomEvent("state-replaced"));
});
