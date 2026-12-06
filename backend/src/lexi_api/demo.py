"""``python -m lexi_api.demo``: build a demo database (see ``services/demo.py``)."""

from __future__ import annotations

import sys

from .services.demo import main

if __name__ == "__main__":
    sys.exit(main())
