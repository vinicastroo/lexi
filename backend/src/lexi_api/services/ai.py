"""AI card generation with Claude (structured output) and a stable error mapping."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Protocol

import anthropic
import pydantic
from pydantic import BaseModel

from ..enums import Level
from ..errors import AppError
from ..schemas import GeneratedCard, GenerateOut
from .cards import normalize_front

logger = logging.getLogger(__name__)

MAX_TOKENS = 4096
MAX_PROMPT_FRONTS = 300
FIELD_LIMITS = {"front": 500, "back": 1000, "example": 1000, "phonetic": 120, "notes": 2000}

LEVEL_GUIDE = {
    Level.BASIC: "CEFR A1-A2: high-frequency words and very simple, short example sentences.",
    Level.INTERMEDIATE: (
        "CEFR B1-B2: useful collocations, phrasal verbs and everyday idioms; natural examples."
    ),
    Level.ADVANCED: "CEFR C1-C2: nuance, idioms, formal register and less common vocabulary.",
}

SYSTEM_PROMPT = """\
You are an English teacher for Brazilian Portuguese speakers who builds flashcards.
Write exactly {count} cards.
- front: the English word, phrasal verb or short phrase (lowercase unless a proper noun).
- back: a short meaning in Portuguese (Brazil).
- example: one natural English sentence that uses the front.
- phonetic: US IPA between slashes for words and short phrases, otherwise null.
- notes: optional, in Portuguese (false friends, register, irregular forms), otherwise null.
Level: {level_guide}
If the user's text is a list of words, make one card per word. If it is a topic or a passage, \
pick the most useful items from it.
Never repeat any of these fronts, they are already in the deck: {existing}"""


class GeneratedCardPayload(BaseModel):
    """One card as written by the model (the structured output schema)."""

    front: str
    back: str
    example: str | None = None
    phonetic: str | None = None
    notes: str | None = None


class CardsPayload(BaseModel):
    cards: list[GeneratedCardPayload]


@dataclass(frozen=True)
class GeneratedCards:
    cards: list[GeneratedCardPayload]
    model: str


class CardGenerator(Protocol):
    async def generate(
        self, text: str, count: int, level: Level, existing_fronts: list[str]
    ) -> GeneratedCards: ...

    async def test(self) -> None:
        """Make a 1-token call; raises ``AppError`` when the key or the service is not usable."""
        ...


def map_anthropic_error(exc: Exception) -> AppError:
    """Translate SDK failures into the API's error codes."""
    if isinstance(exc, AppError):
        return exc
    if isinstance(exc, anthropic.PaymentRequiredError):
        return AppError(402, "billing", "Claude reports a billing problem on this API key.")
    if isinstance(exc, anthropic.AuthenticationError | anthropic.PermissionDeniedError):
        return AppError(401, "invalid_api_key", "Claude rejected the API key.")
    if isinstance(
        exc,
        anthropic.RateLimitError
        | anthropic.OverloadedError
        | anthropic.ServiceUnavailableError
        | anthropic.InternalServerError,
    ):
        return AppError(503, "busy", "Claude is busy right now. Try again in a minute.")
    if isinstance(exc, anthropic.APIConnectionError):  # includes APITimeoutError
        return AppError(503, "offline", "Claude could not be reached. Are you offline?")
    if isinstance(exc, anthropic.APIStatusError):
        return AppError(502, "upstream_error", f"Claude answered with status {exc.status_code}.")
    if isinstance(exc, pydantic.ValidationError | ValueError | anthropic.AnthropicError):
        return AppError(502, "bad_output", "Claude's answer could not be read.")
    raise exc


class AnthropicCardGenerator:
    """Production generator. Pass ``http_client`` only in tests (mock transport)."""

    def __init__(
        self,
        api_key: str,
        model: str,
        *,
        http_client: anthropic.DefaultAsyncHttpxClient | None = None,
        max_retries: int = 1,
    ) -> None:
        self._model = model
        self._client = anthropic.AsyncAnthropic(
            api_key=api_key, max_retries=max_retries, timeout=60, http_client=http_client
        )

    async def generate(
        self, text: str, count: int, level: Level, existing_fronts: list[str]
    ) -> GeneratedCards:
        shown = existing_fronts[:MAX_PROMPT_FRONTS]
        system = SYSTEM_PROMPT.format(
            count=count,
            level_guide=LEVEL_GUIDE[level],
            existing=", ".join(shown) if shown else "(none)",
        )
        try:
            response = await self._client.messages.parse(
                model=self._model,
                max_tokens=MAX_TOKENS,
                system=system,
                messages=[{"role": "user", "content": text}],
                output_format=CardsPayload,
            )
        except Exception as exc:
            logger.warning("Claude call failed: %s", type(exc).__name__)
            raise map_anthropic_error(exc) from exc
        parsed = response.parsed_output
        if parsed is None or not parsed.cards:
            raise AppError(502, "bad_output", "Claude's answer could not be read.")
        return GeneratedCards(cards=parsed.cards, model=self._model)

    async def test(self) -> None:
        try:
            await self._client.messages.create(
                model=self._model, max_tokens=1, messages=[{"role": "user", "content": "ping"}]
            )
        except Exception as exc:
            raise map_anthropic_error(exc) from exc


class MissingKeyGenerator:
    """Stands in when no API key is stored, so every call fails with ``no_api_key``."""

    async def generate(
        self, text: str, count: int, level: Level, existing_fronts: list[str]
    ) -> GeneratedCards:
        raise self._error()

    async def test(self) -> None:
        raise self._error()

    @staticmethod
    def _error() -> AppError:
        return AppError(400, "no_api_key", "Add your Claude API key in Settings first.")


def _clip(value: str | None, field: str) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value[: FIELD_LIMITS[field]] or None


def build_output(result: GeneratedCards, count: int, existing: set[str]) -> GenerateOut:
    """Clean the model's cards, cap them at ``count`` and flag fronts the deck already has."""
    seen = set(existing)
    cards: list[GeneratedCard] = []
    for raw in result.cards:
        front, back = _clip(raw.front, "front"), _clip(raw.back, "back")
        if not front or not back:
            continue
        key = normalize_front(front)
        cards.append(
            GeneratedCard(
                front=front,
                back=back,
                example=_clip(raw.example, "example"),
                phonetic=_clip(raw.phonetic, "phonetic"),
                notes=_clip(raw.notes, "notes"),
                duplicate=key in seen,
            )
        )
        seen.add(key)
        if len(cards) == count:
            break
    if not cards:
        raise AppError(502, "bad_output", "Claude's answer could not be read.")
    return GenerateOut(cards=cards, requested=count, model=result.model)
