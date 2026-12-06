from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from ..deps import ConfigDep, HttpClientDep
from ..errors import error_responses
from ..schemas import LookupResult
from ..services import dictionary

router = APIRouter(prefix="/lookup", tags=["lookup"])


@router.get("", responses=error_responses(404, 502, 503))
async def lookup_word(
    word: Annotated[str, Query(min_length=1, max_length=100)],
    client: HttpClientDep,
    config: ConfigDep,
) -> LookupResult:
    return await dictionary.lookup(client, config, word)
