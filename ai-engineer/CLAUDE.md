# AI Engineer Dashboard: notes for the next session

A study app that teaches Python for AI/ML, agents and automation, and tracks job readiness.
Plain HTML, CSS and JavaScript. No framework, build step, backend, login or paid service.

## Progress

- [x] Phase 1: app shell, Today, Learn, Lesson, Python runner, Backup, Unit 1 lessons 1.1 to 1.6
- [x] Unit 1 lessons 1.7 to 1.13, added so the course covers the full Python language
- [x] Phase 2: Review, Tests, placement test, Unit 1 mini project, Career page
- [ ] Phase 3: Units 2 to 8. One unit per session. Never write several units at once. A long unit may take two sessions: mark its missing lessons with `"todo": true` in `curriculum.json`.
  - [x] Unit 2: 18 lessons and the mini project
  - [x] Unit 3: 12 lessons and the mini project
  - [x] Unit 4: 6 lessons and the mini project
  - [ ] Unit 5, and its mini project

Stop after each phase, and after each unit, so the learner can test. Update this list each time.

## Rules

- Simple English and short sentences everywhere, also in errors, hints and buttons.
- No emojis, gradients, fake numbers or sample progress. One accent colour (`--accent`). Right and wrong use words, not red and green.
- Empty screens say what to do next.
- Must work at 360px wide, in light and dark mode, and by keyboard.
- Never ask for or store an API key in the browser. Use `py/fake_llm.py` for LLM lessons.
- Put user text and content on the page as text (`h()` in `js/dom.js`), never as HTML.
- Use only relative paths. The app is hosted in a subfolder.
- Finish the check list at the end of this file before you say work is done. Say clearly what is broken or not tested.

## Files

| Path | Job |
|---|---|
| `js/app.js` | start-up, page links (`#/today`, `#/lesson/1.1`), theme |
| `js/store.js` | progress in localStorage, export, import, checks on imported data |
| `js/schedule.js` | dates, streak, weak topics, review gaps of 1, 3, 7, 14, 30 days |
| `js/progress.js` | what is done, open or next, skill levels, readiness score |
| `js/questions.js` | shows and marks one question. The quiz, Review and Tests use it |
| `js/testing.js` | builds and marks unit tests, the final and the placement test |
| `js/interview.js`, `js/jobmatch.js` | interview card, skill words in a job description |
| `js/screens/` | one file for each page |
| `js/runner.js`, `js/py-worker.js` | Pyodide in a module worker, 10-second limit |
| `py/harness.py` | runs code and hidden tests. The browser and `validate.py` both use it |
| `py/fake_llm.py` | free stand-in for the `anthropic` package |
| `py/fake_web.py` | stand-in for `requests`, with a small site at `https://shop.test` |
| `js/quiz.js`, `js/write.js`, `js/ask.js`, `js/parts.js` | lesson steps |
| `content/curriculum.json` | all units and lesson titles. `file` is null until the unit is written. `todo` marks a lesson that is not written yet |
| `js/laptop.js` | the "Do it on your laptop" part of a lesson |
| `content/unit-N.json` | lessons and the unit's mini project |
| `content/career.json` | skills with demand, words and lessons, salary, portfolio |
| `content/interview.json` | 60 interview questions, 10 for each topic |
| `vendor/` | Pyodide 314.0.8 with Pydantic 2.12.5, CodeMirror 6 bundle, fonts. All local, so it works offline |

To update CodeMirror, see `scripts/codemirror-entry.js`.

## Decisions

- The course covers the full Python language: 78 lessons in 8 units. All titles are in `curriculum.json`. Left out on purpose: metaclasses, descriptors and C extensions.
- New lessons go at the end of a unit. Never renumber a lesson: saved progress uses the ids.
- Example shows the code with Run locked. Predict saves a prediction, then opens Run, then opens editing.
- Quiz: pass mark 4 of 5, half marks count, 3.5 fails. A retry uses the same 5 questions in a new order.
- A real try in "Write it" has 2 or more lines of code, fails, and differs from the last try.
- Opening the solution clears the editor. The lesson counts only when the learner's own code passes.
- All lessons in an open unit are open, in any order.
- A lesson is done when the quiz and the hidden tests are passed. Its 3 reserve questions then join the review plan.
- A topic is weak when 2 or more of its answers were not right first time.
- Laptop steps assume Windows. This was a default. Ask if it matters.

- Unit test: all lessons of the unit must be done or skipped first. One try for each question, answers at the end. Missed questions go to Review. A pass opens the next unit.
- Unit tests take 10 questions from the unit and 5 older ones. Unit 1 has no older ones, so it takes 15. Reserve questions come first, from as many lessons as possible.
- A badge needs the unit test and the mini project.
- Placement: 2 reserve questions for each lesson. Both right means skipped. One wrong ends that lesson. Skipped lessons count as done and come back in Review after 3 days.
- Review: one try. Right moves to the next gap, wrong goes back to 1 day. After 30 days the gap stays 30.
- Interview: at least 10 words before the model answer. The learner rates the answer. Weak ones go to Review.
- Readiness: level 1 counts 35%, level 2 counts 70%, level 3 counts 100%, weighted by demand. Levels 2 and 3 need a link. Skills without a demand number are not in the score.
- The job text in the job checker is not saved.
- Only http and https links are saved. Use `safeLink()`.
- New fields in the saved data must also be added to `clean()` in `store.js`, or import drops them.
- The demand and salary numbers were given by the owner. Search summaries confirmed 3,449 postings, Python 71%, LLMs 66%, evaluation 56%, agents 50%, and the fresher salary ranges. The other numbers were not confirmed, because the pages could not be opened.

## Adding a unit (Phase 3)

1. Write `content/unit-N.json` with `lessons` and `project`. Set `file` for the unit in `curriculum.json`. Tests, badges, reviews, placement and skill levels then work without code changes.
2. The project has the fields of a lesson task and a `title`. Its `starter` may hold data, but it must fail the tests.
3. The final test opens when all 8 units have a file and all unit tests are passed.
4. Pydantic is the only extra package in the browser. `js/py-worker.js` loads it when the code contains the word `pydantic`. To add another (for example NumPy), take the files named in `vendor/pyodide/pyodide-lock.json` from the Pyodide release on GitHub, check their sha256, put them in `vendor/pyodide/` and extend `loadPackages()`.

## Lesson format

Long text and code can be one string or a list of lines. Text between backticks shows as code.

```json
{
  "id": "1.1",
  "title": "same as in curriculum.json",
  "why": "One line: where real AI work uses this.",
  "concept": { "text": ["paragraph"], "make": "Make.com comparison, or empty text" },
  "example": { "code": ["5 to 15 lines"], "output": ["real output"] },
  "questions": [],
  "task": {
    "prompt": ["What to build.", "1. First step."],
    "starter": "",
    "solution": ["code"],
    "wrong_solutions": [["code with a common mistake"]],
    "tests": [{ "name": "What it checks", "code": ["check(...)"] }]
  }
}
```

- Concept: one idea, 150 words at most with the Make.com part. Compare only when it truly fits: module = function, bundle = dictionary, router = if/elif, iterator = for loop.
- Teach a thing before a question, example or task uses it.
- `make` and `starter` may be empty. Every other field must be filled.

### Questions

At least 8 per lesson: exactly 5 with `"use": "quiz"` and 3 or more with `"use": "reserve"`.
The quiz must use all four types. Ids look like `1.1-q1` and `1.1-r1`. Never change an id later: saved reviews use it.

All have `id`, `type`, `use`, `prompt`, `hint`, `explain`, and also:

| Type | Fields |
|---|---|
| `mcq` | `options` (3 to 5), `answer` (position). With `code` and `output`, the validator runs it |
| `predict` | `code`, `answer` (exact output) |
| `bug` | `code`, `options`, `answer` (position), `fixed`, `output`, `error` (exception name, or null) |
| `blank` | `code` with one `____`, `answer`, `accept` (other right answers), `output` |

The app shuffles options, so never write "all of the above". The hint must not give the answer.

### Hidden tests

Each test is Python code with these tools:

- `var("name")`: the learner's variable. A clear message appears if it is missing.
- `out`, `lines`: printed text, and the same text as a list of lines
- `source`: the learner's code
- `check(condition, "message")`: the message says what was expected and what the code gave
- `call("name", ...)`: calls a function or class the learner wrote. Use it in tasks about functions. A crash becomes a clear message.
- `run_with(name=value)`: runs the code again with other starting values. The result has `.var()`, `.out` and `.lines`. Use it in tasks without functions, so fixed answers fail.

Each run starts in its own empty folder, which is deleted afterwards. So lessons may write files and SQLite databases. The hidden tests of one run share a folder, so use a different file name in each test.

The browser Python has no time zone names: `ZoneInfo("Asia/Kolkata")` fails. Use `timezone(timedelta(hours=5, minutes=30))`.

### LLM and web lessons

- In the browser: `from fake_llm import Anthropic` and `import fake_web as requests`. On the laptop only the import line changes. Keep it that way: the fakes must have the names, arguments, errors and reply shape of the real packages.
- Only the fake has `Anthropic(replies=[...])`, `client.calls` and `reply(text, stop_reason=...)`.
- The fake was compared with `anthropic` 2.25.0. In this version `create()` has no `temperature` (it raises `TypeError`), a `thinking` block can come before the text, and 429 and 5xx are tried 2 more times by the package.
- The model in the lessons is `claude-opus-5-6`. The owner has not chosen a company. Claude was a default.
- No lesson may need a paid key to be finished. Give a free way to complete the laptop task.
- Prices change. Let functions take the price as an argument.

### Laptop tasks

A lesson that needs a terminal, internet, a server or a real LLM also has a `laptop` field. It shows after the 7 steps.

```json
"laptop": {
  "steps": [{ "text": "What to do.", "command": "optional command" }],
  "report": "Label of the box: what to paste"
}
```

- The learner pastes output or a GitHub link. The lesson counts as done only after that. It is labelled "Self-reported".
- `js/laptop.js` refuses text that looks like an API key. Keep this check.
- Give Windows steps first, then Mac and Linux.

## Check list

1. `python scripts/validate.py` passes.
2. Open the app and finish one full new lesson yourself, with one wrong quiz answer and two failed tries.
3. Run every new example and solution in the browser too. Pyodide uses a newer Python than most laptops.
4. Look at 360px, dark mode and keyboard use.
