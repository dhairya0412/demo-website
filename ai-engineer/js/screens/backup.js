import { button, h, notice, p } from "../dom.js";
import { exportText, getState, readBackup, replaceState, resetState } from "../store.js";
import { today } from "../schedule.js";

export async function backup() {
  const last = h("p", { class: "muted" });
  const showLast = () => (last.textContent = getState().lastExport ? `Last export: ${getState().lastExport}` : "You have not exported a backup yet.");
  showLast();

  const file = h("input", { type: "file", accept: ".json,application/json", id: "file" });
  const result = h("div", { role: "status" });

  file.addEventListener("change", async () => {
    result.replaceChildren();
    if (!file.files[0]) return;
    try {
      const next = readBackup(await file.files[0].text());
      const done = Object.entries(next.lessons).filter(([lessonId, l]) => /^\d/.test(lessonId) && l.doneOn).length;
      result.replaceChildren(
        p(`This backup has ${done} finished ${done === 1 ? "lesson" : "lessons"} and ${next.days.length} study ${next.days.length === 1 ? "day" : "days"}. It will replace the progress on this device.`),
        button("Replace my progress", () => {
          if (!replaceState(next)) return;
          file.value = "";
          result.replaceChildren(p("Backup imported."));
          showLast();
          document.dispatchEvent(new CustomEvent("state-replaced"));
          notice("Backup imported.");
        }));
    } catch (error) {
      result.replaceChildren(p(`Not imported. ${error.message} Your progress has not changed.`));
    }
  });

  const reset = h("div", {}, button("Delete my progress", () => {
    reset.replaceChildren(
      p("This deletes all progress on this device. You cannot undo it. Export a backup first."),
      h("div", { class: "row" },
        button("Yes, delete it", () => {
          resetState();
          notice("Progress deleted.");
          location.hash = "#/today";
        }),
        button("Keep it", () => document.dispatchEvent(new CustomEvent("state-replaced")), "quiet")));
    reset.querySelector("button").focus();
  }, "quiet"));

  return [
    h("h1", {}, "Backup"),
    p("Your progress is saved in this browser only. If you clear browser data, it is gone. Export a backup every week."),
    h("section", {}, h("h2", {}, "Export"), last,
      button("Export backup", () => {
        const url = URL.createObjectURL(new Blob([exportText()], { type: "application/json" }));
        h("a", { href: url, download: `ai-engineer-backup-${today()}.json` }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showLast();
      })),
    h("section", {}, h("h2", {}, "Import"),
      h("label", { for: "file" }, "Choose a backup file"), file, result),
    h("section", {}, h("h2", {}, "Start again"), reset),
  ];
}
