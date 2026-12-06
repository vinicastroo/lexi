"""Application factory."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.routing import APIRoute

from . import __version__
from .clock import Clock, StudyCalendar, SystemClock
from .config import Settings
from .db import make_engine, make_session_factory, run_migrations
from .errors import register_error_handlers
from .routers import ai, cards, decks, health, io, library, lookup, settings, stats, study
from .security import require_token
from .services.library import Library

logger = logging.getLogger(__name__)

HTTP_TIMEOUT = httpx.Timeout(10.0, connect=4.0)


def _operation_id(route: APIRoute) -> str:
    """Readable operation ids (``list_decks``) for the generated TypeScript client."""
    return route.name


def create_app(settings_: Settings | None = None, clock: Clock | None = None) -> FastAPI:
    config = settings_ or Settings()
    engine = make_engine(config.db_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        config.data_dir.mkdir(parents=True, exist_ok=True)
        run_migrations(config.db_url)
        async with httpx.AsyncClient(
            timeout=HTTP_TIMEOUT, headers={"User-Agent": f"lexi-api/{__version__}"}
        ) as client:
            app.state.http_client = client
            logger.info("Lexi engine ready (data in %s)", config.data_dir.resolve())
            yield
        engine.dispose()

    app = FastAPI(
        title="Lexi API",
        version=__version__,
        description="Local engine of the Lexi flashcard app: decks, cards, FSRS study, stats.",
        lifespan=lifespan,
        generate_unique_id_function=_operation_id,
        separate_input_output_schemas=False,
    )
    app.state.settings = config
    app.state.clock = clock or SystemClock()
    app.state.calendar = StudyCalendar.from_name(config.timezone, config.day_start_hour)
    app.state.library = Library(config.library_dir)
    app.state.session_factory = make_session_factory(engine)
    app.state.engine = engine

    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_methods=["*"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition"],
    )
    register_error_handlers(app)

    api = APIRouter(prefix="/api")
    api.include_router(health.router)  # public
    protected = APIRouter(dependencies=[Depends(require_token)])
    for module in (decks, cards, library, study, stats, settings, lookup, ai, io):
        protected.include_router(module.router)
    api.include_router(protected)
    app.include_router(api)
    return app
