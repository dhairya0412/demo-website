// Builds a message about the lesson that the learner can paste into Claude.
import { button, h, p } from "./dom.js";

function message({ lesson, stepName, work, question }) {
  const parts = [
    "I am learning Python for AI. Please help me with this lesson.",
    "Use simple English and short sentences. Give me a hint first. Do not give the full answer until I ask.",
    `${lesson.project ? "Mini project" : `Lesson ${lesson.id}`}: ${lesson.title}\nStep: ${stepName}`,
  ];
  if (lesson.concept) parts.push(`What the lesson teaches:\n${lesson.concept.text.join("\n")}`);
  if (question) parts.push(`The question I am on:\n${question}`);
  if (stepName === "Write it" || stepName === "Ask Claude") parts.push(`The task:\n${lesson.task.prompt.join("\n")}`);
  if (work.code?.trim()) parts.push(`My code:\n\`\`\`python\n${work.code.trimEnd()}\n\`\`\``);
  if (work.output) parts.push(`The output:\n\`\`\`\n${work.output.trimEnd().slice(0, 3000)}\n\`\`\``);
  if (work.error) parts.push(`My error:\n\`\`\`\n${work.error.trimEnd()}\n\`\`\``);
  parts.push("My question: ");
  return parts.join("\n\n");
}

export function askPanel(context) {
  const area = h("textarea", { rows: "10", id: "ask-text", spellcheck: "false" });
  area.value = message(context);
  const status = h("p", { role: "status" });
  const copy = button("Copy message", async () => {
    try {
      await navigator.clipboard.writeText(area.value);
      status.textContent = "Copied. Open Claude, paste it, and add your question at the end.";
    } catch {
      area.focus();
      area.select();
      status.textContent = "The browser blocked the copy. The text is selected. Press Ctrl+C.";
    }
  });
  return h("div", {}, h("label", { for: "ask-text" }, "Message for Claude. You can change it."), area, h("div", { class: "row" }, copy), status);
}

export function askDialog(context) {
  const dialog = h("dialog", { "aria-labelledby": "ask-title" },
    h("h2", { id: "ask-title" }, "Ask Claude"),
    p("This copies the lesson, your code and your last error."),
    askPanel(context),
    button("Close", () => dialog.close(), "quiet"));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
