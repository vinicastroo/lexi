from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient

from lexi_api.clock import FixedClock
from tests.conftest import create_card_via_api, create_deck_via_api


def setup_deck(client: TestClient, cards: int = 3) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    deck = create_deck_via_api(client, "Study me")
    return deck, [create_card_via_api(client, deck["id"], f"word{i}") for i in range(cards)]


def test_full_study_flow_next_review_undo(client: TestClient, clock: FixedClock) -> None:
    deck, cards = setup_deck(client)
    first = client.get("/api/study/next").json()
    assert first["counts"] == {"new": 3, "learning": 0, "review": 0}
    assert first["next_due_at"] is None
    study_card = first["card"]
    assert study_card["card"]["id"] == cards[0]["id"]
    assert study_card["deck"] == {
        "id": deck["id"],
        "name": "Study me",
        "color": "sky",
        "cover": "work",
    }
    assert [i["rating"] for i in study_card["intervals"]] == [1, 2, 3, 4]
    assert study_card["intervals"][0]["seconds"] == 60
    assert study_card["intervals"][2]["seconds"] == 600

    reviewed = client.post(
        "/api/study/review", json={"card_id": cards[0]["id"], "rating": 3, "duration_ms": 3500}
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["card"]["state"] == "learning"
    assert reviewed.json()["card"]["reps"] == 1
    assert reviewed.json()["review_id"] > 0

    second = client.get("/api/study/next").json()
    assert second["card"]["card"]["id"] == cards[1]["id"]
    assert second["counts"] == {"new": 2, "learning": 1, "review": 0}

    undone = client.post("/api/study/undo")
    assert undone.status_code == 200
    assert (undone.json()["card"]["id"], undone.json()["card"]["state"]) == (cards[0]["id"], "new")
    again = client.get("/api/study/next").json()
    assert again["card"]["card"]["id"] == cards[0]["id"]
    assert again["counts"]["new"] == 3

    nothing = client.post("/api/study/undo")
    assert nothing.status_code == 409
    assert nothing.json()["detail"]["code"] == "nothing_to_undo"


def test_reviewing_until_done_reports_the_next_due_date(
    client: TestClient, clock: FixedClock
) -> None:
    _, cards = setup_deck(client, 1)
    card_id = cards[0]["id"]
    for rating in (3, 3):  # walks both learning steps
        client.post("/api/study/review", json={"card_id": card_id, "rating": rating})
        clock.advance(minutes=11)
    state = client.get(f"/api/cards/{card_id}").json()
    assert state["state"] == "review"
    done = client.get("/api/study/next").json()
    assert done["card"] is None
    assert done["counts"] == {"new": 0, "learning": 0, "review": 0}
    assert done["next_due_at"] is not None
    assert done["next_due_at"] == state["due"]


def test_deck_filter_and_errors(client: TestClient) -> None:
    deck, cards = setup_deck(client)
    other = create_deck_via_api(client, "Other")
    only = client.get("/api/study/next", params={"deck_id": other["id"]}).json()
    assert only["card"] is None
    assert (
        client.get("/api/study/next", params={"deck_id": deck["id"]}).json()["counts"]["new"] == 3
    )
    assert client.get("/api/study/next", params={"deck_id": 99}).status_code == 404
    assert client.post("/api/study/review", json={"card_id": 99, "rating": 3}).status_code == 404
    for bad in (0, 5, "good"):
        response = client.post("/api/study/review", json={"card_id": cards[0]["id"], "rating": bad})
        assert response.status_code == 422
    assert (
        client.post(
            "/api/study/review", json={"card_id": cards[0]["id"], "rating": 3, "duration_ms": -1}
        ).status_code
        == 422
    )


def test_settings_limits_change_the_queue(client: TestClient) -> None:
    setup_deck(client, 5)
    client.patch("/api/settings", json={"new_cards_per_day": 2})
    assert client.get("/api/study/next").json()["counts"]["new"] == 2
    client.patch("/api/settings", json={"new_cards_per_day": 0})
    empty = client.get("/api/study/next").json()
    assert (empty["card"], empty["counts"]["new"]) == (None, 0)


def test_stats_after_a_session(client: TestClient, clock: FixedClock) -> None:
    _, cards = setup_deck(client, 4)
    empty = client.get("/api/stats/overview").json()
    assert empty["streak"] == {"current": 0, "best": 0, "studied_today": False, "at_risk": False}
    assert empty["retention"] == {"rate": None, "sample": 0}
    assert empty["cards"] == {"total": 4, "new": 4, "learning": 0, "young": 0, "mature": 0}

    since = clock.now().isoformat()
    for card, rating in zip(cards, (3, 1, 4, 3), strict=True):
        client.post(
            "/api/study/review", json={"card_id": card["id"], "rating": rating, "duration_ms": 2000}
        )
        clock.advance(seconds=5)
    overview = client.get("/api/stats/overview").json()
    assert overview["streak"] == {"current": 1, "best": 1, "studied_today": True, "at_risk": False}
    assert overview["today"] == {
        "reviews": 4,
        "new_learned": 4,
        "again": 1,
        "time_ms": 8000,
        "goal": 30,
        "goal_met": False,
    }
    assert overview["cards"]["new"] == 0
    assert (overview["cards"]["learning"], overview["cards"]["young"]) == (3, 1)  # Easy graduates

    session = client.get("/api/stats/session", params={"since": since}).json()
    assert session == {
        "reviews": 4,
        "again": 1,
        "accuracy": 0.75,
        "new_learned": 4,
        "time_ms": 8000,
    }
    naive = client.get("/api/stats/session", params={"since": "2026-03-10T12:00:00"})
    assert naive.json()["reviews"] == 4  # a naive timestamp is read as UTC
    none_yet = client.get(
        "/api/stats/session", params={"since": (clock.now() + timedelta(days=1)).isoformat()}
    )
    assert none_yet.json()["accuracy"] is None
    assert client.get("/api/stats/session").status_code == 422


def test_activity_forecast_and_hardest(client: TestClient, clock: FixedClock) -> None:
    deck, cards = setup_deck(client, 1)
    card_id = cards[0]["id"]
    for rating in (3, 3, 3):
        client.post("/api/study/review", json={"card_id": card_id, "rating": rating})
        clock.advance(minutes=11)
    client.post("/api/study/review", json={"card_id": card_id, "rating": 1})  # a lapse
    activity = client.get("/api/stats/activity", params={"days": 7}).json()
    assert len(activity) == 7
    assert activity[-1] == {"date": "2026-03-10", "reviews": 4}
    assert activity[0] == {"date": "2026-03-04", "reviews": 0}
    assert len(client.get("/api/stats/activity").json()) == 84

    forecast = client.get("/api/stats/forecast", params={"days": 3}).json()
    assert [d["date"] for d in forecast] == ["2026-03-10", "2026-03-11", "2026-03-12"]
    assert forecast[0]["due"] == 1  # relearning in 10 minutes, still today
    assert len(client.get("/api/stats/forecast").json()) == 14

    hardest = client.get("/api/stats/hardest").json()
    assert hardest == [
        {
            "id": card_id,
            "deck_id": deck["id"],
            "front": "word0",
            "back": "mencionar",
            "lapses": 1,
            "again_rate": 0.25,
        }
    ]
    assert client.get("/api/stats/hardest", params={"limit": 0}).status_code == 422
    assert client.get("/api/stats/activity", params={"days": 0}).status_code == 422


def test_the_day_boundary_is_four_in_the_morning(client: TestClient, clock: FixedClock) -> None:
    _, cards = setup_deck(client, 1)
    clock.set(clock.now().replace(hour=3, minute=30))  # March 10, 03:30 belongs to March 9
    client.post("/api/study/review", json={"card_id": cards[0]["id"], "rating": 3})
    assert client.get("/api/stats/overview").json()["streak"]["studied_today"] is True
    clock.set(clock.now().replace(hour=4, minute=0))
    after = client.get("/api/stats/overview").json()
    assert (after["streak"]["current"], after["streak"]["at_risk"]) == (1, True)
    assert after["today"]["reviews"] == 0
