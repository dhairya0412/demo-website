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

export async function getLesson(id) {
  const units = await getUnits();
  const unit = units.find((u) => u.lessons.some((l) => l.id === id));
  if (!unit?.file) return null;
  const lesson = (await load(unit.file)).lessons.find((l) => l.id === id);
  return lesson ? { unit, lesson } : null;
}
