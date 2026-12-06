"""Write the OpenAPI schema: ``python -m lexi_api.openapi <path>``."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from .config import Settings
from .main import create_app


def build_schema() -> dict[str, object]:
    app = create_app(Settings(env="test", api_token=None))
    return app.openapi()


def render(schema: dict[str, object]) -> str:
    return json.dumps(schema, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print("usage: python -m lexi_api.openapi <path>", file=sys.stderr)
        return 2
    Path(argv[0]).write_text(render(build_schema()), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
