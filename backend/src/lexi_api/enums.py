"""Enumerations shared by the models, schemas and services. Values are part of the API."""

from __future__ import annotations

from enum import IntEnum, StrEnum


class DeckColor(StrEnum):
    TOMATO = "tomato"
    TANGERINE = "tangerine"
    SUNFLOWER = "sunflower"
    LIME = "lime"
    MINT = "mint"
    SKY = "sky"
    GRAPE = "grape"
    ROSE = "rose"


class CoverKey(StrEnum):
    WORK = "work"
    TECH = "tech"
    SCIENCE = "science"
    RELATIONSHIPS = "relationships"
    TRAVEL = "travel"
    FOOD = "food"
    HEALTH = "health"
    EVERYDAY = "everyday"
    BOOKS = "books"
    MUSIC = "music"
    NATURE = "nature"
    MOVIES = "movies"
    SPORTS = "sports"
    HOME = "home"
    MONEY = "money"
    CHAT = "chat"


class Topic(StrEnum):
    """The "environment" a deck belongs to."""

    WORK = "work"
    TECH = "tech"
    SCIENCE = "science"
    RELATIONSHIPS = "relationships"
    TRAVEL = "travel"
    FOOD = "food"
    HEALTH = "health"
    EVERYDAY = "everyday"


class Level(StrEnum):
    """Basic is CEFR A1-A2, intermediate B1-B2, advanced C1-C2."""

    BASIC = "basic"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class CardState(StrEnum):
    NEW = "new"
    LEARNING = "learning"
    REVIEW = "review"
    RELEARNING = "relearning"


class Rating(IntEnum):
    AGAIN = 1
    HARD = 2
    GOOD = 3
    EASY = 4


class Theme(StrEnum):
    SYSTEM = "system"
    LIGHT = "light"
    DARK = "dark"


class Language(StrEnum):
    SYSTEM = "system"
    EN = "en"
    PT_BR = "pt-BR"


# Default colour and cover of each topic (library decks and the "new deck" form).
TOPIC_DEFAULTS: dict[Topic, tuple[DeckColor, CoverKey]] = {
    Topic.WORK: (DeckColor.SKY, CoverKey.WORK),
    Topic.TECH: (DeckColor.GRAPE, CoverKey.TECH),
    Topic.SCIENCE: (DeckColor.MINT, CoverKey.SCIENCE),
    Topic.RELATIONSHIPS: (DeckColor.ROSE, CoverKey.RELATIONSHIPS),
    Topic.TRAVEL: (DeckColor.TANGERINE, CoverKey.TRAVEL),
    Topic.FOOD: (DeckColor.TOMATO, CoverKey.FOOD),
    Topic.HEALTH: (DeckColor.LIME, CoverKey.HEALTH),
    Topic.EVERYDAY: (DeckColor.SUNFLOWER, CoverKey.EVERYDAY),
}
