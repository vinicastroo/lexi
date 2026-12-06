"""Runtime configuration, read from ``LEXI_*`` environment variables."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated, Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

PACKAGE_DIR = Path(__file__).resolve().parent
DEFAULT_LIBRARY_DIR = PACKAGE_DIR / "library"

DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:4173",
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="LEXI_", extra="ignore")

    env: Literal["development", "production", "test"] = "development"
    host: str = "127.0.0.1"
    port: int = 8765
    api_token: str | None = None
    data_dir: Path = Path(".lexi-data")
    # Comma separated in the environment (``LEXI_CORS_ORIGINS=app://lexi,http://localhost:5173``).
    cors_origins: Annotated[list[str], NoDecode] = list(DEFAULT_CORS_ORIGINS)
    day_start_hour: int = 4
    timezone: str | None = None
    learn_ahead_minutes: int = 20
    watch_stdin: bool = False
    dictionary_url: str = "https://api.dictionaryapi.dev/api/v2/entries/en/"
    translate_url: str = "https://api.mymemory.translated.net/get"
    log_level: str = "info"
    library_dir: Path = DEFAULT_LIBRARY_DIR

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("api_token", "timezone", mode="before")
    @classmethod
    def blank_is_none(cls, value: object) -> object:
        return None if isinstance(value, str) and not value.strip() else value

    @field_validator("day_start_hour")
    @classmethod
    def valid_hour(cls, value: int) -> int:
        if not 0 <= value <= 23:
            raise ValueError("day_start_hour must be between 0 and 23")
        return value

    @property
    def db_path(self) -> Path:
        return self.data_dir / "lexi.db"

    @property
    def db_url(self) -> str:
        return f"sqlite:///{self.db_path.resolve().as_posix()}"
