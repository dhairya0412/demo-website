"""A free stand-in for the `anthropic` package. It needs no key and no internet.

It has the same names, arguments, errors and reply shape as the real package.
On a laptop, only the import line changes. Two things exist only here:

- `Anthropic(replies=[...])`: the answers to give, in this order. An error in the
  list is raised. After the list, or without it, the fake makes a simple answer.
- `client.calls`: every request that was sent, so a test can look at it.

A token is counted as 4 letters. Real models count in their own way.
"""
import copy
import json
import re


class AnthropicError(Exception):
    pass


class APIError(AnthropicError):
    def __init__(self, message="The request failed"):
        super().__init__(message)
        self.message = message


class APIConnectionError(APIError):
    pass


class APITimeoutError(APIConnectionError):
    pass


class APIStatusError(APIError):
    status_code = 400


class BadRequestError(APIStatusError):
    status_code = 400


class AuthenticationError(APIStatusError):
    status_code = 401


class PermissionDeniedError(APIStatusError):
    status_code = 403


class NotFoundError(APIStatusError):
    status_code = 404


class RateLimitError(APIStatusError):
    status_code = 429


class InternalServerError(APIStatusError):
    status_code = 500


class OverloadedError(InternalServerError):
    status_code = 529


class _Data:
    def __init__(self, **values):
        self.__dict__.update(values)

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{k}={v!r}' for k, v in self.__dict__.items())})"


class TextBlock(_Data):
    pass


class ThinkingBlock(_Data):
    pass


class Usage(_Data):
    pass


class Message(_Data):
    pass


class reply:
    """A planned answer that ends in a special way, like reply("", stop_reason="refusal")."""

    def __init__(self, text="", stop_reason="end_turn"):
        self.text = text
        self.stop_reason = stop_reason


def _text(content):
    if isinstance(content, str):
        return content
    parts = [b if isinstance(b, dict) else vars(b) for b in content]
    return " ".join(b.get("text", "") for b in parts)


def _tokens(*texts):
    return sum(-(-len(t) // 4) for t in texts)


def _check(model, messages, max_tokens=1):
    if not isinstance(model, str) or not model.startswith("claude-"):
        raise NotFoundError(f"404 model: {model}")
    if isinstance(max_tokens, bool) or not isinstance(max_tokens, int) or max_tokens < 1:
        raise BadRequestError("400 max_tokens: must be a whole number, 1 or more")
    if not isinstance(messages, list) or not messages:
        raise BadRequestError("400 messages: needs a list with at least one message")
    for number, item in enumerate(messages):
        if not isinstance(item, dict) or set(item) != {"role", "content"}:
            raise BadRequestError(f"400 messages.{number}: needs a dictionary with role and content")
        if item["role"] not in ("user", "assistant", "system"):
            raise BadRequestError(f"400 messages.{number}.role: must be user or assistant, not {item['role']!r}")
        if not isinstance(item["content"], (str, list)) or not item["content"]:
            raise BadRequestError(f"400 messages.{number}.content: must be text that is not empty")
    if messages[0]["role"] != "user":
        raise BadRequestError("400 messages: the first message must have the role user")
    if messages[-1]["role"] == "assistant":
        raise BadRequestError("400 messages: the last message must have the role user")


def _brain(messages):
    said = [_text(m["content"]) for m in messages if m["role"] == "user"]
    if re.search(r"what(?: is|'s) my name", said[-1], re.I):
        names = re.findall(r"my name is (\w+)", " ".join(said), re.I)
        return f"Your name is {names[-1]}." if names else "I do not know your name."
    return f"You said: {said[-1]}"


class _Messages:
    def __init__(self, client):
        self._client = client

    def count_tokens(self, *, model, messages, system=""):
        _check(model, messages)
        return _Data(input_tokens=_tokens(system, *(_text(m["content"]) for m in messages)))

    def create(self, *, model, max_tokens, messages, system="", output_config=None, thinking=None,
               stop_sequences=None, metadata=None, timeout=None):
        client = self._client
        for left in range(client.max_retries, -1, -1):
            client.calls.append({"model": model, "max_tokens": max_tokens, "messages": copy.deepcopy(messages), "system": system})
            _check(model, messages, max_tokens)
            if not isinstance(system, str):
                raise BadRequestError("400 system: must be text")
            plan = client._replies.pop(0) if client._replies else _brain(messages)
            if not isinstance(plan, Exception):
                break
            # Like the real package: try again after a rate limit, a server error or a lost connection.
            again = isinstance(plan, APIConnectionError) or getattr(plan, "status_code", 0) in (429, 500, 529)
            if not (again and left):
                raise plan
        if not isinstance(plan, reply):
            plan = reply(plan if isinstance(plan, str) else json.dumps(plan, ensure_ascii=False))
        words, reason = plan.text, plan.stop_reason
        if _tokens(words) > max_tokens:
            words, reason = words[:max_tokens * 4], "max_tokens"
        content = [ThinkingBlock(type="thinking", thinking="", signature="fake")]
        if words:
            content.append(TextBlock(type="text", text=words))
        sent = _tokens(system, *(_text(m["content"]) for m in messages))
        return Message(id=f"msg_{len(client.calls)}", type="message", role="assistant", model=model, content=content,
                       stop_reason=reason, usage=Usage(input_tokens=sent, output_tokens=_tokens(words)))

    def parse(self, *, output_format, **request):
        """The answer is checked with a Pydantic model. The result is in .parsed_output."""
        message = self.create(**request)
        words = "".join(b.text for b in message.content if b.type == "text")
        message.parsed_output = output_format.model_validate_json(words) if words else None
        return message


class Anthropic:
    def __init__(self, *, api_key=None, max_retries=2, timeout=None, replies=()):
        self.max_retries = max_retries
        self.calls = []
        self._replies = list(replies)
        self.messages = _Messages(self)

    def __repr__(self):
        return "Anthropic()"
