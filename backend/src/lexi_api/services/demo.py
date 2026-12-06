# ruff: noqa: RUF001
"""Builds a realistic, deterministic demo database for screenshots and manual testing.

``python -m lexi_api.demo [--data-dir DIR] [--days 60] [--seed 7] [--reset]``

The history is *simulated with the real study code*: every answer goes through the queue,
FSRS and the review log, so the numbers on the stats screen are consistent. Some days are
missed on purpose, and the last days form a live streak.
"""

from __future__ import annotations

import argparse
import random
import sys
from dataclasses import dataclass
from datetime import UTC, datetime, time, timedelta
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..clock import FixedClock, StudyCalendar, Timing
from ..config import Settings
from ..db import make_engine, make_session_factory, run_migrations
from ..enums import TOPIC_DEFAULTS, Level, Rating, Topic
from ..models import Card, Deck, ReviewLog
from ..schemas import CardDraft, DeckCreate, ReviewIn, SettingsPatch
from . import cards as cards_service
from . import decks as decks_service
from . import library as library_service
from . import settings as settings_service
from . import study
from .scheduler import CardScheduler
from .settings import UserSettings

# Which library decks to prefer, in order (topic, level). Others fill in when files are missing.
PREFERRED = (
    ("work", Level.INTERMEDIATE),
    ("tech", Level.BASIC),
    ("travel", Level.BASIC),
    ("food", Level.INTERMEDIATE),
    ("everyday", Level.INTERMEDIATE),
    ("relationships", Level.BASIC),
)
DECK_COUNT = 6
# Days before today at which each deck was added, so the history ramps up like real use.
INSTALL_OFFSETS = (1.0, 0.82, 0.62, 0.42, 0.22, 0.08)


@dataclass(frozen=True)
class SampleDeck:
    topic: Topic
    name: str
    description: str
    cards: tuple[tuple[str, str, str, str], ...]  # front, back, example, phonetic


# A small built-in fallback so the demo never crashes when a library file is missing.
SAMPLE_DECKS = (
    SampleDeck(
        Topic.WORK,
        "Meetings and deadlines",
        "Words you hear in every meeting.",
        (
            (
                "deadline",
                "prazo final",
                "We must send the report before the deadline.",
                "/ˈdedlaɪn/",
            ),
            ("agenda", "pauta", "Please read the agenda before the meeting.", "/əˈdʒendə/"),
            ("follow up", "dar seguimento", "I will follow up with you tomorrow.", "/ˈfɑːloʊ ʌp/"),
            (
                "schedule",
                "cronograma; agendar",
                "Let me check my schedule for Friday.",
                "/ˈskedʒuːl/",
            ),
            (
                "coworker",
                "colega de trabalho",
                "My coworker helped me with the slides.",
                "/ˈkoʊˌwɝːkɚ/",
            ),
            ("budget", "orçamento", "The team has a small budget this year.", "/ˈbʌdʒɪt/"),
            (
                "reach out",
                "entrar em contato",
                "Feel free to reach out if you need help.",
                "/riːtʃ aʊt/",
            ),
            ("on track", "dentro do prazo", "The project is on track for May.", "/ɑːn træk/"),
        ),
    ),
    SampleDeck(
        Topic.TECH,
        "Everyday tech",
        "Gadgets and apps in simple English.",
        (
            ("password", "senha", "Never share your password with anyone.", "/ˈpæsˌwɝːd/"),
            ("download", "baixar", "I need to download the update first.", "/ˈdaʊnˌloʊd/"),
            ("screen", "tela", "The screen of my phone is cracked.", "/skriːn/"),
            ("battery", "bateria", "My laptop battery lasts all day.", "/ˈbætɚi/"),
            ("log in", "fazer login", "You have to log in to see your grades.", "/lɔːɡ ɪn/"),
            (
                "update",
                "atualização; atualizar",
                "The app asks for an update every week.",
                "/ˈʌpˌdeɪt/",
            ),
            ("wireless", "sem fio", "These wireless headphones are really light.", "/ˈwaɪɚləs/"),
            (
                "backup",
                "cópia de segurança",
                "Make a backup before you reset the phone.",
                "/ˈbækˌʌp/",
            ),
        ),
    ),
    SampleDeck(
        Topic.TRAVEL,
        "At the airport",
        "From check-in to the gate.",
        (
            (
                "boarding pass",
                "cartão de embarque",
                "Show your boarding pass at the gate.",
                "/ˈbɔːrdɪŋ pæs/",
            ),
            ("luggage", "bagagem", "Our luggage arrived two hours late.", "/ˈlʌɡɪdʒ/"),
            ("gate", "portão de embarque", "Your gate is on the second floor.", "/ɡeɪt/"),
            ("delay", "atraso", "There is a delay because of the storm.", "/dɪˈleɪ/"),
            ("passport", "passaporte", "Do not forget your passport at home.", "/ˈpæsˌpɔːrt/"),
            ("take off", "decolar", "The plane will take off in ten minutes.", "/teɪk ɔːf/"),
            ("customs", "alfândega", "We waited in line at customs for an hour.", "/ˈkʌstəmz/"),
            ("layover", "escala", "I have a three-hour layover in Miami.", "/ˈleɪˌoʊvɚ/"),
        ),
    ),
    SampleDeck(
        Topic.FOOD,
        "Ordering at a restaurant",
        "Useful phrases for a table for two.",
        (
            ("menu", "cardápio", "Can I see the menu, please?", "/ˈmenjuː/"),
            ("bill", "conta", "Could we have the bill, please?", "/bɪl/"),
            ("starter", "entrada", "I will have the soup as a starter.", "/ˈstɑːrɾɚ/"),
            ("dessert", "sobremesa", "We shared a chocolate dessert.", "/dɪˈzɝːt/"),
            ("tip", "gorjeta", "The service was great, so we left a big tip.", "/tɪp/"),
            (
                "medium rare",
                "ao ponto para malpassado",
                "I like my steak medium rare.",
                "/ˈmiːdiəm rer/",
            ),
            ("take away", "para viagem", "Two coffees to take away, please.", "/teɪk əˈweɪ/"),
            ("allergic", "alérgico", "I am allergic to peanuts.", "/əˈlɝːdʒɪk/"),
        ),
    ),
    SampleDeck(
        Topic.EVERYDAY,
        "Around the house",
        "Small things you say every day.",
        (
            (
                "chore",
                "tarefa doméstica",
                "Washing the dishes is my least favorite chore.",
                "/tʃɔːr/",
            ),
            ("run out of", "ficar sem", "We ran out of milk this morning.", "/rʌn aʊt ʌv/"),
            ("neighbor", "vizinho", "Our neighbor plays the guitar at night.", "/ˈneɪbɚ/"),
            ("laundry", "roupa suja; lavanderia", "I do the laundry on Sundays.", "/ˈlɔːndri/"),
            ("get up", "levantar-se", "I get up at six every day.", "/ɡet ʌp/"),
            ("grocery", "mercado; compras", "She bought the groceries after work.", "/ˈɡroʊsəri/"),
            ("on sale", "em promoção", "These shoes are on sale this week.", "/ɑːn seɪl/"),
            ("turn off", "desligar", "Please turn off the lights when you leave.", "/tɝːn ɔːf/"),
        ),
    ),
    SampleDeck(
        Topic.RELATIONSHIPS,
        "Friends and family",
        "Talking about the people you love.",
        (
            ("get along", "se dar bem", "I get along with my sister really well.", "/ɡet əˈlɔːŋ/"),
            ("relative", "parente", "Many relatives came to the party.", "/ˈrelətɪv/"),
            ("trust", "confiar; confiança", "Trust takes time to build.", "/trʌst/"),
            ("miss", "sentir saudade de", "I miss my friends from school.", "/mɪs/"),
            ("hang out", "passar tempo juntos", "We like to hang out after class.", "/hæŋ aʊt/"),
            ("argue", "discutir", "They argue about small things.", "/ˈɑːrɡjuː/"),
            ("grow up", "crescer", "I grew up in a small town.", "/ɡroʊ ʌp/"),
            ("count on", "contar com", "You can count on me.", "/kaʊnt ɑːn/"),
        ),
    ),
)


@dataclass(frozen=True)
class DemoSummary:
    decks: int
    cards: int
    reviews: int
    study_days: int
    current_streak: int
    db_path: Path


def _pick_library_entries(library: library_service.Library) -> list[library_service.LibraryDeck]:
    available = library.decks
    chosen: list[library_service.LibraryDeck] = []
    for topic, level in PREFERRED:
        entry = available.get(f"{topic}-{level.value}")
        if entry is not None:
            chosen.append(entry)
    for entry in available.values():  # top up from whatever else exists
        if len(chosen) >= DECK_COUNT:
            break
        if entry not in chosen:
            chosen.append(entry)
    return chosen[:DECK_COUNT]


def _install_sample(session: Session, sample: SampleDeck, now: datetime) -> Deck:
    color, cover = TOPIC_DEFAULTS[sample.topic]
    deck = decks_service.create_deck(
        session,
        DeckCreate(
            name=sample.name,
            description=sample.description,
            color=color,
            cover=cover,
            topic=sample.topic,
            level=Level.INTERMEDIATE,
        ),
        now,
    )
    drafts = [
        CardDraft(front=front, back=back, example=example, phonetic=phonetic)
        for front, back, example, phonetic in sample.cards
    ]
    cards_service.create_cards(session, deck.id, drafts, now)
    return deck


class _Learner:
    """A simulated learner: remembers most cards, forgets some, answers in a few seconds."""

    def __init__(self, rng: random.Random) -> None:
        self._rng = rng
        self._hardness: dict[int, float] = {}

    def _shift(self, card: Card) -> float:
        if card.id not in self._hardness:
            self._hardness[card.id] = self._rng.uniform(-0.12, 0.06)
        return self._hardness[card.id]

    def answer(self, card: Card, now: datetime) -> tuple[Rating, int]:
        rng = self._rng
        if card.reps == 0:
            rating = rng.choices(
                [Rating.AGAIN, Rating.HARD, Rating.GOOD, Rating.EASY], [14, 16, 58, 12]
            )[0]
            return rating, rng.randint(6_000, 16_000)
        overdue_days = max(0.0, (now - card.due).total_seconds() / 86_400)
        recall = 0.90 + self._shift(card) - min(0.15, 0.03 * overdue_days)
        if card.state != 2:  # (re)learning steps are fragile
            recall -= 0.08
        if rng.random() > recall:
            return Rating.AGAIN, rng.randint(5_000, 13_000)
        rating = rng.choices([Rating.HARD, Rating.GOOD, Rating.EASY], [12, 75, 13])[0]
        return rating, rng.randint(2_500, 9_000)


def _study_plan(days: int, rng: random.Random) -> list[bool]:
    """Which of the ``days + 1`` days (oldest first, today last) get a session."""
    plan = [True] * (days + 1)
    plan[0] = True
    quiet_zone = range(3, max(4, days - 14))  # the last two weeks are a live streak
    candidates = list(quiet_zone)
    for index in rng.sample(candidates, k=min(len(candidates), max(2, days // 12))):
        plan[index] = False
    if len(candidates) > 10:  # one longer gap, like a busy week
        start = rng.choice(candidates[: len(candidates) - 3])
        for index in range(start, start + 3):
            plan[index] = False
    return plan


def build_demo(
    data_dir: Path,
    *,
    days: int = 60,
    seed: int = 7,
    now: datetime | None = None,
    library_dir: Path | None = None,
    timezone: str | None = None,
) -> DemoSummary:
    """Create ``<data_dir>/lexi.db`` (must not exist yet) and fill it."""
    config = Settings(data_dir=data_dir, timezone=timezone)
    if library_dir is not None:
        config = config.model_copy(update={"library_dir": library_dir})
    if config.db_path.exists():
        raise FileExistsError(f"{config.db_path} already exists (use --reset to replace it)")
    data_dir.mkdir(parents=True, exist_ok=True)
    run_migrations(config.db_url)
    engine = make_engine(config.db_url)
    session = make_session_factory(engine)()
    try:
        return _populate(session, config, days=days, seed=seed, now=now)
    finally:
        session.close()
        engine.dispose()


def _populate(
    session: Session, config: Settings, *, days: int, seed: int, now: datetime | None
) -> DemoSummary:
    rng = random.Random(seed)
    real_now = (now or datetime.now(UTC)).astimezone(UTC)
    calendar = StudyCalendar.from_name(config.timezone, config.day_start_hour)
    learn_ahead = timedelta(minutes=config.learn_ahead_minutes)
    today = calendar.study_day(real_now)
    first_day = today - timedelta(days=days)

    settings_service.patch(
        session, SettingsPatch.model_validate({"daily_goal": 25, "new_cards_per_day": 10})
    )
    prefs = settings_service.load(session)
    clock = FixedClock(calendar.day_start(first_day) + timedelta(hours=8))

    entries = _pick_library_entries(library_service.Library(config.library_dir))
    samples = list(SAMPLE_DECKS)
    install_days = [first_day + timedelta(days=round(days * (1 - o))) for o in INSTALL_OFFSETS]
    pending = list(zip(install_days, range(DECK_COUNT), strict=True))
    learner = _Learner(rng)
    plan = _study_plan(days, rng)
    scheduler = CardScheduler(
        prefs.desired_retention, fuzzing=False
    )  # fuzz would break determinism
    studied = 0

    for offset, session_planned in enumerate(plan):
        day = first_day + timedelta(days=offset)
        # Add the decks that were "installed" today, early in the morning.
        clock.set(calendar.day_start(day) + timedelta(hours=3, minutes=rng.randint(0, 50)))
        while pending and pending[0][0] <= day:
            _, slot = pending.pop(0)
            if slot < len(entries):
                library_service.install_entry(session, entries[slot], "en", clock.now())
            else:
                _install_sample(session, samples.pop(0), clock.now())
        if not session_planned:
            continue
        start = calendar.from_local(
            datetime.combine(
                day, time(hour=rng.choice([8, 12, 18, 19, 20, 21]), minute=rng.randint(0, 59))
            )
        )
        if start >= real_now - timedelta(minutes=5):
            continue  # today's session would be in the future: leave the streak "at risk"
        clock.set(start)
        target = rng.randint(14, 34)
        if day == today:
            target = rng.randint(6, 12)  # a partial session, so cards are still due
        if _run_session(
            session, clock, calendar, learn_ahead, prefs, scheduler, learner, rng, target
        ):
            studied += 1

    return _summary(session, config, calendar, real_now, studied)


def _run_session(
    session: Session,
    clock: FixedClock,
    calendar: StudyCalendar,
    learn_ahead: timedelta,
    prefs: UserSettings,
    scheduler: CardScheduler,
    learner: _Learner,
    rng: random.Random,
    target: int,
) -> bool:
    answered = 0
    while answered < target:
        timing = Timing(clock.now(), calendar, learn_ahead)
        allowance = decks_service.new_allowance(session, timing, prefs)
        card = study.pick_next(session, timing, None, allowance)
        if card is None:
            break
        rating, duration = learner.answer(card, timing.now)
        study.review(
            session,
            timing,
            prefs,
            ReviewIn(card_id=card.id, rating=rating, duration_ms=duration),
            scheduler,
        )
        answered += 1
        clock.advance(milliseconds=duration + rng.randint(500, 2000))
    return answered > 0


def _summary(
    session: Session, config: Settings, calendar: StudyCalendar, now: datetime, studied: int
) -> DemoSummary:
    from . import stats

    timing = Timing(now, calendar)
    return DemoSummary(
        decks=session.scalar(select(func.count()).select_from(Deck)) or 0,
        cards=session.scalar(select(func.count()).select_from(Card)) or 0,
        reviews=session.scalar(select(func.count()).select_from(ReviewLog)) or 0,
        study_days=studied,
        current_streak=stats.streak(session, timing).current,
        db_path=config.db_path,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m lexi_api.demo", description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=Path(".lexi-demo"))
    parser.add_argument("--days", type=int, default=60)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--reset", action="store_true", help="delete an existing demo database")
    args = parser.parse_args(argv)
    if args.reset:
        for suffix in ("", "-wal", "-shm"):
            Path(f"{args.data_dir / 'lexi.db'}{suffix}").unlink(missing_ok=True)
    try:
        summary = build_demo(args.data_dir, days=args.days, seed=args.seed)
    except FileExistsError as exc:
        print(exc, file=sys.stderr)
        return 1
    print(
        f"Demo ready in {summary.db_path}: {summary.decks} decks, {summary.cards} cards, "
        f"{summary.reviews} reviews over {summary.study_days} days, "
        f"streak {summary.current_streak}.\n"
        f"Run it with: LEXI_DATA_DIR={args.data_dir} uv run python -m lexi_api"
    )
    return 0
