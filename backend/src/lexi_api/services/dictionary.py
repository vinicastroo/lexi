"""Word lookup: dictionaryapi.dev for the entry, MyMemory for a suggested translation."""

from __future__ import annotations

import asyncio
import logging
from typing import Any
from urllib.parse import quote

import httpx

from ..config import Settings
from ..errors import AppError
from ..schemas import Definition, LookupResult, Meaning

logger = logging.getLogger(__name__)

MAX_DEFINITIONS_PER_PART = 5
DICTIONARY_TIMEOUT = 8.0
TRANSLATION_TIMEOUT = 4.0
SOURCE = "dictionaryapi.dev"


def _offline() -> AppError:
    return AppError(503, "offline", "The dictionary could not be reached. Are you offline?")


def _upstream(detail: str) -> AppError:
    return AppError(502, "upstream_error", f"The dictionary answered badly: {detail}.")


def _clean(value: object) -> str | None:
    return value.strip() or None if isinstance(value, str) else None


def _audio(url: str) -> str:
    return f"https:{url}" if url.startswith("//") else url


def parse_entries(word: str, entries: Any) -> LookupResult:
    """Map the dictionaryapi.dev payload (a list of entries) to ``LookupResult``."""
    if not isinstance(entries, list) or not entries:
        raise _upstream("unexpected payload")
    phonetic: str | None = None
    audio: str | None = None
    parts: dict[str, list[Definition]] = {}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        phonetic = phonetic or _clean(entry.get("phonetic"))
        for item in entry.get("phonetics") or []:
            if not isinstance(item, dict):
                continue
            phonetic = phonetic or _clean(item.get("text"))
            url = _clean(item.get("audio"))
            audio = audio or (_audio(url) if url else None)
        for meaning in entry.get("meanings") or []:
            if not isinstance(meaning, dict):
                continue
            part = _clean(meaning.get("partOfSpeech")) or "other"
            bucket = parts.setdefault(part, [])
            for definition in meaning.get("definitions") or []:
                text = (
                    _clean(definition.get("definition")) if isinstance(definition, dict) else None
                )
                if text and len(bucket) < MAX_DEFINITIONS_PER_PART:
                    bucket.append(
                        Definition(definition=text, example=_clean(definition.get("example")))
                    )
    meanings = [Meaning(part_of_speech=p, definitions=d) for p, d in parts.items() if d]
    if not meanings:
        raise _upstream("no definitions")
    first = entries[0]
    headword = _clean(first.get("word")) if isinstance(first, dict) else None
    return LookupResult(
        word=headword or word,
        phonetic=phonetic,
        audio_url=audio,
        meanings=meanings,
        translation=None,
        source=SOURCE,
    )


async def _fetch_entries(client: httpx.AsyncClient, settings: Settings, word: str) -> LookupResult:
    url = f"{settings.dictionary_url}{quote(word, safe='')}"
    try:
        response = await client.get(url, timeout=DICTIONARY_TIMEOUT)
    except (httpx.ConnectError, httpx.ConnectTimeout, httpx.NetworkError) as exc:
        raise _offline() from exc
    except httpx.HTTPError as exc:
        raise _upstream(type(exc).__name__) from exc
    if response.status_code == 404:
        raise AppError(404, "not_found", f"No dictionary entry for '{word}'.")
    if response.status_code != 200:
        raise _upstream(f"status {response.status_code}")
    try:
        payload = response.json()
    except ValueError as exc:
        raise _upstream("invalid JSON") from exc
    return parse_entries(word, payload)


async def _fetch_translation(
    client: httpx.AsyncClient, settings: Settings, word: str
) -> str | None:
    """Best effort: any failure means "no suggestion"."""
    try:
        response = await client.get(
            settings.translate_url,
            params={"q": word, "langpair": "en|pt-BR"},
            timeout=TRANSLATION_TIMEOUT,
        )
        if response.status_code != 200:
            return None
        payload = response.json()
        if str(payload.get("responseStatus")) != "200":
            return None
        text = _clean(payload["responseData"]["translatedText"])
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        logger.info("Translation unavailable for %r", word)
        return None
    if text is None or text.casefold() == word.casefold():
        return None
    return text


async def lookup(client: httpx.AsyncClient, settings: Settings, word: str) -> LookupResult:
    word = word.strip()
    result, translation = await asyncio.gather(
        _fetch_entries(client, settings, word), _fetch_translation(client, settings, word)
    )
    return result.model_copy(update={"translation": translation})
