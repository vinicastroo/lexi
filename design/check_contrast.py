"""Check WCAG contrast of the token pairs that carry text.

Reads desktop/src/renderer/src/styles/tokens.css, resolves light-dark() into
its light and dark values and fails (exit 1) when a text pair is below AA.

Usage: python design/check_contrast.py
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

TOKENS = Path(__file__).resolve().parent.parent / "desktop/src/renderer/src/styles/tokens.css"

# (foreground role, background role, minimum ratio, note)
TEXT = 4.5
LARGE_OR_UI = 3.0
PAIRS: list[tuple[str, str, float]] = [
    ("fg", "bg", TEXT),
    ("fg", "surface", TEXT),
    ("fg", "fill-1", TEXT),
    ("fg-muted", "bg", TEXT),
    ("fg-muted", "surface", TEXT),
    ("fg-muted", "fill-1", TEXT),
    ("on-primary", "primary", TEXT),
    ("on-primary", "primary-hover", TEXT),
    ("accent-text", "surface", TEXT),
    ("accent-text", "accent-bg", TEXT),
    ("accent", "surface", LARGE_OR_UI),
    ("accent", "bg", LARGE_OR_UI),
    ("streak-text", "streak-bg", TEXT),
    ("streak-text", "surface", TEXT),
    ("streak", "surface", LARGE_OR_UI),
    ("focus", "surface", LARGE_OR_UI),
    ("focus", "bg", LARGE_OR_UI),
    ("border-hover", "surface", 1.5),
    ("success-text", "success-bg", TEXT),
    ("warn-text", "warn-bg", TEXT),
    ("danger-text", "danger-bg", TEXT),
    ("info-text", "info-bg", TEXT),
    ("success-strong", "surface", LARGE_OR_UI),
    ("warn-strong", "surface", 2.0),  # amber is used next to text, never as text
    ("danger-strong", "surface", LARGE_OR_UI),
    ("info-strong", "surface", LARGE_OR_UI),
]
DECKS = ["tomato", "tangerine", "sunflower", "lime", "mint", "sky", "grape", "rose"]
PAIRS += [(f"deck-{d}-text", f"deck-{d}-bg", TEXT) for d in DECKS]

HEX = r"#[0-9a-fA-F]{6}"
PATTERN = re.compile(rf"--color-([a-z0-9-]+):\s*light-dark\(\s*({HEX})\s*,\s*({HEX})\s*\)")


def luminance(hex_color: str) -> float:
    channels = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def ratio(a: str, b: str) -> float:
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def main() -> int:
    roles = {m[1]: (m[2], m[3]) for m in PATTERN.finditer(TOKENS.read_text())}
    failures = 0
    print(f"{'pair':44} {'light':>7} {'dark':>7}  min")
    for fg, bg, minimum in PAIRS:
        if fg not in roles or bg not in roles:
            print(f"missing role: {fg if fg not in roles else bg}")
            failures += 1
            continue
        light = ratio(roles[fg][0], roles[bg][0])
        dark = ratio(roles[fg][1], roles[bg][1])
        flag = "" if min(light, dark) >= minimum else "  <-- FAIL"
        failures += bool(flag)
        print(f"{fg + ' on ' + bg:44} {light:7.2f} {dark:7.2f}  {minimum}{flag}")
    print(f"\n{failures} failing pair(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
