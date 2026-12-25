// Career page: six parts, one at a time. The address is #/career/<part>.
import { button, h, link, notice, p, progressBar, rich } from "../dom.js";
import { getCareer, getInterview, getUnits } from "../content.js";
import { findSkills } from "../jobmatch.js";
import { interviewCard, planWeak } from "../interview.js";
import { LEVELS, isDone, isOpen, readiness, skillLevel } from "../progress.js";
import { today } from "../schedule.js";
import { JOB_STATUS, getState, safeLink, save } from "../store.js";

const PARTS = {
  skills: ["Skills", skillsPart], portfolio: ["Portfolio", portfolioPart], interview: ["Interview", interviewPart],
  jobs: ["Jobs", jobsPart], checker: ["Job checker", checkerPart], salary: ["Salary", salaryPart],
};
const BAD_LINK = "Paste a full link that starts with https://";
const outside = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer" }, text);

export async function career(part = "skills", item) {
  const key = Object.hasOwn(PARTS, part) ? part : "skills";
  const data = await getCareer();
  const scored = data.studies.flatMap((s) => s.skills);
  const score = h("p", { class: "figure" });
  const bar = h("div", {});
  const drawScore = () => {
    const value = readiness(scored);
    score.textContent = `${value}%`;
    bar.replaceChildren(progressBar(value, 100, "Readiness score"));
  };
  drawScore();
  return [
    h("h1", {}, "Career"),
    key === "skills" && h("section", { class: "readiness" }, h("h2", {}, "Readiness score"), score, bar,
      p("Skill levels, weighted by how many jobs ask for them. Lessons alone can reach 35% at most. Projects and links do the rest.", "muted")),
    h("nav", { "aria-label": "Career parts", class: "parts" }, Object.entries(PARTS).map(([name, [title]]) =>
      h("a", { href: `#/career/${name}`, "aria-current": name === key ? "page" : null }, title))),
    h("div", {}, await PARTS[key][1]({ data, scored, drawScore, item })),
  ].filter(Boolean);
}

// A. Skill tracker
function skillsPart({ data, drawScore }) {
  const row = (skill) => {
    const node = h("li", {});
    const draw = (message = "") => {
      const level = skillLevel(skill);
      const proof = getState().skills[skill.id];
      const done = skill.lessons.filter(isDone).length;
      const id = `proof-${skill.id}`;
      const select = h("select", { id: `${id}-level` }, [2, 3].map((n) => h("option", { value: String(n), selected: proof?.level === n }, `${n}: ${LEVELS[n]}`)));
      const input = h("input", { type: "text", inputmode: "url", id: `${id}-link`, value: proof?.link ?? "", placeholder: "https://github.com/..." });
      const status = h("p", { role: "status" }, message);
      const form = h("form", { onsubmit: (event) => {
        event.preventDefault();
        const href = safeLink(input.value);
        if (!href) {
          status.textContent = BAD_LINK;
          input.focus();
          return;
        }
        getState().skills[skill.id] = { level: Number(select.value), link: href };
        save();
        drawScore();
        draw("Saved.");
        node.querySelector("summary").focus();
      } }, h("label", { for: select.id }, "Your level"), select, h("label", { for: input.id }, "GitHub or live link"), input,
        h("div", { class: "row" }, h("button", { type: "submit" }, "Save proof"),
          proof && button("Remove proof", () => {
            delete getState().skills[skill.id];
            save();
            drawScore();
            draw("Removed.");
            node.querySelector("summary").focus();
          }, "quiet")), status);
      node.replaceChildren(
        h("div", { class: "skill" },
          h("strong", {}, skill.name),
          skill.demand && h("span", { class: "demand" }, progressBar(skill.demand, 100, `Demand for ${skill.name}`), h("span", {}, `${skill.demand}% of jobs`)),
          h("span", {}, `Level ${level}: ${LEVELS[level]}`),
          h("span", { class: "muted" }, `${done} of ${skill.lessons.length} ${skill.lessons.length === 1 ? "lesson" : "lessons"} done`)),
        proof ? h("p", { class: "after" }, outside(proof.link, "Your proof")) : "",
        h("details", { open: Boolean(message) }, h("summary", {}, proof ? "Change proof" : "Add proof"), form));
    };
    draw();
    return node;
  };
  const list = (skills) => h("ul", { class: "rows" }, skills.map(row));
  return [
    p("Level 1 comes from your lessons. Levels 2 and 3 need a link to your work. Be honest: an interviewer will ask."),
    data.studies.map((study) => h("section", {}, h("h2", {}, study.id === "postings" ? "What jobs ask for" : "From another study"),
      h("p", { class: "muted" }, "Source: ", outside(study.url, study.name)), list([...study.skills].sort((a, b) => b.demand - a.demand)))),
    h("section", {}, h("h2", {}, "More skills from the course"), p("We have no demand number for these, so they do not change the score.", "muted"), list(data.other)),
  ];
}

// B. Salary ladder
function salaryPart({ data }) {
  return [
    h("h2", {}, "Salary ladder: estimates, not promises"),
    p("LPA means lakh rupees per year. These numbers come from company blogs. Real offers depend on your skills, the company and the city."),
    h("ol", { class: "rows" }, data.salary.map((step) => h("li", {}, h("h3", {}, step.who),
      step.ranges.map((range) => h("p", {}, h("strong", {}, range.lpa), " Source: ", outside(data.salary_sources[range.source], range.source)))))),
  ];
}

// C. Portfolio
const PROOF_LABELS = { readme: "README link", live: "Live link", video: "2-minute demo video link", results: "Test results link" };
function portfolioPart({ data, scored }) {
  const names = Object.fromEntries([...scored, ...data.other].map((s) => [s.id, s.name]));
  return [
    p("Four projects. Each one needs four links. After a project is done, add its link to the skills it proves."),
    h("ol", { class: "rows" }, data.portfolio.map((project, i) => {
      const count = h("p", {});
      const saved = () => getState().portfolio[project.id] ?? {};
      const showCount = () => {
        const n = Object.keys(PROOF_LABELS).filter((k) => saved()[k]).length;
        count.textContent = n === 4 ? "Complete: 4 of 4 links" : `${n} of 4 links`;
      };
      showCount();
      const status = h("p", { role: "status" });
      const fields = Object.keys(PROOF_LABELS).map((k) => h("input", { type: "text", inputmode: "url", id: `${project.id}-${k}`, value: saved()[k] ?? "", placeholder: "https://", "data-key": k }));
      const form = h("form", { onsubmit: (event) => {
        event.preventDefault();
        const wrong = fields.find((f) => f.value.trim() && !safeLink(f.value));
        if (wrong) {
          status.textContent = `${PROOF_LABELS[wrong.dataset.key]}: ${BAD_LINK.toLowerCase()}`;
          wrong.focus();
          return;
        }
        getState().portfolio[project.id] = Object.fromEntries(fields.map((f) => [f.dataset.key, safeLink(f.value)]));
        save();
        showCount();
        status.textContent = "Saved.";
      } }, fields.map((f) => [h("label", { for: f.id }, PROOF_LABELS[f.dataset.key]), f]), h("div", { class: "row" }, h("button", { type: "submit" }, "Save links")), status);
      return h("li", {}, h("h3", {}, `${i + 1}. ${project.title}`), h("ul", {}, project.build.map((b) => h("li", {}, b))),
        p(`Proves: ${project.skills.map((s) => names[s]).join(", ")}`, "muted"), count,
        h("details", {}, h("summary", {}, "Add or change links"), form));
    })),
  ];
}

// D. Interview practice
async function interviewPart({ item }) {
  const questions = await getInterview();
  const units = await getUnits();
  const saved = getState().interview;
  const q = questions.find((x) => x.id === item);
  if (q) {
    const after = h("div", { role: "status" });
    const lesson = units.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u }))).find((l) => l.id === q.lesson);
    const card = interviewCard(q, (rating) => {
      if (rating === "weak") planWeak(q.id);
      const at = questions.indexOf(q);
      const next = [...questions.slice(at + 1), ...questions.slice(0, at)].find((x) => !getState().interview[x.id]);
      const onward = next ? link(`#/career/interview/${next.id}`, "Next question", "button") : link("#/career/interview", "Back to the list", "button");
      after.replaceChildren(p(rating === "weak" ? "Saved. This question comes back in Review tomorrow." : "Saved as strong."),
        h("p", { class: "muted" }, "Lesson for this: ", lesson.unit.file && !lesson.todo && isOpen(lesson.unit) ? link(`#/lesson/${lesson.id}`, `${lesson.id} ${lesson.title}`) : `${lesson.id} ${lesson.title} (not open yet)`), onward);
      onward.focus();
    });
    return [h("p", {}, link("#/career/interview", "All interview questions")), p(q.topic, "muted"), h("h2", {}, rich(q.question)), card, after];
  }
  const next = questions.find((x) => !saved[x.id]);
  const topics = [...new Set(questions.map((x) => x.topic))];
  return [
    p("60 questions. Write your answer first. Then the model answer appears. Weak answers go to Review."),
    p(`${Object.values(saved).filter((s) => s.rating === "strong").length} strong, ${Object.values(saved).filter((s) => s.rating === "weak").length} weak, ${questions.filter((x) => !saved[x.id]).length} not tried.`),
    next && link(`#/career/interview/${next.id}`, "Practise the next question", "button"),
    h("div", { class: "topics" }, topics.map((topic) => {
      const own = questions.filter((x) => x.topic === topic);
      return h("details", {}, h("summary", {}, `${topic}: ${own.filter((x) => saved[x.id]).length} of ${own.length} tried`),
        h("ul", { class: "asked" }, own.map((x) => h("li", {}, link(`#/career/interview/${x.id}`, x.question.replaceAll("`", "")),
          saved[x.id] && h("span", { class: "muted" }, saved[x.id].rating === "strong" ? " Strong" : " Weak")))));
    })),
  ].filter(Boolean);
}

// E. Job tracker
function jobsPart() {
  const box = h("div", {});
  const closed = (job) => ["Offer", "Rejected"].includes(job.status);
  const order = (a, b) => closed(a) - closed(b) || (a.followUp || "9999").localeCompare(b.followUp || "9999");

  function editor(job) {
    const status = h("p", { role: "status" });
    const field = (key, label, props = {}) => [h("label", { for: `job-${key}` }, label), h("input", { type: "text", id: `job-${key}`, value: job?.[key] ?? "", ...props })];
    const select = (key, label, options, chosen) => [h("label", { for: `job-${key}` }, label),
      h("select", { id: `job-${key}` }, options.map((o) => h("option", { selected: o === chosen }, o)))];
    const form = h("form", { class: "job-form", onsubmit: (event) => {
      event.preventDefault();
      const value = (key) => form.querySelector(`#job-${key}`).value.trim();
      const fail = (key, message) => { status.textContent = message; form.querySelector(`#job-${key}`).focus(); };
      if (!value("company")) return fail("company", "Type the company name.");
      if (!value("role")) return fail("role", "Type the role.");
      if (value("link") && !safeLink(value("link"))) return fail("link", BAD_LINK);
      const next = { id: job?.id ?? `job-${Date.now().toString(36)}`, company: value("company").slice(0, 300), role: value("role").slice(0, 300), link: safeLink(value("link")),
        referral: value("referral") === "Yes", status: value("status"), followUp: value("followUp") };
      const state = getState();
      state.jobs = job ? state.jobs.map((j) => (j.id === job.id ? next : j)) : [...state.jobs, next];
      save();
      list();
      notice("Job saved.");
      box.querySelector("button").focus();
    } },
      h("h2", {}, job ? "Change job" : "Add a job"), field("company", "Company"), field("role", "Role"), field("link", "Link to the job", { inputmode: "url", placeholder: "https://" }),
      select("referral", "Referral", ["No", "Yes"], job?.referral ? "Yes" : "No"), select("status", "Status", JOB_STATUS, job?.status ?? JOB_STATUS[0]),
      field("followUp", "Follow-up date", { type: "date" }), status,
      h("div", { class: "row" }, h("button", { type: "submit" }, "Save job"), button("Cancel", list, "quiet")));
    box.replaceChildren(form);
    form.querySelector("input").focus();
  }

  function card(job) {
    const actions = h("div", { class: "row" });
    const normal = () => actions.replaceChildren(button("Change", () => editor(job), "quiet"), button("Delete", () => {
      actions.replaceChildren(p(`Delete ${job.company}?`), button("Yes, delete it", () => {
        getState().jobs = getState().jobs.filter((j) => j.id !== job.id);
        save();
        list();
        notice("Job deleted.");
        box.querySelector("button").focus();
      }), button("Keep it", normal, "quiet"));
      actions.querySelector("button").focus();
    }, "quiet"));
    normal();
    const late = job.followUp && job.followUp <= today() && !closed(job);
    return h("li", {}, h("h3", {}, `${job.company}: ${job.role}`),
      h("p", {}, `${job.status}. Referral: ${job.referral ? "yes" : "no"}. `, job.link && outside(job.link, "Open the job page")),
      job.followUp && h("p", { class: late ? "label" : "muted" }, late ? `Follow up now. It was due on ${job.followUp}.` : `Follow up on ${job.followUp}`), actions);
  }

  function list() {
    const jobs = [...getState().jobs].sort(order);
    box.replaceChildren(button("Add a job", () => editor()),
      jobs.length ? h("ul", { class: "rows" }, jobs.map(card)) : p("No jobs yet. Add the first job you want to apply for. Set a follow-up date so you do not forget it.", "gap"));
  }
  list();
  return box;
}

// F. Job checker
async function checkerPart({ data, scored }) {
  const units = await getUnits();
  const lessons = Object.fromEntries(units.flatMap((u) => u.lessons.map((l) => [l.id, { ...l, unit: u }])));
  const area = h("textarea", { id: "job-text", rows: "10" });
  const result = h("div", { role: "status" });

  const lessonLink = (skill) => {
    const l = lessons[skill.lessons.find((id) => !isDone(id)) ?? skill.lessons[0]];
    const open = l.unit.file && !l.todo && isOpen(l.unit);
    return h("span", {}, "Lesson ", link(open ? `#/lesson/${l.id}` : "#/learn", `${l.id} ${l.title}`), open ? "" : " (not open yet)");
  };
  const group = (title, help, skills, extra) => h("section", {}, h("h2", {}, `${title}: ${skills.length}`),
    skills.length ? [p(help), h("ul", { class: "found" }, skills.map((s) => h("li", {}, h("strong", {}, s.name), " ", extra(s))))] : p("None."));

  const check = () => {
    if (area.value.trim().length < 30) {
      result.replaceChildren(p("Paste the full job description first."));
      return;
    }
    const { found, uncovered } = findSkills(area.value, [...scored, ...data.other], data.not_covered);
    if (!found.length && !uncovered.length) {
      result.replaceChildren(p("No known skill words were found. Check that you pasted the part with the requirements."));
      return;
    }
    const at = (test) => found.filter((s) => test(skillLevel(s)));
    result.replaceChildren(
      group("Skills with proof", "Put these first in your application.", at((l) => l >= 2), (s) => outside(getState().skills[s.id].link, "Your proof")),
      group("Skills without proof", "You passed the lessons. Build something and add the link.", at((l) => l === 1), (s) => h("span", {}, link("#/career/skills", "Add proof"), ". ", lessonLink(s))),
      group("Missing skills", "Learn these next.", at((l) => l === 0), lessonLink),
      ...(uncovered.length ? [h("section", {}, h("h2", {}, "Not in this course"), p(uncovered.join(", ")))] : []));
    result.querySelector("h2").tabIndex = -1;
    result.querySelector("h2").focus();
  };
  return [
    p("Paste a job description. The page looks for skill words. This is simple word matching, so read the job yourself too. The text is not saved or sent anywhere."),
    h("label", { for: "job-text" }, "Job description"), area, h("div", { class: "row" }, button("Check this job", check)), result,
  ];
}
