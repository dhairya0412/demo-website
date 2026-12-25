// All progress lives here, in localStorage, on this device only.
import { plan, today } from "./schedule.js";

const KEY = "ai-engineer-dashboard";
const VERSION = 1;

const emptyState = () => ({
  app: KEY, version: VERSION, theme: "", days: [], lastExport: "", lessons: {}, questions: {},
  tests: [], active: null, skills: {}, portfolio: {}, interview: {}, jobs: [],
});

const emptyLesson = () => ({
  step: 0, maxStep: 0, prediction: "", predictionRight: null,
  quiz: null, quizBest: 0, quizPassed: false,
  draft: "", tries: 0, lastTry: "", solutionSeen: false, solutionOpen: false,
  codePassed: false, doneOn: "", skipped: "", laptop: "",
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
  cleanTestsAndCareer(raw, state);
  return state;
}

// Only normal web links are kept. This also blocks "javascript:" links in a backup file.
export function safeLink(text) {
  try {
    const url = new URL(String(text).trim());
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

export const JOB_STATUS = ["To apply", "Applied", "Interview", "Offer", "Rejected"];
export const PROOFS = ["readme", "live", "video", "results"];

function cleanTestsAndCareer(raw, state) {
  const short = (value, size = 300) => (typeof value === "string" ? value.slice(0, size) : "");
  const pairs = (value) => (isObject(value) ? Object.entries(value).filter(([id, item]) => ID.test(id) && isObject(item)) : []);
  const list = (value) => (Array.isArray(value) ? value.filter(isObject) : []);

  state.tests = list(raw.tests)
    .filter((t) => ID.test(t.id) && DAY.test(t.date) && Number.isFinite(t.score) && Number.isFinite(t.total))
    .map((t) => ({ id: t.id, date: t.date, score: t.score, total: t.total, passed: typeof t.passed === "boolean" ? t.passed : null, note: short(t.note) }));

  const a = raw.active;
  if (isObject(a) && ID.test(a.id) && [a.order, a.given, a.marks].every(Array.isArray)
    && a.order.every((x) => typeof x === "string" && ID.test(x)) && a.given.every((x) => typeof x === "string") && a.marks.every((x) => x === 0 || x === 1)
    && a.given.length === a.marks.length && a.marks.length <= a.order.length) {
    state.active = { id: a.id, order: a.order, given: a.given, marks: a.marks, finished: a.finished === true };
  }
  for (const [id, s] of pairs(raw.skills)) {
    const link = safeLink(s.link);
    if (link && [2, 3].includes(s.level)) state.skills[id] = { level: s.level, link };
  }
  for (const [id, links] of pairs(raw.portfolio)) {
    state.portfolio[id] = Object.fromEntries(PROOFS.map((key) => [key, safeLink(links[key])]));
  }
  for (const [id, i] of pairs(raw.interview)) {
    if (["strong", "weak"].includes(i.rating) && DAY.test(i.on)) state.interview[id] = { answer: short(i.answer, 5000), rating: i.rating, on: i.on };
  }
  state.jobs = list(raw.jobs).filter((j) => ID.test(j.id)).map((j) => ({
    id: j.id, company: short(j.company), role: short(j.role), link: safeLink(j.link), referral: j.referral === true,
    status: JOB_STATUS.includes(j.status) ? j.status : JOB_STATUS[0], followUp: DAY.test(j.followUp) ? j.followUp : "",
  }));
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

// A lesson is done when the quiz, the hidden tests and the laptop task (if it has one) are done.
// Its reserve questions then join the review plan.
export function completeLesson(id, lesson) {
  const saved = peekLesson(id);
  if (saved.doneOn || !saved.quizPassed || !saved.codePassed || (lesson.laptop && !saved.laptop)) return;
  for (const q of lesson.questions) if (q.use === "reserve") plan(state.questions, q.id, id);
  changeLesson(id, { doneOn: today() });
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
