from __future__ import annotations

from fastapi import APIRouter

from ..deps import GeneratorDep, SessionDep
from ..errors import error_responses
from ..schemas import GenerateIn, GenerateOut
from ..services import ai, cards

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/generate", responses=error_responses(400, 401, 402, 404, 502, 503))
async def generate_cards(
    data: GenerateIn, session: SessionDep, generator: GeneratorDep
) -> GenerateOut:
    cards.require_deck(session, data.deck_id)
    existing = cards.existing_fronts(session, data.deck_id)
    fronts = cards.recent_fronts(session, data.deck_id, ai.MAX_PROMPT_FRONTS)
    result = await generator.generate(data.text, data.count, data.level, fronts)
    return ai.build_output(result, data.count, set(existing))
