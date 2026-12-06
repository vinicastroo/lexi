"""One error shape for the whole API: ``{"detail": {"code", "message", ...extra}}``."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)

_HTTP_CODES = {
    401: "unauthorized",
    404: "not_found",
    405: "method_not_allowed",
    413: "file_too_large",
}


class AppError(Exception):
    """A handled failure that becomes a JSON error response."""

    def __init__(self, status_code: int, code: str, message: str, **extra: Any) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.extra = extra

    def detail(self) -> dict[str, Any]:
        return {"code": self.code, "message": self.message, **self.extra}


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    """Documented shape of every non-2xx response (extra keys such as ``deck_id`` may appear)."""

    detail: ErrorDetail


# Python 3.13 renamed some ``http.HTTPStatus`` phrases (413 is "Content Too Large" per RFC 9110,
# "Request Entity Too Large" before). FastAPI copies the phrase into the schema, so pin it here
# to keep ``openapi.json`` the same whichever Python generates it.
_STABLE_DESCRIPTIONS = {413: "Content Too Large"}


def error_responses(*statuses: int) -> dict[int | str, dict[str, Any]]:
    """OpenAPI ``responses`` entries so the generated client knows the error shape."""
    responses: dict[int | str, dict[str, Any]] = {}
    for status in statuses:
        entry: dict[str, Any] = {"model": ErrorResponse}
        if status in _STABLE_DESCRIPTIONS:
            entry["description"] = _STABLE_DESCRIPTIONS[status]
        responses[status] = entry
    return responses


def not_found(code: str, what: str, identifier: object) -> AppError:
    return AppError(404, code, f"{what} {identifier} was not found.")


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail()})

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = _HTTP_CODES.get(exc.status_code, "http_error")
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": {"code": code, "message": message}},
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error", exc_info=exc)
        return JSONResponse(
            status_code=500,
            content={"detail": {"code": "internal_error", "message": "Something went wrong."}},
        )
