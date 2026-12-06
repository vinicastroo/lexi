from __future__ import annotations

import pytest
from pydantic import ValidationError
from sqlalchemy.orm import Session

from lexi_api.enums import Language, Level, Theme
from lexi_api.models import AppSetting
from lexi_api.schemas import SettingsPatch
from lexi_api.services import settings as service


def test_defaults(session: Session) -> None:
    out = service.to_out(service.load(session))
    assert out.model_dump() == {
        "daily_goal": 30,
        "new_cards_per_day": 15,
        "desired_retention": 0.9,
        "level": "intermediate",
        "theme": "system",
        "language": "system",
        "tts_voice": None,
        "tts_rate": 1.0,
        "ai": {"model": "claude-haiku-5-5", "has_api_key": False, "api_key_hint": None},
    }


def test_patch_persists_only_the_given_fields(session: Session) -> None:
    service.patch(session, SettingsPatch(daily_goal=50, theme=Theme.DARK, level=Level.ADVANCED))
    result = service.patch(session, SettingsPatch(language=Language.PT_BR, tts_rate=1.25))
    assert (result.daily_goal, result.theme, result.level) == (50, Theme.DARK, Level.ADVANCED)
    assert (result.language, result.tts_rate, result.new_cards_per_day) == (
        Language.PT_BR,
        1.25,
        15,
    )
    assert service.load(session) == result


def test_the_api_key_is_masked_in_the_public_view(session: Session) -> None:
    key = "sk-ant-api03-SECRETSECRET-a1B2"
    result = service.patch(session, SettingsPatch(ai_api_key=f"  {key}  "))
    assert result.ai_api_key == key  # stored trimmed
    out = service.to_out(result)
    assert out.ai.has_api_key is True
    assert out.ai.api_key_hint == "…a1B2"
    assert "SECRET" not in out.model_dump_json()


@pytest.mark.parametrize("clearing", [None, "", "   "])
def test_the_api_key_can_be_cleared(session: Session, clearing: str | None) -> None:
    service.patch(session, SettingsPatch(ai_api_key="sk-ant-xyz1234"))
    result = service.patch(session, SettingsPatch.model_validate({"ai_api_key": clearing}))
    assert result.ai_api_key is None
    assert service.to_out(result).ai.has_api_key is False
    assert session.get(AppSetting, "ai_api_key") is None


def test_null_clears_the_voice_but_not_required_settings(session: Session) -> None:
    service.patch(session, SettingsPatch(tts_voice="Samantha", daily_goal=40))
    result = service.patch(
        session, SettingsPatch.model_validate({"tts_voice": None, "daily_goal": None})
    )
    assert result.tts_voice is None
    assert result.daily_goal == 40


def test_an_omitted_key_is_left_alone(session: Session) -> None:
    service.patch(session, SettingsPatch(ai_api_key="sk-ant-keep9999"))
    result = service.patch(session, SettingsPatch(ai_model="claude-sonnet-5-5"))
    assert result.ai_api_key == "sk-ant-keep9999"
    assert result.ai_model == "claude-sonnet-5-5"


@pytest.mark.parametrize(
    ("field", "good", "bad"),
    [
        ("daily_goal", [1, 500], [0, 501]),
        ("new_cards_per_day", [0, 200], [-1, 201]),
        ("desired_retention", [0.8, 0.97], [0.79, 0.98]),
        ("tts_rate", [0.5, 1.5], [0.49, 1.51]),
    ],
)
def test_bounds(field: str, good: list[float], bad: list[float]) -> None:
    for value in good:
        SettingsPatch.model_validate({field: value})
    for value in bad:
        with pytest.raises(ValidationError):
            SettingsPatch.model_validate({field: value})


def test_invalid_enum_values_are_rejected() -> None:
    with pytest.raises(ValidationError):
        SettingsPatch.model_validate({"theme": "sepia"})


def test_a_corrupt_stored_value_falls_back_to_the_default(session: Session) -> None:
    session.add_all(
        [
            AppSetting(key="daily_goal", value=100_000),
            AppSetting(key="theme", value="dark"),
            AppSetting(key="unknown_key", value=1),
        ]
    )
    session.commit()
    result = service.load(session)
    assert result.daily_goal == 30
    assert result.theme is Theme.DARK


def test_hint_for_short_and_missing_keys() -> None:
    assert service.api_key_hint(None) is None
    assert service.api_key_hint("") is None
    assert service.api_key_hint("abc") == "…abc"
