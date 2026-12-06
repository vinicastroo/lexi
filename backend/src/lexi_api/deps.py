"""FastAPI dependencies. Tests override these through ``app.dependency_overrides``."""

from __future__ import annotations

from datetime import timedelta
from typing import Annotated

import httpx
from fastapi import Depends, Request
from sqlalchemy.orm import Session

from .clock import Clock, StudyCalendar, Timing
from .config import Settings
from .db import get_session
from .services import settings as settings_service
from .services.ai import AnthropicCardGenerator, CardGenerator, MissingKeyGenerator
from .services.library import Library
from .services.settings import UserSettings

SessionDep = Annotated[Session, Depends(get_session)]


def get_config(request: Request) -> Settings:
    config: Settings = request.app.state.settings
    return config


def get_clock(request: Request) -> Clock:
    clock: Clock = request.app.state.clock
    return clock


def get_calendar(request: Request) -> StudyCalendar:
    calendar: StudyCalendar = request.app.state.calendar
    return calendar


def get_library(request: Request) -> Library:
    library: Library = request.app.state.library
    return library


def get_http_client(request: Request) -> httpx.AsyncClient:
    client: httpx.AsyncClient = request.app.state.http_client
    return client


ConfigDep = Annotated[Settings, Depends(get_config)]
ClockDep = Annotated[Clock, Depends(get_clock)]
LibraryDep = Annotated[Library, Depends(get_library)]
HttpClientDep = Annotated[httpx.AsyncClient, Depends(get_http_client)]


def get_timing(
    clock: ClockDep, calendar: Annotated[StudyCalendar, Depends(get_calendar)], config: ConfigDep
) -> Timing:
    return Timing(clock.now(), calendar, timedelta(minutes=config.learn_ahead_minutes))


TimingDep = Annotated[Timing, Depends(get_timing)]


def get_user_settings(session: SessionDep) -> UserSettings:
    return settings_service.load(session)


PrefsDep = Annotated[UserSettings, Depends(get_user_settings)]


def get_card_generator(prefs: PrefsDep) -> CardGenerator:
    """The Claude adapter, or a stand-in that fails with ``no_api_key``. Tests override this."""
    if not prefs.ai_api_key:
        return MissingKeyGenerator()
    return AnthropicCardGenerator(prefs.ai_api_key, prefs.ai_model)


GeneratorDep = Annotated[CardGenerator, Depends(get_card_generator)]
