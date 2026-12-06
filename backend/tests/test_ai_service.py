# ruff: noqa: RUF001
from __future__ import annotations

import json
from collections.abc import Callable
from typing import Any

import anthropic
import httpx2
import pytest

from lexi_api.enums import Level
from lexi_api.errors import AppError
from lexi_api.services import ai

pytestmark = pytest.mark.anyio

CARDS = {
    "cards": [
        {
            "front": "bring up",
            "back": "mencionar",
            "example": "She brought it up.",
            "phonetic": "/brɪŋ ʌp/",
            "notes": None,
        },
        {"front": "give up", "back": "desistir", "example": "Never give up.", "phonetic": None},
    ]
}


def message(text: str) -> dict[str, Any]:
    return {
        "id": "msg_test",
        "type": "message",
        "role": "assistant",
        "model": "claude-haiku-5-5",
        "content": [{"type": "text", "text": text}],
        "stop_reason": "end_turn",
        "stop_sequence": None,
        "usage": {"input_tokens": 10, "output_tokens": 10},
    }


def error_body(kind: str) -> dict[str, Any]:
    return {"type": "error", "error": {"type": kind, "message": f"{kind} happened"}}


def generator(handler: Callable[[httpx2.Request], httpx2.Response]) -> ai.AnthropicCardGenerator:
    client = anthropic.DefaultAsyncHttpxClient(transport=httpx2.MockTransport(handler))
    return ai.AnthropicCardGenerator(
        "sk-ant-test", "claude-haiku-5-5", http_client=client, max_retries=0
    )


def respond(status: int, kind: str) -> Callable[[httpx2.Request], httpx2.Response]:
    return lambda _request: httpx2.Response(status, json=error_body(kind))


async def test_generate_sends_the_prompt_and_reads_structured_output() -> None:
    seen: list[dict[str, Any]] = []

    def handle(request: httpx2.Request) -> httpx2.Response:
        seen.append(json.loads(request.content))
        return httpx2.Response(200, json=message(json.dumps(CARDS)))

    result = await generator(handle).generate(
        "phrasal verbs", 2, Level.INTERMEDIATE, ["look up", "take off"]
    )
    assert [c.front for c in result.cards] == ["bring up", "give up"]
    assert result.model == "claude-haiku-5-5"
    body = seen[0]
    assert body["model"] == "claude-haiku-5-5"
    assert body["max_tokens"] == 4096
    assert body["messages"] == [{"role": "user", "content": "phrasal verbs"}]
    assert "exactly 2 cards" in body["system"]
    assert "look up, take off" in body["system"]
    assert "B1-B2" in body["system"]
    assert "Brazilian Portuguese" in body["system"]


async def test_empty_deck_says_none_in_the_prompt() -> None:
    seen: list[str] = []

    def handle(request: httpx2.Request) -> httpx2.Response:
        seen.append(json.loads(request.content)["system"])
        return httpx2.Response(200, json=message(json.dumps(CARDS)))

    await generator(handle).generate("x", 5, Level.BASIC, [])
    assert "(none)" in seen[0]


@pytest.mark.parametrize(
    ("status", "kind", "http_status", "code"),
    [
        (401, "authentication_error", 401, "invalid_api_key"),
        (403, "permission_error", 401, "invalid_api_key"),
        (402, "billing_error", 402, "billing"),
        (429, "rate_limit_error", 503, "busy"),
        (529, "overloaded_error", 503, "busy"),
        (503, "api_error", 503, "busy"),
        (500, "api_error", 503, "busy"),
        (404, "not_found_error", 502, "upstream_error"),
        (400, "invalid_request_error", 502, "upstream_error"),
    ],
)
async def test_http_errors_map_to_api_errors(
    status: int, kind: str, http_status: int, code: str
) -> None:
    with pytest.raises(AppError) as error:
        await generator(respond(status, kind)).generate("x", 5, Level.BASIC, [])
    assert (error.value.status_code, error.value.code) == (http_status, code)
    with pytest.raises(AppError) as tested:
        await generator(respond(status, kind)).test()
    assert (tested.value.status_code, tested.value.code) == (http_status, code)


@pytest.mark.parametrize(
    "failure", [httpx2.ConnectError("no network"), httpx2.ReadTimeout("too slow")]
)
async def test_connection_problems_are_offline(failure: Exception) -> None:
    def handle(_request: httpx2.Request) -> httpx2.Response:
        raise failure

    with pytest.raises(AppError) as error:
        await generator(handle).generate("x", 5, Level.BASIC, [])
    assert (error.value.status_code, error.value.code) == (503, "offline")


@pytest.mark.parametrize("text", ["I am not JSON", json.dumps({"cards": "wrong"}), "{}"])
async def test_unreadable_output_is_bad_output(text: str) -> None:
    with pytest.raises(AppError) as error:
        await generator(lambda _r: httpx2.Response(200, json=message(text))).generate(
            "x", 5, Level.BASIC, []
        )
    assert (error.value.status_code, error.value.code) == (502, "bad_output")


async def test_empty_cards_is_bad_output() -> None:
    handler = lambda _r: httpx2.Response(200, json=message(json.dumps({"cards": []})))  # noqa: E731
    with pytest.raises(AppError) as error:
        await generator(handler).generate("x", 5, Level.BASIC, [])
    assert error.value.code == "bad_output"


async def test_connection_test_makes_a_one_token_call() -> None:
    seen: list[dict[str, Any]] = []

    def handle(request: httpx2.Request) -> httpx2.Response:
        seen.append(json.loads(request.content))
        return httpx2.Response(200, json=message("pong"))

    await generator(handle).test()
    assert seen[0]["max_tokens"] == 1


def test_unknown_exceptions_are_not_swallowed() -> None:
    with pytest.raises(RuntimeError):
        ai.map_anthropic_error(RuntimeError("boom"))
    existing = AppError(400, "x", "y")
    assert ai.map_anthropic_error(existing) is existing


async def test_missing_key_generator_fails_with_no_api_key() -> None:
    missing = ai.MissingKeyGenerator()
    for call in (missing.test(), missing.generate("x", 5, Level.BASIC, [])):
        with pytest.raises(AppError) as error:
            await call
        assert (error.value.status_code, error.value.code) == (400, "no_api_key")


# --- cleaning the model's output ------------------------------------------------------------


def generated(*fronts: str) -> ai.GeneratedCards:
    return ai.GeneratedCards(
        cards=[ai.GeneratedCardPayload(front=f, back=f"{f} pt") for f in fronts], model="m"
    )


def test_duplicates_are_marked_not_removed() -> None:
    output = ai.build_output(generated("Bring Up", "give up", "bring  up"), 5, {"bring up"})
    assert [(c.front, c.duplicate) for c in output.cards] == [
        ("Bring Up", True),  # already in the deck
        ("give up", False),
        ("bring  up", True),  # repeated inside the answer
    ]
    assert (output.requested, output.model) == (5, "m")


def test_output_is_capped_trimmed_and_clipped() -> None:
    long_note = "n" * 3000
    result = ai.GeneratedCards(
        cards=[
            ai.GeneratedCardPayload(
                front="  a  ", back=" b ", example="  ", phonetic="", notes=long_note
            ),
            ai.GeneratedCardPayload(front="", back="skipped"),
            ai.GeneratedCardPayload(front="no back", back="  "),
            ai.GeneratedCardPayload(front="c", back="d"),
            ai.GeneratedCardPayload(front="e", back="f"),
        ],
        model="m",
    )
    output = ai.build_output(result, 2, set())
    assert [c.front for c in output.cards] == ["a", "c"]  # blanks skipped, capped at 2
    first = output.cards[0]
    assert (first.back, first.example, first.phonetic) == ("b", None, None)
    assert first.notes is not None
    assert len(first.notes) == 2000


def test_nothing_usable_is_bad_output() -> None:
    with pytest.raises(AppError) as error:
        ai.build_output(generated("", " "), 5, set())
    assert error.value.code == "bad_output"
