# ruff: noqa: RUF001
from __future__ import annotations

import io
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from lexi_api.clock import FixedClock
from tests.conftest import create_card_via_api, create_deck_via_api


def test_deck_crud(client: TestClient) -> None:
    deck = create_deck_via_api(
        client, "Phrasal verbs", description="For meetings", topic="work", level="basic"
    )
    assert deck["counts"]["total"] == 0
    assert (deck["topic"], deck["level"], deck["library_key"]) == ("work", "basic", None)

    assert client.get(f"/api/decks/{deck['id']}").json()["name"] == "Phrasal verbs"
    patched = client.patch(
        f"/api/decks/{deck['id']}", json={"name": "Renamed", "level": None, "color": "rose"}
    ).json()
    assert (patched["name"], patched["level"], patched["color"], patched["topic"]) == (
        "Renamed",
        None,
        "rose",
        "work",
    )

    second = create_deck_via_api(client, "Second")
    assert [d["name"] for d in client.get("/api/decks").json()] == ["Renamed", "Second"]
    assert client.delete(f"/api/decks/{second['id']}").status_code == 204
    assert [d["id"] for d in client.get("/api/decks").json()] == [deck["id"]]


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("get", "/api/decks/99"),
        ("patch", "/api/decks/99"),
        ("delete", "/api/decks/99"),
        ("get", "/api/decks/99/cards"),
        ("get", "/api/decks/99/export"),
    ],
)
def test_unknown_deck_is_404(client: TestClient, method: str, path: str) -> None:
    response = client.request(method, path, json={} if method == "patch" else None)
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "deck_not_found"


@pytest.mark.parametrize(
    "body",
    [
        {"name": "x" * 81, "color": "sky", "cover": "work"},
        {"name": "ok", "color": "sky", "cover": "unicorn"},
        {"name": "ok", "color": "sky", "cover": "work", "level": "expert"},
        {"name": "ok", "color": "sky", "cover": "work", "description": "d" * 281},
        {"color": "sky", "cover": "work"},
    ],
)
def test_deck_validation(client: TestClient, body: dict[str, Any]) -> None:
    assert client.post("/api/decks", json=body).status_code == 422


def test_card_crud_and_validation(client: TestClient) -> None:
    deck = create_deck_via_api(client)
    card = create_card_via_api(
        client, deck["id"], example="She brought up an idea.", phonetic="/brɪŋ ʌp/"
    )
    assert (card["state"], card["reps"], card["lapses"], card["stability"]) == ("new", 0, 0, None)
    assert client.get(f"/api/cards/{card['id']}").json()["example"] == "She brought up an idea."

    patched = client.patch(
        f"/api/cards/{card['id']}", json={"back": "levantar (um assunto)", "example": None}
    )
    assert patched.json()["back"] == "levantar (um assunto)"
    assert patched.json()["example"] is None
    assert client.get(f"/api/decks/{deck['id']}").json()["counts"]["total"] == 1

    assert (
        client.post(
            "/api/cards", json={"deck_id": deck["id"], "front": "", "back": "x"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/cards", json={"deck_id": deck["id"], "front": "x" * 501, "back": "x"}
        ).status_code
        == 422
    )
    missing_deck = client.post("/api/cards", json={"deck_id": 99, "front": "a", "back": "b"})
    assert (missing_deck.status_code, missing_deck.json()["detail"]["code"]) == (
        404,
        "deck_not_found",
    )
    for call in (client.get, client.delete):
        response = call("/api/cards/99")
        assert (response.status_code, response.json()["detail"]["code"]) == (404, "card_not_found")
    assert client.patch("/api/cards/99", json={"back": "x"}).status_code == 404
    assert client.post("/api/cards/99/restore").status_code == 404
    assert client.post("/api/cards/99/reset").status_code == 404


def test_move_a_card_to_another_deck(client: TestClient) -> None:
    one, two = create_deck_via_api(client, "one"), create_deck_via_api(client, "two")
    card = create_card_via_api(client, one["id"])
    moved = client.patch(f"/api/cards/{card['id']}", json={"deck_id": two["id"]})
    assert moved.json()["deck_id"] == two["id"]
    assert client.patch(f"/api/cards/{card['id']}", json={"deck_id": 99}).status_code == 404
    assert client.get(f"/api/decks/{one['id']}").json()["counts"]["total"] == 0


def test_bulk_create_and_duplicate_check(client: TestClient) -> None:
    deck = create_deck_via_api(client)
    response = client.post(
        "/api/cards/bulk",
        json={
            "deck_id": deck["id"],
            "cards": [{"front": "a", "back": "1"}, {"front": "b", "back": "2"}],
        },
    )
    assert response.status_code == 201
    assert [c["front"] for c in response.json()] == ["a", "b"]
    assert (
        client.post("/api/cards/bulk", json={"deck_id": deck["id"], "cards": []}).status_code == 422
    )

    found = client.get(
        "/api/cards/duplicate", params={"deck_id": deck["id"], "front": " A "}
    ).json()
    assert found == {"exists": True, "card_id": response.json()[0]["id"]}
    absent = client.get(
        "/api/cards/duplicate", params={"deck_id": deck["id"], "front": "zzz"}
    ).json()
    assert absent == {"exists": False, "card_id": None}


def test_soft_delete_restore_and_reset(client: TestClient, clock: FixedClock) -> None:
    deck = create_deck_via_api(client)
    card = create_card_via_api(client, deck["id"])
    assert client.delete(f"/api/cards/{card['id']}").status_code == 204
    assert client.get(f"/api/cards/{card['id']}").status_code == 404
    assert client.get(f"/api/decks/{deck['id']}/cards").json()["total"] == 0
    restored = client.post(f"/api/cards/{card['id']}/restore")
    assert restored.status_code == 200
    assert client.get(f"/api/decks/{deck['id']}/cards").json()["total"] == 1

    client.post("/api/study/review", json={"card_id": card["id"], "rating": 3})
    assert client.get(f"/api/cards/{card['id']}").json()["reps"] == 1
    clock.advance(minutes=1)
    reset = client.post(f"/api/cards/{card['id']}/reset").json()
    assert (reset["state"], reset["reps"], reset["stability"]) == ("new", 0, None)


def test_listing_cards_searches_sorts_and_pages(client: TestClient) -> None:
    deck = create_deck_via_api(client)
    for front in ("banana", "Apple", "cherry"):
        create_card_via_api(client, deck["id"], front, example=f"I like {front}s")
    url = f"/api/decks/{deck['id']}/cards"
    page = client.get(url, params={"sort": "alphabetical", "limit": 2, "offset": 1}).json()
    assert [c["front"] for c in page["items"]] == ["banana", "cherry"]
    assert (page["total"], page["offset"], page["limit"]) == (3, 1, 2)
    assert [c["front"] for c in client.get(url, params={"q": "I LIKE appl"}).json()["items"]] == [
        "Apple"
    ]
    assert client.get(url, params={"sort": "newest"}).json()["items"][0]["front"] == "cherry"
    assert client.get(url, params={"sort": "bogus"}).status_code == 422
    assert client.get(url, params={"limit": 0}).status_code == 422
    assert client.get(url, params={"offset": -1}).status_code == 422


def test_deck_counts_follow_the_study_state(client: TestClient, clock: FixedClock) -> None:
    deck = create_deck_via_api(client)
    cards = [create_card_via_api(client, deck["id"], f"w{i}") for i in range(3)]
    counts = client.get(f"/api/decks/{deck['id']}").json()["counts"]
    assert (counts["total"], counts["new"], counts["due_now"], counts["next_due_at"]) == (
        3,
        3,
        0,
        None,
    )
    client.post("/api/study/review", json={"card_id": cards[0]["id"], "rating": 1})
    counts = client.get(f"/api/decks/{deck['id']}").json()["counts"]
    assert (counts["new"], counts["learning"], counts["due_now"]) == (
        2,
        1,
        1,
    )  # 1 min step: inside learn-ahead
    assert counts["next_due_at"] == (clock.now() + timedelta(minutes=1)).isoformat().replace(
        "+00:00", "Z"
    )


# --- CSV ----------------------------------------------------------------------------------------


def upload(client: TestClient, deck_id: int, content: bytes, name: str = "cards.csv") -> Any:
    return client.post(
        f"/api/decks/{deck_id}/import", files={"file": (name, io.BytesIO(content), "text/csv")}
    )


def test_import_upload_and_export_download(client: TestClient) -> None:
    deck = create_deck_via_api(client, "Phrasal verbs!")
    create_card_via_api(client, deck["id"], "meeting")
    csv = (
        "front;back;example\nmeeting;reunião;dup\nlunch;almoço;Let's have lunch.\n;oops;\n".encode()
    )
    response = upload(client, deck["id"], b"\xef\xbb\xbf" + csv)
    assert response.status_code == 200
    body = response.json()
    assert (body["imported"], body["skipped"]) == (1, 2)
    assert [(e["line"], e["reason"]) for e in body["errors"]] == [(2, "duplicate"), (4, "invalid")]

    exported = client.get(f"/api/decks/{deck['id']}/export")
    assert exported.headers["content-type"] == "text/csv; charset=utf-8"
    assert (
        exported.headers["content-disposition"] == 'attachment; filename="lexi-phrasal-verbs.csv"'
    )
    assert exported.content.startswith(b"\xef\xbb\xbf" + b"front,back,example,phonetic,notes")
    assert b"lunch,almo\xc3\xa7o" in exported.content


def test_import_errors(client: TestClient) -> None:
    deck = create_deck_via_api(client)
    empty = upload(client, deck["id"], b"")
    assert (empty.status_code, empty.json()["detail"]["code"]) == (400, "invalid_csv")
    big = upload(client, deck["id"], b"a,b\n" + b"x" * (2 * 1024 * 1024))
    assert (big.status_code, big.json()["detail"]["code"]) == (413, "file_too_large")
    assert upload(client, 99, b"a,b").status_code == 404
    assert client.post(f"/api/decks/{deck['id']}/import").status_code == 422  # no file
