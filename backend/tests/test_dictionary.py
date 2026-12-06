# ruff: noqa: RUF001
from __future__ import annotations

import json
from collections.abc import Callable
from typing import Any

import httpx
import pytest

from lexi_api.config import Settings
from lexi_api.errors import AppError
from lexi_api.services import dictionary

pytestmark = pytest.mark.anyio

ENTRY: list[dict[str, Any]] = [
    {
        "word": "bring",
        "phonetic": "",
        "phonetics": [
            {"text": "/brɪŋ/", "audio": ""},
            {"text": "/brɪŋ2/", "audio": "//ssl.gstatic.com/dictionary/bring.mp3"},
        ],
        "meanings": [
            {
                "partOfSpeech": "verb",
                "definitions": [
                    {
                        "definition": f"definition {i}",
                        **({"example": f"example {i}"} if i == 0 else {}),
                    }
                    for i in range(8)
                ],
            },
            {"partOfSpeech": "noun", "definitions": [{"definition": "a noun sense"}]},
        ],
    },
    {
        "word": "bring",
        "meanings": [
            {"partOfSpeech": "verb", "definitions": [{"definition": "from the second entry"}]},
            {"partOfSpeech": "adjective", "definitions": []},
        ],
    },
]
TRANSLATION = {"responseStatus": 200, "responseData": {"translatedText": "trazer", "match": 1}}


def make_client(handler: Callable[[httpx.Request], httpx.Response]) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def router(
    dictionary_response: httpx.Response | Exception,
    translation_response: httpx.Response | Exception,
) -> Callable[[httpx.Request], httpx.Response]:
    def handle(request: httpx.Request) -> httpx.Response:
        outcome = (
            dictionary_response
            if request.url.host == "api.dictionaryapi.dev"
            else translation_response
        )
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    return handle


def ok(payload: object) -> httpx.Response:
    return httpx.Response(200, json=payload)


async def run(
    dictionary_response: httpx.Response | Exception,
    translation_response: httpx.Response | Exception,
    word: str = "bring",
) -> Any:
    async with make_client(router(dictionary_response, translation_response)) as client:
        return await dictionary.lookup(client, Settings(), word)


async def test_maps_entry_and_translation() -> None:
    result = await run(ok(ENTRY), ok(TRANSLATION))
    assert result.word == "bring"
    assert result.translation == "trazer"
    assert result.source == "dictionaryapi.dev"
    assert result.phonetic == "/brɪŋ/"  # first phonetic text
    assert result.audio_url == "https://ssl.gstatic.com/dictionary/bring.mp3"  # first non-empty
    assert [m.part_of_speech for m in result.meanings] == ["verb", "noun"]  # empty part dropped
    verb = result.meanings[0]
    assert len(verb.definitions) == 5  # capped
    assert verb.definitions[0].example == "example 0"
    assert verb.definitions[1].example is None
    assert [d.definition for d in verb.definitions][:2] == ["definition 0", "definition 1"]


async def test_sends_the_word_and_language_pair() -> None:
    seen: list[httpx.Request] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return ok(ENTRY) if request.url.host == "api.dictionaryapi.dev" else ok(TRANSLATION)

    async with make_client(handle) as client:
        await dictionary.lookup(client, Settings(), "  bring up ")
    by_host = {request.url.host: request.url for request in seen}
    assert by_host["api.dictionaryapi.dev"].raw_path == b"/api/v2/entries/en/bring%20up"
    assert dict(by_host["api.mymemory.translated.net"].params) == {
        "q": "bring up",
        "langpair": "en|pt-BR",
    }


async def test_the_two_calls_run_concurrently() -> None:
    import asyncio

    started: list[str] = []
    both_started = asyncio.Event()

    async def handle(request: httpx.Request) -> httpx.Response:
        started.append(request.url.host)
        if len(started) == 2:
            both_started.set()
        await asyncio.wait_for(both_started.wait(), timeout=1)  # would hang if sequential
        return ok(ENTRY) if request.url.host == "api.dictionaryapi.dev" else ok(TRANSLATION)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        result = await dictionary.lookup(client, Settings(), "bring")
    assert result.translation == "trazer"


@pytest.mark.parametrize(
    "translation",
    [
        httpx.Response(500),
        httpx.Response(200, text="not json"),
        ok({"responseStatus": 403, "responseData": {"translatedText": "x"}}),
        ok({"responseStatus": 200}),
        ok({"responseStatus": 200, "responseData": {"translatedText": "  "}}),
        ok({"responseStatus": 200, "responseData": {"translatedText": "BRING"}}),  # unchanged
        ok([]),
        httpx.ConnectError("offline"),
        httpx.ReadTimeout("slow"),
    ],
)
async def test_translation_failing_alone_does_not_fail_the_lookup(
    translation: httpx.Response | Exception,
) -> None:
    result = await run(ok(ENTRY), translation)
    assert result.translation is None
    assert result.meanings


async def test_translation_status_may_be_a_string() -> None:
    translated = ok({"responseStatus": "200", "responseData": {"translatedText": "trazer"}})
    assert (await run(ok(ENTRY), translated)).translation == "trazer"


async def test_unknown_word_is_404() -> None:
    with pytest.raises(AppError) as error:
        await run(
            httpx.Response(404, json={"title": "No Definitions Found"}), ok(TRANSLATION), "zzz"
        )
    assert (error.value.status_code, error.value.code) == (404, "not_found")


@pytest.mark.parametrize("failure", [httpx.ConnectError("x"), httpx.ConnectTimeout("x")])
async def test_connection_errors_are_offline(failure: Exception) -> None:
    with pytest.raises(AppError) as error:
        await run(failure, ok(TRANSLATION))
    assert (error.value.status_code, error.value.code) == (503, "offline")


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(500),
        httpx.Response(429),
        httpx.Response(200, text="<html>"),
        ok({"not": "a list"}),
        ok([]),
        ok(["junk"]),
        ok([{"word": "x", "meanings": [{"partOfSpeech": "noun", "definitions": []}]}]),
        httpx.ReadTimeout("slow"),
    ],
)
async def test_other_failures_are_upstream_errors(response: httpx.Response | Exception) -> None:
    with pytest.raises(AppError) as error:
        await run(response, ok(TRANSLATION))
    assert (error.value.status_code, error.value.code) == (502, "upstream_error")


def test_parse_entries_tolerates_odd_shapes() -> None:
    entry = {
        "phonetics": ["junk", {"text": " /x/ "}],
        "meanings": ["junk", {"definitions": [{"definition": "d", "example": 3}, "junk"]}],
    }
    result = dictionary.parse_entries("fallback", [entry, "junk"])
    assert result.word == "fallback"
    assert result.phonetic == "/x/"
    assert result.meanings[0].part_of_speech == "other"
    assert result.meanings[0].definitions[0].example is None
    assert json.loads(result.model_dump_json())["audio_url"] is None
