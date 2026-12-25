import { button, h, link, p, rich } from "../dom.js";
import { getQuestions, getUnitFile, getUnits } from "../content.js";
import { askDialog } from "../ask.js";
import { askOnce, givenAnswer, questionText, rightAnswer } from "../questions.js";
import { warmUp } from "../runner.js";
import { getState } from "../store.js";
import { writeStep } from "../write.js";
import { doneCount, finalOpen, isDone, isOpen, lessonsDone, passedOn, projectOn, written } from "../progress.js";
import {
  FINAL, UNIT_TEST, answerTest, dropTest, finalTest, finishTest, placementTest, skippedLessons, startTest, testName, unitTest,
} from "../testing.js";

export async function tests(id) {
  if (id === "run") return runScreen();
  if (id?.startsWith("project-")) return projectScreen(Number(id.split("-")[1]));
  return listScreen();
}

const go = (hash) => (location.hash = hash);

async function listScreen() {
  const units = await getUnits();
  const questions = await getQuestions();
  const { active, tests: history } = getState();
  const busy = active && !active.finished;
  const start = (testId, order, label) => button(label, () => {
    startTest(testId, order());
    go("#/tests/run");
  });
  const place = units.find((u) => isOpen(u) && written(u).some((l) => !isDone(l.id)));

  const drop = h("div", { class: "row" });
  drop.append(link("#/tests/run", "Continue the test", "button"), button("Stop this test", () => {
    drop.replaceChildren(p("Your answers in this test will be lost."),
      button("Yes, stop it", () => { dropTest(); document.dispatchEvent(new CustomEvent("state-replaced")); }),
      link("#/tests/run", "Go back to the test", "button"));
    drop.querySelector("button").focus();
  }, "quiet"));

  const unitRow = (unit) => {
    const testId = `unit-${unit.id}`;
    const passed = passedOn(testId);
    let state;
    if (!isOpen(unit)) state = p(`Locked. Pass the Unit ${unit.id - 1} test first.`, "muted");
    else if (!unit.file) state = p("This unit is not written yet.", "muted");
    else if (!lessonsDone(unit)) state = p(`Finish the lessons first. ${doneCount(unit)} of ${unit.lessons.length} done.${written(unit).length < unit.lessons.length ? " Some lessons are not written yet." : ""}`, "muted");
    else state = [passed && p(`Passed on ${passed}.`), !busy && start(testId, () => unitTest(unit, questions), passed ? "Take it again" : `Start the Unit ${unit.id} test`)];
    return h("li", {}, h("h3", {}, `Unit ${unit.id}: ${unit.title}`), state,
      passed && h("p", { class: "after" }, projectOn(unit) ? `Mini project done on ${projectOn(unit)}. ` : "Next: ",
        link(`#/tests/project-${unit.id}`, projectOn(unit) ? "Open it" : "build the mini project")));
  };

  const badge = (name, date, how) => h("li", {}, h("strong", {}, name), h("span", {}, date ? `Earned on ${date}` : how));
  return [
    h("h1", {}, "Tests"),
    busy && h("section", { class: "panel" }, h("h2", {}, "You have an open test"),
      p(`${testName(active.id)}: ${active.marks.length} ${active.marks.length === 1 ? "answer" : "answers"} given.`), drop),
    place && !busy && h("section", {}, h("h2", {}, "Placement test"),
      p(`Do you know some of Unit ${place.id} already? Answer 2 questions for each lesson. If both are right, the lesson is skipped. You can stop at any time and keep the result.`),
      start(`placement-${place.id}`, () => placementTest(place, questions), "Start the placement test")),
    h("section", {}, h("h2", {}, "Unit tests"),
      p(`${UNIT_TEST.count} questions, one try for each. You need ${UNIT_TEST.pass} to pass. A pass opens the next unit. Then you build a mini project.`),
      h("ul", { class: "rows" }, units.map(unitRow))),
    h("section", {}, h("h2", {}, "Final assessment"),
      p(`${FINAL.count} questions from all units. You need ${FINAL.pass} to pass.`),
      passedOn("final") && p(`Passed on ${passedOn("final")}.`),
      finalOpen(units) ? !busy && start("final", () => finalTest(units, questions), "Start the final assessment")
        : p("Locked. Pass all 8 unit tests first.", "muted")),
    h("section", {}, h("h2", {}, "Badges"),
      h("ul", { class: "badges" },
        units.map((u) => badge(u.title, passedOn(`unit-${u.id}`) && projectOn(u), `Pass the Unit ${u.id} test and mini project`)),
        badge("AI Engineer course", passedOn("final"), "Pass the final assessment"))),
    h("section", {}, h("h2", {}, "Score history"),
      history.length
        ? h("div", { class: "scroll", tabindex: "0", role: "region", "aria-label": "Score history" }, h("table", {},
            h("thead", {}, h("tr", {}, ["Date", "Test", "Score", "Result"].map((t) => h("th", { scope: "col" }, t)))),
            h("tbody", {}, history.toReversed().map((t) => h("tr", {}, h("td", {}, t.date), h("td", {}, testName(t.id)),
              h("td", {}, `${t.score} of ${t.total}`), h("td", {}, t.passed === null ? t.note : t.passed ? "Passed" : "Not passed"))))))
        : p("No tests yet. Your scores show here after your first test.")),
  ].filter(Boolean);
}

async function runScreen() {
  const units = await getUnits();
  const questions = await getQuestions();
  const box = h("div", {});
  const active = getState().active;
  if (!active || !active.order.every((id) => questions.has(id))) {
    return [h("h1", {}, "No open test"), p("Start a test from the Tests page."), link("#/tests", "Go to Tests", "button")];
  }
  const placement = active.id.startsWith("placement");
  const unit = units.find((u) => u.id === Number(active.id.split("-")[1]));

  const focusTitle = () => {
    const title = box.querySelector("h2");
    title.tabIndex = -1;
    title.focus();
  };

  function draw() {
    const now = getState().active;
    if (now.finished) return box.replaceChildren(...results(now).flat(3).filter(Boolean));
    const at = now.marks.length;
    const { q } = questions.get(now.order[at]);
    box.replaceChildren(
      h("h2", {}, `Question ${at + 1} of ${placement ? "up to " : ""}${now.order.length}`),
      askOnce(q, at + 1 === now.order.length ? "Answer and finish" : "Answer", (answer, right) => {
        answerTest(answer, right, questions);
        draw();
        focusTitle();
        scrollTo(0, 0);
      }),
      ...(placement ? [button("I do not know this", () => {
        answerTest("I do not know", false, questions);
        draw();
        focusTitle();
      }, "quiet"), " ", at > 0 && button("Stop and keep the result", () => { finishTest(questions); draw(); focusTitle(); }, "quiet")].filter(Boolean) : []));
  }

  function results(now) {
    const score = now.marks.reduce((sum, m) => sum + m, 0);
    const total = now.marks.length;
    if (placement) {
      const skipped = skippedLessons(now, questions);
      const names = unit.lessons.filter((l) => skipped.includes(l.id));
      return [h("h2", {}, names.length ? `You can skip ${names.length} ${names.length === 1 ? "lesson" : "lessons"}` : "Start with the lessons"),
        names.length ? h("ul", {}, names.map((l) => h("li", {}, `${l.id} ${l.title}`))) : p("No lesson had 2 right answers. That is fine. The lessons teach every step."),
        names.length > 0 && p("You can still open a skipped lesson. Its questions come back in Review."),
        link("#/today", "Go to Today", "button")];
    }
    const need = now.id === "final" ? FINAL.pass : UNIT_TEST.pass;
    const passed = score >= need;
    const missed = now.order.filter((_, i) => !now.marks[i]);
    return [h("h2", {}, `Score: ${score} out of ${total}. ${passed ? "You passed." : "Not passed yet."}`),
      p(passed ? (unit ? "The next unit is open. First build the mini project." : "You finished the course.")
        : `You need ${need}. Read the answers below, then do your reviews. The next test picks its questions again.`),
      h("div", { class: "row" }, passed && unit && link(`#/tests/project-${unit.id}`, "Open the mini project", "button"), link("#/tests", "Back to Tests", "button")),
      missed.length > 0 && [h("h2", { class: "gap" }, "Questions you missed"), p("They are in your reviews from tomorrow."),
        h("ol", { class: "missed" }, missed.map((id) => {
          const { q, lesson } = questions.get(id);
          return h("li", {}, questionText(q), h("p", { class: "label" }, "Your answer"), givenAnswer(q, now.given[now.order.indexOf(id)]),
            h("p", { class: "label" }, "Right answer"), rightAnswer(q), h("p", {}, rich(q.explain)),
            h("p", {}, link(`#/lesson/${lesson.id}`, `${lesson.id} ${lesson.title}`)));
        }))]];
  }

  draw();
  return [h("h1", {}, testName(active.id)), !active.finished && !placement && p("One try for each question. You see the answers at the end."), box].filter(Boolean);
}

async function projectScreen(number) {
  const unit = (await getUnits()).find((u) => u.id === number);
  if (!unit?.file || !passedOn(`unit-${number}`)) {
    return [h("h1", {}, "Project not open"), p("Pass the unit test first."), link("#/tests", "Go to Tests", "button")];
  }
  const { project } = await getUnitFile(unit);
  const work = { code: "", output: "", error: "" };
  const data = { project: true, title: project.title, task: project, questions: [] };
  warmUp();
  return [
    h("p", { class: "crumb" }, link("#/tests", "Tests")),
    h("div", { class: "title-row" }, h("h1", {}, `Unit ${unit.id} project: ${project.title}`),
      button("Ask Claude", () => askDialog({ lesson: data, stepName: "Write it", work }), "quiet ask")),
    writeStep({ id: `project-${unit.id}`, lesson: data, work, project: true, nextButton: () => link("#/tests", "See your badge", "button") }),
  ];
}
