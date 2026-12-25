// Start-up and page links. Each address like #/learn opens one screen.
import { h, link, notice, p } from "./dom.js";
import { getState, loadProblem, save } from "./store.js";
import { today } from "./screens/today.js";
import { learn } from "./screens/learn.js";
import { lesson } from "./screens/lesson.js";
import { backup } from "./screens/backup.js";

const later = (title, what) => async () => [
  h("h1", {}, title),
  p(`This screen is not built yet. It comes in Phase 2. ${what}`),
  link("#/today", "Go to Today", "button"),
];

const PAGES = {
  today: { title: "Today", show: today },
  learn: { title: "Learn", show: learn },
  review: { title: "Review", show: later("Review", "Your answers and review dates are already being saved, so nothing is lost.") },
  tests: { title: "Tests", show: later("Tests", "It will hold unit tests, the placement test, the final assessment and badges.") },
  career: { title: "Career", show: later("Career", "It will show how close you are to an AI engineer job.") },
  backup: { title: "Backup", show: backup, hidden: true },
  lesson: { title: "Lesson", show: lesson, hidden: true, parent: "learn" },
};

const main = document.getElementById("main");
const nav = document.getElementById("nav");
let visit = 0;

for (const [name, page] of Object.entries(PAGES)) {
  if (!page.hidden) nav.append(h("a", { href: `#/${name}`, "data-page": name }, page.title));
}

async function open({ focus = true } = {}) {
  const [, name = "today", id] = location.hash.split("/");
  const key = Object.hasOwn(PAGES, name) ? name : "today";
  const page = PAGES[key];
  const mine = ++visit;
  let content;
  try {
    content = await page.show(id);
  } catch (error) {
    content = [h("h1", {}, "This page did not load"), p(error.message), h("button", { type: "button", onclick: () => open() }, "Try again")];
  }
  if (mine !== visit) return; // a newer page was opened
  main.replaceChildren(...[content].flat());
  const heading = main.querySelector("h1");
  document.title = `${heading?.textContent ?? page.title} | AI Engineer Dashboard`;
  for (const a of document.querySelectorAll("[data-page]")) {
    if (a.dataset.page === (page.parent ?? key)) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (focus) {
    scrollTo(0, 0);
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
}

const themeButton = document.getElementById("theme");
const darkSystem = matchMedia("(prefers-color-scheme: dark)");
function showTheme() {
  const dark = getState().theme ? getState().theme === "dark" : darkSystem.matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeButton.textContent = dark ? "Light mode" : "Dark mode";
}
themeButton.addEventListener("click", () => {
  getState().theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  save();
  showTheme();
});
darkSystem.addEventListener("change", showTheme);

document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
document.addEventListener("save-failed", () => notice("Your progress could not be saved. Browser storage is full or blocked."));
document.addEventListener("state-replaced", () => {
  showTheme();
  open({ focus: false });
});
addEventListener("hashchange", () => open());

showTheme();
open({ focus: false });
if (loadProblem) notice(loadProblem);
