// Loads the curriculum and the unit files.
const cache = new Map();

async function load(path) {
  if (!cache.has(path)) {
    const job = fetch(path, { cache: "no-cache" }).then((response) => {
      if (!response.ok) throw new Error(`${path} was not found.`);
      return response.json();
    });
    job.catch(() => cache.delete(path));
    cache.set(path, job);
  }
  return cache.get(path);
}

// Code may be stored as a list of lines.
export const text = (value) => (Array.isArray(value) ? value.join("\n") : value);

export const getUnits = async () => (await load("content/curriculum.json")).units;

export const getCareer = () => load("content/career.json");
export const getInterview = async () => (await load("content/interview.json")).questions;
export const getUnitFile = (unit) => load(unit.file);

// Every question in the written units: id -> { q, lesson, unit }.
export async function getQuestions() {
  const all = new Map();
  for (const unit of await getUnits()) {
    if (!unit.file) continue;
    for (const lesson of (await load(unit.file)).lessons) {
      for (const q of lesson.questions) all.set(q.id, { q, lesson, unit });
    }
  }
  return all;
}

export async function getLesson(id) {
  const units = await getUnits();
  const unit = units.find((u) => u.lessons.some((l) => l.id === id));
  if (!unit?.file) return null;
  const lesson = (await load(unit.file)).lessons.find((l) => l.id === id);
  return lesson ? { unit, lesson } : null;
}
