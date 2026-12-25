"""A small pretend website for the lessons. It works like the `requests` package.

The browser cannot open other websites, so lessons use `import fake_web as requests`.
On a laptop, `import requests` runs the same code with the real internet.
"""
import copy
import json as _json
from urllib.parse import parse_qsl, urlencode, urlsplit

SERVICES = [
    {"id": 1, "name": "Spa", "price": 900},
    {"id": 2, "name": "Haircut", "price": 300},
    {"id": 3, "name": "Facial", "price": 700},
    {"id": 4, "name": "Head massage", "price": 400},
]
REASONS = {200: "OK", 201: "Created", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found",
           405: "Method Not Allowed", 429: "Too Many Requests", 500: "Internal Server Error"}

calls = []  # every request, so a test can look at it
_leads = []
_busy = [0]


def reset():
    """Every run starts with the same website."""
    calls.clear()
    _leads[:] = [{"id": 1, "name": "Ravi"}]
    _busy[0] = 0


class RequestException(OSError):
    def __init__(self, *args, response=None):
        super().__init__(*args)
        self.response = response


class HTTPError(RequestException):
    pass


class ConnectionError(RequestException):  # the same name as in requests
    pass


class Timeout(RequestException):
    pass


class _Headers(dict):
    """Header names work in capital and small letters."""

    def __init__(self, data):
        super().__init__({key.lower(): value for key, value in data.items()})

    def __getitem__(self, key):
        return super().__getitem__(key.lower())

    def __contains__(self, key):
        return super().__contains__(key.lower())

    def get(self, key, default=None):
        return super().get(key.lower(), default)


class Response:
    def __init__(self, status_code, data, url="https://shop.test/", headers=None):
        self.status_code = status_code
        self.text = data if isinstance(data, str) else _json.dumps(data)
        self.url = url
        self.reason = REASONS.get(status_code, "")
        self.headers = _Headers(headers or {})

    @property
    def ok(self):
        return self.status_code < 400

    def json(self):
        return _json.loads(self.text)

    def raise_for_status(self):
        if not self.ok:
            side = "Client" if self.status_code < 500 else "Server"
            raise HTTPError(f"{self.status_code} {side} Error: {self.reason} for url: {self.url}", response=self)

    def __repr__(self):
        return f"<Response [{self.status_code}]>"


def _answer(method, path, query, headers, body):
    if path == "/services" and method == "GET":
        limit = float(query.get("max_price", "inf"))
        return 200, [item for item in SERVICES if item["price"] <= limit]
    if path.startswith("/services/") and method == "GET":
        found = [item for item in SERVICES if str(item["id"]) == path.split("/")[-1]]
        return (200, found[0]) if found else (404, {"error": "No service with this id"})
    if path == "/leads" and method == "GET":
        if headers.get("Authorization") != "Bearer demo-key":
            return 401, {"error": "Wrong or missing key"}
        return 200, _leads
    if path == "/leads" and method == "POST":
        if not isinstance(body, dict) or not body.get("name"):
            return 400, {"error": "name is missing"}
        _leads.append({"id": len(_leads) + 1, **body})
        return 201, _leads[-1]
    if path == "/busy" and method == "GET":
        _busy[0] += 1
        return (429, {"error": "Too many requests"}) if _busy[0] < 3 else (200, {"ok": True})
    if path == "/broken":
        return 500, "<h1>Server error</h1>"
    if path in ("/services", "/leads", "/busy"):
        return 405, {"error": f"{method} is not allowed here"}
    return 404, {"error": "Page not found"}


def request(method, url, params=None, json=None, headers=None, timeout=None):
    method = method.upper()
    if params:
        url += ("&" if "?" in url else "?") + urlencode(params)
    calls.append({"method": method, "url": url, "json": copy.deepcopy(json), "headers": dict(headers or {}), "timeout": timeout})
    parts = urlsplit(url)
    if parts.netloc != "shop.test":
        raise ConnectionError(f"Cannot reach {parts.netloc or url}. This page can only open https://shop.test")
    if parts.path == "/slow":
        raise Timeout(f"No answer from {url}")
    status, data = _answer(method, parts.path, dict(parse_qsl(parts.query)), _Headers(headers or {}), copy.deepcopy(json))
    return Response(status, data, url, {"Retry-After": "1"} if status == 429 else {})


def get(url, params=None, *, headers=None, timeout=None):
    return request("GET", url, params=params, headers=headers, timeout=timeout)


def post(url, *, json=None, params=None, headers=None, timeout=None):
    return request("POST", url, params=params, json=json, headers=headers, timeout=timeout)


reset()
