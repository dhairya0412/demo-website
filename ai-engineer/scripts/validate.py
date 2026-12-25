"""Checks every lesson, project and career file. Run it from the ai-engineer folder:

    python scripts/validate.py

It runs each example, each checkable question, each solution and each blank
starter. It needs Python 3.10 or newer, and Pydantic: pip install pydantic
"""
import faulthandler
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "py"))
sys.dont_write_bytecode = True

import harness  # noqa: E402

try:
    import pydantic  # noqa: E402, F401
except ModuleNotFoundError:
    sys.exit("Unit 4 lessons need Pydantic. Run this first: pip install pydantic")

LESSON_FIELDS = ["id", "title", "why", "concept", "example", "questions", "task"]
LAPTOP_FIELDS = ["steps", "report"]
TASK_FIELDS = ["prompt", "starter", "solution", "wrong_solutions", "tests"]
QUESTION_FIELDS = ["id", "type", "use", "prompt", "hint", "explain"]
TYPES = {"mcq", "predict", "bug", "blank"}
EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF]")

problems = []
counts = dict.fromkeys(["lessons", "examples", "questions", "questions run", "solutions", "wrong solutions"], 0)


def bad(where, message):
    problems.append(f"{where}: {message}")


def text(value):
    """Long text may be stored as a list of lines."""
    return "\n".join(value) if isinstance(value, list) else value


def same(a, b):
    def tidy(s):
        return [row.rstrip() for row in s.strip().splitlines()]
    return tidy(a) == tidy(b)


def run(code):
    faulthandler.dump_traceback_later(30, exit=True)  # stops a lesson that never ends
    try:
        return harness.run_code(code)
    finally:
        faulthandler.cancel_dump_traceback_later()


def test(code, tests):
    faulthandler.dump_traceback_later(30, exit=True)
    try:
        return harness.run_tests(code, tests)
    finally:
        faulthandler.cancel_dump_traceback_later()


def expect_output(where, code, wanted):
    result = run(code)
    if result["error"]:
        bad(where, f"code stopped with: {result['error']['text']}")
    elif not same(result["out"], wanted):
        bad(where, f"shown output is wrong.\n    shown: {wanted!r}\n    real:  {result['out']!r}")


def need(where, item, fields, may_be_empty=()):
    ok = True
    for field in fields:
        if field not in item:
            bad(where, f"field '{field}' is missing")
            ok = False
        elif field not in may_be_empty and item[field] in ("", [], {}, None):
            bad(where, f"field '{field}' is empty")
            ok = False
    return ok


def check_question(q, where):
    if not need(where, q, QUESTION_FIELDS):
        return
    kind = q["type"]
    if kind not in TYPES:
        return bad(where, f"unknown type '{kind}'")
    counts["questions"] += 1
    if kind in ("mcq", "bug"):
        if not need(where, q, ["options"]) or "answer" not in q:
            return bad(where, "options or answer is missing")
        options = q["options"]
        if not 3 <= len(options) <= 5 or len(set(options)) != len(options):
            bad(where, "needs 3 to 5 different options")
        if not isinstance(q["answer"], int) or not 0 <= q["answer"] < len(options):
            return bad(where, "answer must be the position of an option")
    if kind == "mcq" and "output" in q:
        counts["questions run"] += 1
        expect_output(where, text(q["code"]), text(q["output"]))
        if not same(q["options"][q["answer"]].strip("`"), text(q["output"])):
            bad(where, "the right option does not match the real output")
    if kind == "predict" and need(where, q, ["code", "answer"]):
        counts["questions run"] += 1
        expect_output(where, text(q["code"]), text(q["answer"]))
    if kind == "blank" and need(where, q, ["code", "answer", "output"]):
        counts["questions run"] += 1
        code = text(q["code"])
        if code.count("____") != 1:
            bad(where, "code needs exactly one ____")
        for option in [q["answer"], *q.get("accept", [])]:
            expect_output(f"{where} with {option}", code.replace("____", option), text(q["output"]))
    if kind == "bug" and need(where, q, ["code", "fixed", "output"]):
        counts["questions run"] += 1
        expect_output(f"{where} fixed code", text(q["fixed"]), text(q["output"]))
        broken = run(text(q["code"]))
        found = broken["error"]["type"] if broken["error"] else None
        if found != q.get("error"):
            bad(where, f"expected error {q.get('error')}, got {found}")
        if not found and same(broken["out"], text(q["output"])):
            bad(where, "the code with the bug gives the right output")


def check_career(titles):
    data = json.loads((ROOT / "content/career.json").read_text(encoding="utf-8"))
    skills = [s for study in data["studies"] for s in study["skills"]]
    for skill in skills:
        if not isinstance(skill["demand"], int) or not 1 <= skill["demand"] <= 100:
            bad("career.json", f"{skill['id']} needs a demand from 1 to 100")
    everything = skills + data["other"]
    ids = [s["id"] for s in everything]
    if len(set(ids)) != len(ids):
        bad("career.json", "a skill id is used twice")
    words = [w for s in everything for w in s["words"]] + [w.lower() for w in data["not_covered"]]
    for word in {w for w in words if words.count(w) > 1}:
        bad("career.json", f"the word '{word}' is listed twice")
    for skill in everything:
        need(f"Skill {skill['id']}", skill, ["name", "lessons", "words"])
        for lesson in skill["lessons"]:
            if lesson not in titles:
                bad(f"Skill {skill['id']}", f"lesson {lesson} does not exist")
    for project in data["portfolio"]:
        need(f"Portfolio {project.get('id')}", project, ["id", "title", "build", "skills"])
        for skill in project["skills"]:
            if skill not in ids:
                bad(f"Portfolio {project['id']}", f"skill {skill} does not exist")
    for row in data["salary"]:
        for item in row["ranges"]:
            if item["source"] not in data["salary_sources"]:
                bad("career.json", f"source {item['source']} has no link")


def check_interview(titles, seen):
    data = json.loads((ROOT / "content/interview.json").read_text(encoding="utf-8"))
    counts["interview questions"] = len(data["questions"])
    if len(data["questions"]) != 60:
        bad("interview.json", "needs 60 questions")
    for q in data["questions"]:
        need(f"Interview {q.get('id')}", q, ["id", "topic", "question", "answer", "lesson"])
        if q["id"] in seen:
            bad("interview.json", f"id {q['id']} is used twice")
        seen.add(q["id"])
        if q["lesson"] not in titles:
            bad(f"Interview {q['id']}", f"lesson {q['lesson']} does not exist")


def check_task(task, where):
    if not need(where, task, TASK_FIELDS, may_be_empty=("starter",)):
        return
    tests = [{"name": t.get("name", ""), "code": text(t.get("code", ""))} for t in task["tests"]]
    if len(tests) < 3 or not all(t["name"] and t["code"] for t in tests):
        bad(where, "needs at least 3 tests, each with a name and code")
    counts["solutions"] += 1
    result = test(text(task["solution"]), tests)
    if result["error"]:
        bad(where, f"solution stopped with: {result['error']['text']}")
    for item in result["results"]:
        if not item["passed"]:
            bad(where, f"solution fails '{item['name']}': {item['message']}")
    starter = test(text(task["starter"]), tests)
    for item in starter["results"]:
        if item["passed"]:
            bad(where, f"blank starter passes '{item['name']}'")
    for number, wrong in enumerate(task["wrong_solutions"], 1):
        counts["wrong solutions"] += 1
        if all(item["passed"] for item in test(text(wrong), tests)["results"]):
            bad(where, f"wrong solution {number} passes every test")


def check_lesson(lesson, seen):
    where = f"Lesson {lesson.get('id', '?')}"
    if not need(where, lesson, LESSON_FIELDS):
        return
    counts["lessons"] += 1
    if lesson["task"].get("starter"):
        bad(where, "the lesson task must start with an empty editor")
    if "\n" in lesson["why"] or len(lesson["why"].split()) > 35:
        bad(where, "'why' must be one short line")
    concept = lesson["concept"]
    if need(f"{where} concept", concept, ["text", "make"], may_be_empty=("make",)):
        words = len(" ".join([*concept["text"], concept["make"]]).split())
        if words > 150:
            bad(where, f"concept has {words} words, the limit is 150")
    example = lesson["example"]
    if need(f"{where} example", example, ["code", "output"]):
        counts["examples"] += 1
        lines = [row for row in text(example["code"]).splitlines() if row.strip()]
        if not 5 <= len(lines) <= 15:
            bad(where, f"example has {len(lines)} lines, it needs 5 to 15")
        expect_output(f"{where} example", text(example["code"]), text(example["output"]))
    quiz = [q for q in lesson["questions"] if q.get("use") == "quiz"]
    reserve = [q for q in lesson["questions"] if q.get("use") == "reserve"]
    if len(quiz) != 5 or len(reserve) < 3 or len(quiz) + len(reserve) != len(lesson["questions"]):
        bad(where, f"needs 5 quiz and at least 3 reserve questions, has {len(quiz)} and {len(reserve)}")
    if {q.get("type") for q in quiz} != TYPES:
        bad(where, "the quiz must use all four question types")
    for q in lesson["questions"]:
        if q.get("id") in seen:
            bad(where, f"question id {q.get('id')} is used twice")
        seen.add(q.get("id"))
        check_question(q, f"Question {q.get('id', '?')}")
    check_task(lesson["task"], f"{where} task")
    if "laptop" in lesson and need(f"{where} laptop", lesson["laptop"], LAPTOP_FIELDS):
        for step in lesson["laptop"]["steps"]:
            need(f"{where} laptop step", step, ["text"])


def main():
    curriculum = json.loads((ROOT / "content/curriculum.json").read_text(encoding="utf-8"))
    seen = set()
    for unit in curriculum["units"]:
        if not unit["file"]:
            continue
        raw = (ROOT / unit["file"]).read_text(encoding="utf-8")
        if EMOJI.search(raw):
            bad(unit["file"], "contains an emoji")
        data = json.loads(raw)
        listed = [(x["id"], x["title"]) for x in unit["lessons"] if not x.get("todo")]
        written = [(x.get("id"), x.get("title")) for x in data["lessons"]]
        if listed != written:
            bad(unit["file"], "lesson ids or titles do not match curriculum.json")
        for lesson in data["lessons"]:
            check_lesson(lesson, seen)
        unfinished = any(x.get("todo") for x in unit["lessons"])  # its project comes with the last lesson
        if not unfinished and need(unit["file"], data, ["project"]):
            need(f"Unit {unit['id']} project", data["project"], ["title"])
            check_task(data["project"], f"Unit {unit['id']} project")
    titles = {x["id"] for unit in curriculum["units"] for x in unit["lessons"]}
    check_career(titles)
    check_interview(titles, seen)
    for name, number in counts.items():
        print(f"{name}: {number}")
    if problems:
        print(f"\nFAILED. {len(problems)} problem(s):")
        for item in problems:
            print("-", item)
        sys.exit(1)
    print("\nPASSED. No problems found.")


if __name__ == "__main__":
    main()
