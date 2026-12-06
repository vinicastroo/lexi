"""Screenshot every board of the app's state gallery, in light and dark.

The gallery lives in the renderer (route #/__boards, dev builds). Start the
browser-only mode first (`npm run web` in desktop/), then:

    python design/shoot_boards.py [--url http://127.0.0.1:5173] [--only 1.1,guide-button] [--themes light,dark]

Output: design/shots/boards/<board-id>-<theme>.png and an index.html contact sheet.
"""

from __future__ import annotations

import argparse
import html
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "design" / "shots" / "boards"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:5173")
    parser.add_argument("--only", default="", help="comma-separated id prefixes")
    parser.add_argument("--themes", default="light,dark")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=800)
    args = parser.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    prefixes = [p for p in args.only.split(",") if p]
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    shots: list[tuple[str, str, str]] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
        page = browser.new_page(viewport={"width": args.width, "height": args.height})
        page.goto(f"{args.url}/#/__boards")
        page.wait_for_function("Array.isArray(window.__LEXI_BOARDS__)", timeout=30_000)
        boards = page.evaluate("window.__LEXI_BOARDS__")
        page.close()
        for board in boards:
            board_id, title = board["id"], board["title"]
            if prefixes and not any(board_id.startswith(prefix) for prefix in prefixes):
                continue
            for theme in args.themes.split(","):
                page = browser.new_page(
                    viewport={"width": args.width, "height": args.height},
                    color_scheme=theme,  # type: ignore[arg-type]
                    reduced_motion="reduce",
                )
                page.goto(f"{args.url}/#/__boards/{board_id}?theme={theme}")
                page.wait_for_load_state("networkidle")
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(250)
                out = OUT / f"{board_id}-{theme}.png"
                page.screenshot(path=str(out), full_page=True)
                shots.append((board_id, title, out.name))
                page.close()
        browser.close()

    cards = "\n".join(
        f'<figure><img src="{html.escape(name)}" loading="lazy"><figcaption>{html.escape(title)} · '
        f"{html.escape(name.rsplit('-', 1)[1].removesuffix('.png'))}</figcaption></figure>"
        for _, title, name in shots
    )
    (OUT / "index.html").write_text(
        "<!doctype html><meta charset=utf-8><title>Lexi boards</title>"
        "<style>body{font:14px system-ui;margin:24px;background:#eee}"
        "main{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:16px}"
        "figure{margin:0;background:#fff;padding:8px;border-radius:8px}img{width:100%}"
        f"</style><h1>Lexi · state gallery ({len(shots)} shots)</h1><main>{cards}</main>",
        encoding="utf-8",
    )
    print(f"{len(shots)} screenshots in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
