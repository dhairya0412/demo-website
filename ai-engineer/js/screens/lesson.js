// One lesson: 7 steps in order. A later step opens only when the one before it is finished.
import { button, h, link, p, rich } from "../dom.js";
import { getLesson, getUnits, text } from "../content.js";
import { askDialog, askPanel } from "../ask.js";
import { playground, tidy } from "../parts.js";
import { quizStep } from "../quiz.js";
import { writeStep } from "../write.js";
import { laptopTask } from "../laptop.js";
import { warmUp } from "../runner.js";
import { changeLesson, markStudied, peekLesson } from "../store.js";
import { isOpen, nextAction } from "../progress.js";

const STEPS = ["Why", "Concept", "Example", "Predict", "Quiz", "Write it", "Ask Claude"];

export async function lesson(id) {
  const found = await getLesson(id);
  if (!found || !isOpen(found.unit)) {
    return [h("h1", {}, "Lesson not open"), p("This lesson is locked or does not exist yet."), link("#/learn", "Go to Learn", "button")];
  }
  const data = found.lesson;
  const units = await getUnits();
  const code = text(data.example.code);
  const work = { code: "", output: "", error: "" };
  let question = "";
  let step = peekLesson(id).step;

  const steps = h("ol", { class: "steps" });
  const body = h("div", { class: "step" });
  const askButton = button("Ask Claude", () => askDialog({ lesson: data, stepName: STEPS[step], work, question }), "quiet ask");

  function go(to) {
    const { maxStep } = peekLesson(id);
    changeLesson(id, { step: to, maxStep: Math.max(maxStep, to) });
    if (to > maxStep) markStudied();
    step = to;
    draw();
    scrollTo(0, 0);
    const title = body.querySelector("h2");
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }
  const nextButton = () => button(`Next: ${STEPS[step + 1]}`, () => go(step + 1));
  const forward = () => h("div", { class: "row" }, nextButton());

  const draws = [
    () => [h("h2", {}, "Why this matters"), h("p", { class: "lead" }, data.why), forward()],

    () => [h("h2", {}, "Concept"), ...data.concept.text.map((t) => p(t)),
      data.concept.make && h("p", { class: "compare" }, h("strong", {}, "If you know Make.com: "), rich(data.concept.make)),
      forward()],

    () => {
      const open = peekLesson(id).predictionRight !== null;
      return [h("h2", {}, "Example"),
        p(open ? "Change the code and run it." : "Read the code line by line. Work out what it prints."),
        playground({ code, work, locked: !open, note: open ? "" : "Run opens in the next step, after you type your prediction." }).node,
        forward()];
    },

    () => {
      const saved = peekLesson(id);
      const checked = saved.predictionRight !== null;
      const field = h("textarea", { id: "prediction", rows: "6", class: "typed", spellcheck: "false", autocapitalize: "off" });
      field.value = saved.prediction;
      const status = h("div", { role: "status" });
      const onward = h("div", {}, checked && forward());
      const area = playground({
        code, work, locked: !checked,
        note: checked ? "" : "Type your prediction below. Then Run opens.",
        onRun: (result) => {
          if (result.error || peekLesson(id).predictionRight !== null) return;
          const right = tidy(peekLesson(id).prediction) === tidy(result.out);
          changeLesson(id, { predictionRight: right });
          status.replaceChildren(
            h("p", { class: "label" }, right ? "Your prediction was right" : "Your prediction was different"),
            ...(right ? [] : [p("Compare your text with the output above, line by line. Find the first line that differs.")]));
          area.unlockEdit();
          onward.replaceChildren(forward());
        },
      });
      const lockIn = button("Save my prediction", () => {
        if (!field.value.trim()) {
          status.replaceChildren(p("Type what you think the code prints first."));
          return;
        }
        changeLesson(id, { prediction: field.value });
        accept();
        area.focusRun();
      });
      const accept = () => {
        field.readOnly = true;
        lockIn.hidden = true;
        area.unlockRun();
        status.replaceChildren(p("Saved. Now press Run and compare."));
      };
      if (checked) {
        field.readOnly = true;
        lockIn.hidden = true;
        status.replaceChildren(p(saved.predictionRight ? "Your prediction was right." : "Your prediction was different from the output."));
      } else if (saved.prediction) accept();
      return [h("h2", {}, "Predict"), p("What will this code print? Type it before you run it."),
        area.node, h("label", { for: "prediction" }, "Your prediction"), field, h("div", { class: "row" }, lockIn), status, onward];
    },

    () => [quizStep({ id, lesson: data, go, nextButton, setQuestion: (q) => (question = q) })],

    () => [writeStep({ id, lesson: data, work, nextButton })],

    () => {
      const saved = peekLesson(id);
      const next = nextAction(units);
      work.code = saved.draft;
      const finished = Boolean(saved.doneOn);
      return [h("h2", {}, finished ? "Lesson done" : "One more part: do it on your laptop"),
        p(`Quiz: ${saved.quizBest} out of 5. Coding task: passed${saved.solutionSeen ? ", after you read the solution" : ""}.`),
        finished && p("The questions from this lesson come back for review from tomorrow."),
        !finished && p("This lesson counts when you save your result below."),
        data.laptop && laptopTask({ id, lesson: data, onDone: () => go(6) }),
        finished && h("div", { class: "row" },
          link(next.href, next.lesson ? `Next lesson: ${next.lesson.title}` : next.label, "button")),
        h("h3", {}, "Still not sure about something?"),
        askPanel({ lesson: data, stepName: STEPS[6], work })];
    },
  ];

  function draw() {
    const { maxStep } = peekLesson(id);
    question = "";
    Object.assign(work, { code: "", output: "", error: "" });
    steps.replaceChildren(...STEPS.map((name, i) => {
      const b = button("", () => go(i));
      b.append(h("span", { class: "step-number" }, String(i + 1)), h("span", { class: "step-name" }, name));
      b.disabled = i > maxStep;
      if (i === step) b.setAttribute("aria-current", "step");
      return h("li", {}, b);
    }));
    askButton.hidden = step === 6;
    body.replaceChildren(...draws[step]().filter(Boolean));
  }

  draw();
  warmUp();
  return [
    h("p", { class: "crumb" }, link("#/learn", `Unit ${found.unit.id}: ${found.unit.title}`)),
    h("div", { class: "title-row" }, h("h1", {}, `${data.id} ${data.title}`), askButton),
    h("nav", { "aria-label": "Lesson steps" }, steps),
    body,
  ];
}
