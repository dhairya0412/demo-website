// Start-up and page links. Each address like #/learn opens one screen.
import { h, notice, p } from "./dom.js";
import { getState, loadProblem, save } from "./store.js";
import { today } from "./screens/today.js";
import { learn } from "./screens/learn.js";
import { lesson } from "./screens/lesson.js";
import { review } from "./screens/review.js";
import { tests } from "./screens/tests.js";
import { career } from "./screens/career.js";
import { backup } from "./screens/backup.js";

const PAGES = {
  today: { title: "Today", show: today },
  learn: { title: "Learn", show: learn },
  review: { title: "Review", show: review },
  tests: { title: "Tests", show: tests },
  career: { title: "Career", show: career },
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
  const [, name = "today", ...rest] = location.hash.split("/");
  const key = Object.hasOwn(PAGES, name) ? name : "today";
  const page = PAGES[key];
  const mine = ++visit;
  let content;
  try {
    content = await page.show(...rest);
  } catch (error) {
    content = [h("h1", {}, "This page did not load"), p(error.message), h("button", { type: "button", onclick: () => open() }, "Try again")];
  }
  if (mine !== visit) return; // a newer page was opened
  main.replaceChildren(...[content].flat(3).filter(Boolean));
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
