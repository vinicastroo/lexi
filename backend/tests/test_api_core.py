from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from lexi_api import __version__
from lexi_api.clock import FixedClock
from lexi_api.config import Settings
from lexi_api.main import create_app
from lexi_api.openapi import build_schema, render

ORIGIN = "http://localhost:5173"


@pytest.fixture
def secured(settings: Settings, clock: FixedClock):  # type: ignore[no-untyped-def]
    protected = settings.model_copy(update={"api_token": "s3cret-token"})
    with TestClient(create_app(protected, clock=clock)) as test_client:
        yield test_client


def test_health_reports_the_version(client: TestClient) -> None:
    assert client.get("/api/health").json() == {"status": "ok", "version": __version__}


def test_everything_is_open_without_a_token(client: TestClient) -> None:
    assert client.get("/api/decks").status_code == 200


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Bearer nope"},
        {"Authorization": "Basic s3cret-token"},
        {"Authorization": "s3cret-token"},
        {"Authorization": "Bearer "},
    ],
)
def test_protected_routes_need_the_token(secured: TestClient, headers: dict[str, str]) -> None:
    response = secured.get("/api/decks", headers=headers)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "unauthorized"


@pytest.mark.parametrize(
    "path", ["/api/decks", "/api/settings", "/api/stats/overview", "/api/library", "/api/export"]
)
def test_every_data_route_is_protected(secured: TestClient, path: str) -> None:
    assert secured.get(path).status_code == 401
    assert secured.get(path, headers={"Authorization": "Bearer s3cret-token"}).status_code == 200


def test_health_and_a_valid_token_pass(secured: TestClient) -> None:
    assert secured.get("/api/health").status_code == 200
    assert (
        secured.get("/api/decks", headers={"Authorization": "Bearer s3cret-token"}).status_code
        == 200
    )
    assert (
        secured.get("/api/decks", headers={"Authorization": "bearer s3cret-token"}).status_code
        == 200
    )


def test_cors_preflight_passes_without_a_token(secured: TestClient) -> None:
    response = secured.options(
        "/api/decks",
        headers={
            "Origin": ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ORIGIN
    allowed = response.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed
    assert "content-type" in allowed
    assert "POST" in response.headers["access-control-allow-methods"]


def test_cors_rejects_unknown_origins(client: TestClient) -> None:
    response = client.options(
        "/api/decks",
        headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_cors_headers_on_real_responses_and_downloads_are_readable(client: TestClient) -> None:
    deck = client.post("/api/decks", json={"name": "d", "color": "sky", "cover": "work"}).json()
    response = client.get(f"/api/decks/{deck['id']}/export", headers={"Origin": ORIGIN})
    assert response.headers["access-control-allow-origin"] == ORIGIN
    assert "content-disposition" in response.headers["access-control-expose-headers"].lower()


def test_cors_origins_can_come_from_a_comma_separated_variable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LEXI_CORS_ORIGINS", "app://lexi, http://localhost:5173")
    assert Settings().cors_origins == ["app://lexi", "http://localhost:5173"]


def test_unknown_routes_and_methods_use_the_error_shape(client: TestClient) -> None:
    missing = client.get("/api/nope")
    assert missing.status_code == 404
    assert missing.json()["detail"]["code"] == "not_found"
    wrong = client.delete("/api/health")
    assert wrong.status_code == 405
    assert wrong.json()["detail"]["code"] == "method_not_allowed"


def test_validation_errors_keep_fastapis_default_shape(client: TestClient) -> None:
    response = client.post("/api/decks", json={"name": "", "color": "pink", "cover": "work"})
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert {tuple(item["loc"]) for item in detail} >= {("body", "name"), ("body", "color")}


def test_unexpected_errors_become_a_clean_500(settings: Settings, clock: FixedClock) -> None:
    app: FastAPI = create_app(settings, clock=clock)

    @app.get("/api/boom")
    def boom() -> None:
        raise RuntimeError("secret internals")

    with TestClient(app, raise_server_exceptions=False) as test_client:
        response = test_client.get("/api/boom")
    assert response.status_code == 500
    assert response.json() == {
        "detail": {"code": "internal_error", "message": "Something went wrong."}
    }


def test_the_committed_openapi_file_is_up_to_date() -> None:
    committed = Path(__file__).resolve().parent.parent / "openapi.json"
    assert committed.read_text(encoding="utf-8") == render(build_schema()), (
        "openapi.json is stale: run `uv run python -m lexi_api.openapi openapi.json`"
    )


def test_openapi_has_stable_schema_and_operation_names() -> None:
    schema = build_schema()
    names = set(schema["components"]["schemas"])  # type: ignore[index, arg-type]
    expected = {
        "DeckOut",
        "DeckCounts",
        "CardOut",
        "CardPage",
        "StudyNext",
        "StudyCard",
        "ReviewOut",
        "StatsOverview",
        "SettingsOut",
        "LookupResult",
        "GenerateOut",
        "ImportResult",
        "ImportError",
        "LibraryDeckOut",
        "Health",
        "DuplicateCheck",
        "AiTestResult",
        "UndoOut",
        "ActivityDay",
    }
    assert expected <= names
    assert not any(name.endswith(("-Input", "-Output")) for name in names)
    operations = {
        op["operationId"]
        for path in schema["paths"].values()  # type: ignore[union-attr]
        for op in path.values()
    }
    assert {"list_decks", "next_card", "review_card", "install_deck"} <= operations
    assert json.loads(render(schema)) == schema
