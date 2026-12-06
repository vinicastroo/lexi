"""User preferences stored as JSON values in ``app_settings`` (key masking included)."""

from __future__ import annotations

from typing import Annotated, Any

from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..enums import Language, Level, Theme
from ..models import AppSetting
from ..schemas import AiSettings, SettingsOut, SettingsPatch

DEFAULT_AI_MODEL = "claude-haiku-5-5"


class UserSettings(BaseModel):
    """Every stored preference with its default and bounds (the source of truth for both)."""

    daily_goal: Annotated[int, Field(ge=1, le=500)] = 30
    new_cards_per_day: Annotated[int, Field(ge=0, le=200)] = 15
    desired_retention: Annotated[float, Field(ge=0.80, le=0.97)] = 0.90
    level: Level = Level.INTERMEDIATE
    theme: Theme = Theme.SYSTEM
    language: Language = Language.SYSTEM
    tts_voice: str | None = None
    tts_rate: Annotated[float, Field(ge=0.5, le=1.5)] = 1.0
    ai_model: str = DEFAULT_AI_MODEL
    ai_api_key: str | None = None


def load(session: Session) -> UserSettings:
    """Read the settings. A stored value that no longer validates falls back to its default."""
    values: dict[str, Any] = {}
    for row in session.scalars(select(AppSetting)):
        if row.key not in UserSettings.model_fields:
            continue
        try:
            values[row.key] = getattr(UserSettings.model_validate({row.key: row.value}), row.key)
        except ValidationError:
            continue
    return UserSettings.model_validate(values)


def api_key_hint(key: str | None) -> str | None:
    return None if not key else f"…{key[-4:]}"


def to_out(settings: UserSettings) -> SettingsOut:
    """The public view. The API key is never included, only its presence and last 4 characters."""
    return SettingsOut(
        daily_goal=settings.daily_goal,
        new_cards_per_day=settings.new_cards_per_day,
        desired_retention=settings.desired_retention,
        level=settings.level,
        theme=settings.theme,
        language=settings.language,
        tts_voice=settings.tts_voice,
        tts_rate=settings.tts_rate,
        ai=AiSettings(
            model=settings.ai_model,
            has_api_key=bool(settings.ai_api_key),
            api_key_hint=api_key_hint(settings.ai_api_key),
        ),
    )


def _store(session: Session, key: str, value: Any) -> None:
    row = session.get(AppSetting, key)
    if row is None:
        session.add(AppSetting(key=key, value=value))
    else:
        row.value = value


def _clear(session: Session, key: str) -> None:
    row = session.get(AppSetting, key)
    if row is not None:
        session.delete(row)


def patch(session: Session, change: SettingsPatch) -> UserSettings:
    """Apply a partial update. ``null`` only clears the nullable settings (API key, voice)."""
    for name in change.model_fields_set:
        value = getattr(change, name)
        if name == "ai_api_key":
            if value:
                _store(session, "ai_api_key", value)
            else:
                _clear(session, "ai_api_key")
        elif name == "tts_voice":
            _store(session, "tts_voice", value)
        elif value is not None:
            _store(session, name, value.value if hasattr(value, "value") else value)
    session.commit()
    return load(session)
