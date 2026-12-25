// Dates, study streak and the review plan. Dates are local, as YYYY-MM-DD.
export const GAPS = [1, 3, 7, 14, 30];

export function dayText(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => dayText(new Date());

export function addDays(day, count) {
  const [y, m, d] = day.split("-").map(Number);
  return dayText(new Date(y, m - 1, d + count));
}

// First answer in a lesson: the question comes back tomorrow.
export function firstAnswer(questions, id, lesson, mark) {
  const old = questions[id];
  if (old && mark === 1) {
    old.last = 1;
    return;
  }
  questions[id] = { lesson, due: addDays(today(), GAPS[0]), box: 0, last: mark };
}

// Saved for later. Not answered yet.
export function plan(questions, id, lesson) {
  questions[id] ??= { lesson, due: addDays(today(), GAPS[0]), box: 0, last: null };
}

// Phase 2 (Review screen): right moves to the next gap, wrong goes back to 1 day.
export function reviewAnswer(questions, id, right) {
  const q = questions[id];
  q.box = right ? Math.min(q.box + 1, GAPS.length - 1) : 0;
  q.last = right ? 1 : 0;
  q.due = addDays(today(), GAPS[q.box]);
}

export const dueToday = (questions) => Object.keys(questions).filter((id) => questions[id].due <= today());

export function streak(days) {
  const set = new Set(days);
  let day = today();
  if (!set.has(day)) day = addDays(day, -1);
  let count = 0;
  while (set.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

// A lesson is weak when 2 or more of its answers were not right first time.
export function weakLessons(questions) {
  const tally = {};
  for (const q of Object.values(questions)) {
    if (q.last === null) continue;
    tally[q.lesson] ??= { wrong: 0, total: 0 };
    tally[q.lesson].total += 1;
    if (q.last < 1) tally[q.lesson].wrong += 1;
  }
  return Object.entries(tally)
    .filter(([, t]) => t.wrong >= 2)
    .sort((a, b) => b[1].wrong / b[1].total - a[1].wrong / a[1].total)
    .map(([lesson, t]) => ({ lesson, ...t }));
}
