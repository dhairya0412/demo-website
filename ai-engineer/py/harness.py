"""Runs learner code and hidden tests.

The browser worker and scripts/validate.py both use this file,
so a lesson behaves the same way in both places.
"""
import ast
import copy
import io
import json
import linecache
import os
import sys
import tempfile
import traceback
from contextlib import contextmanager, redirect_stderr, redirect_stdout

# Each run has its own folder. This keeps fake_web and fake_llm next to this file importable.
_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.append(_HERE)

FILENAME = "<your code>"
MAX_OUTPUT = 20000

HELP = {
    "NameError": "Python does not know this name. Check the spelling, or create it on an earlier line.",
    "TypeError": "Two types do not work together here. Use type() to check each value.",
    "ValueError": "The type is right but the value is not. For example, int('abc') cannot work.",
    "KeyError": "This key is not in the dictionary. Check the spelling, or use .get().",
    "IndexError": "This position is not in the list. Positions start at 0.",
    "AttributeError": "This value does not have that method. Check its type and the spelling.",
    "ZeroDivisionError": "You divided by zero. Check the value before you divide.",
    "IndentationError": "The spaces at the start of a line are wrong. Use 4 spaces inside a block.",
    "SyntaxError": "Python cannot read this line. Check quotes, brackets, commas and colons.",
    "JSONDecodeError": "This text is not correct JSON. Print it first. Check quotes, commas and extra text around it.",
    "FileNotFoundError": "This file does not exist. Check the name. Each run starts with an empty folder.",
    "OperationalError": "The database cannot run this SQL. Check the table name, the column names and the commas.",
    "ModuleNotFoundError": "This page has standard Python, pydantic, fake_web and fake_llm. Install other packages on your laptop.",
    "ValidationError": "The data does not fit your Pydantic model. The message names the field that is wrong.",
    "APIStatusError": "The API refused the request. The message says what is wrong with it.",
    "RequestException": "The web request failed. Check the address and the status code.",
    "EOFError": "input() does not work on this page. Put the value in a variable.",
}


class TooMuchOutput(BaseException):
    pass


class Fail(Exception):
    """A hidden test did not pass. The message is shown to the learner."""


class _Output(io.StringIO):
    size = 0

    def write(self, text):
        self.size += len(text)
        if self.size > MAX_OUTPUT:
            raise TooMuchOutput()
        return super().write(text)


def _describe(error, source):
    if isinstance(error, TooMuchOutput):
        return {
            "type": "TooMuchOutput",
            "line": None,
            "text": "Stopped. Your code printed too much text.",
            "help": "Check your loop. It may never end.",
        }
    name = type(error).__name__
    line = None
    if isinstance(error, SyntaxError):
        line = error.lineno
        message = error.msg
    else:
        message = str(error)
        for frame in traceback.extract_tb(error.__traceback__):
            if frame.filename == FILENAME:
                line = frame.lineno
    text = f"{name}: {message}" if message else name
    if line:
        rows = source.splitlines()
        code = rows[line - 1].strip() if 0 < line <= len(rows) else ""
        text = f"Line {line}: {code}\n{text}" if code else f"Line {line}\n{text}"
    base = next((c.__name__ for c in type(error).__mro__ if c.__name__ in HELP), None)
    return {"type": name, "line": line, "text": text, "help": HELP.get(base, "")}


@contextmanager
def _workspace():
    """An empty folder for the files that learner code writes. It is deleted at the end."""
    old = os.getcwd()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        os.chdir(folder)
        try:
            yield
        finally:
            os.chdir(old)


def _execute(source, tree=None):
    """Run code in a fresh namespace. Return (namespace, output, error)."""
    namespace = {"__name__": "__main__", "__builtins__": __builtins__}
    buffer = _Output()
    old_stdin, sys.stdin = sys.stdin, io.StringIO("")
    error = None
    linecache.cache.pop(FILENAME, None)
    if "fake_web" in sys.modules:
        sys.modules["fake_web"].reset()
    try:
        with redirect_stdout(buffer), redirect_stderr(buffer):
            exec(compile(tree or source, FILENAME, "exec"), namespace)
    except BaseException as problem:  # learner code may raise anything
        if not (isinstance(problem, SystemExit) and problem.code in (None, 0)):  # sys.exit(0) is a normal end
            error = _describe(problem, source)
    finally:
        sys.stdin = old_stdin
    return namespace, buffer.getvalue(), error


def run_code(source):
    with _workspace():
        _, output, error = _execute(source)
    return {"out": output, "error": error}


class _Swap(ast.NodeTransformer):
    """Replace the value of the first top-level assignment of each name."""

    def __init__(self, values):
        self.left = dict(values)

    def visit_Module(self, node):
        for item in node.body:
            if isinstance(item, ast.Assign) and len(item.targets) == 1:
                target = item.targets[0]
            elif isinstance(item, ast.AnnAssign) and item.value is not None:
                target = item.target
            else:
                continue
            if isinstance(target, ast.Name) and target.id in self.left:
                value = ast.parse(repr(self.left.pop(target.id)), mode="eval").body
                item.value = value
        return ast.fix_missing_locations(node)


class Result:
    def __init__(self, namespace, output):
        self._namespace = namespace
        self.out = output.strip()
        self.lines = [row.rstrip() for row in self.out.splitlines()]

    def var(self, name):
        if name not in self._namespace:
            raise Fail(f"Create a variable called {name}. Check the spelling.")
        return self._namespace[name]


def run_tests(source, tests):
    """Run the code, then every hidden test. Nothing stops at the first failure."""
    with _workspace():
        return _run_tests(source, tests)


def _run_tests(source, tests):
    namespace, output, error = _execute(source)
    answer = {"out": output, "error": error, "results": []}
    if error:
        answer["results"] = [
            {"name": t["name"], "passed": False, "message": "Not checked. Fix the error first."}
            for t in tests
        ]
        return answer

    def check(condition, message):
        if not condition:
            raise Fail(message)

    def run_with(**values):
        """Run the learner's code again with different starting values."""
        swap = _Swap(copy.deepcopy(values))
        tree = swap.visit(ast.parse(source, FILENAME))
        for name in swap.left:
            raise Fail(f"Create a variable called {name}. Check the spelling.")
        with _workspace():
            space, text, problem = _execute(source, tree)
        if problem:
            shown = ", ".join(f"{k} = {v!r}" for k, v in values.items())
            raise Fail(f"Your code stopped when {shown}. {problem['text']}")
        return Result(space, text)

    def call(name, /, *args, **kwargs):
        """Call a function or class the learner wrote. What it prints is dropped."""
        target = Result(namespace, output).var(name)
        shown = ", ".join([*map(repr, args), *(f"{k}={v!r}" for k, v in kwargs.items())])
        if not callable(target):
            raise Fail(f"{name} should be something you can call, like {name}({shown}). Yours is {target!r}.")
        try:
            with redirect_stdout(_Output()):
                return target(*args, **kwargs)
        except (Exception, SystemExit) as problem:
            raise Fail(f"{name}({shown}) stopped with {type(problem).__name__}: {problem}") from None

    for test in tests:
        main = Result(copy.copy(namespace), output)
        tools = {
            "var": main.var,
            "out": main.out,
            "lines": main.lines,
            "source": source,
            "check": check,
            "run_with": run_with,
            "call": call,
        }
        item = {"name": test["name"], "passed": True, "message": ""}
        try:
            with redirect_stdout(_Output()):
                exec(compile(test["code"], "<hidden test>", "exec"), tools)
        except Fail as problem:
            item.update(passed=False, message=str(problem))
        except (Exception, SystemExit) as problem:
            item.update(
                passed=False,
                message=f"This test stopped with {type(problem).__name__}: {problem}. Check your names, types and arguments.",
            )
        answer["results"].append(item)
    return answer


def handle(request):
    """Entry point for the browser worker. JSON in, JSON out."""
    job = json.loads(request)
    if job["type"] == "tests":
        return json.dumps(run_tests(job["code"], job["tests"]))
    return json.dumps(run_code(job["code"]))
