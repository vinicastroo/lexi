"""Bearer-token protection for the API."""

from __future__ import annotations

import hmac

from fastapi import Request

from .errors import AppError


def require_token(request: Request) -> None:
    """Dependency: when ``api_token`` is configured, demand ``Authorization: Bearer <token>``."""
    expected: str | None = request.app.state.settings.api_token
    if not expected:
        return
    header = request.headers.get("authorization", "")
    scheme, _, supplied = header.partition(" ")
    if scheme.lower() != "bearer" or not hmac.compare_digest(
        supplied.strip().encode(), expected.encode()
    ):
        raise AppError(401, "unauthorized", "Missing or invalid API token.")
