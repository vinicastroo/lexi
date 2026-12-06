from __future__ import annotations

from fastapi import APIRouter, Response

from ..deps import ClockDep, GeneratorDep, SessionDep
from ..errors import AppError
from ..schemas import AiTestResult, SettingsOut, SettingsPatch
from ..services import cards
from ..services import settings as settings_service
from ..services.ai import map_anthropic_error

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("")
def get_settings(session: SessionDep) -> SettingsOut:
    return settings_service.to_out(settings_service.load(session))


@router.patch("")
def patch_settings(data: SettingsPatch, session: SessionDep) -> SettingsOut:
    return settings_service.to_out(settings_service.patch(session, data))


@router.post("/ai/test")
async def test_ai(generator: GeneratorDep) -> AiTestResult:
    """Tries a 1-token call. Always answers 200: the outcome is in ``ok`` and ``code``."""
    try:
        await generator.test()
    except Exception as exc:
        error = exc if isinstance(exc, AppError) else map_anthropic_error(exc)
        return AiTestResult(ok=False, code=error.code, message=error.message)
    return AiTestResult(ok=True, code="ok", message="Claude answered. The key works.")


@router.post("/reset-progress", status_code=204)
def reset_progress(session: SessionDep, clock: ClockDep) -> Response:
    """Every card goes back to new and the review history is deleted."""
    cards.reset_all_progress(session, clock.now())
    return Response(status_code=204)
