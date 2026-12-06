"""Render design boards to PNG in light and dark, so they can be reviewed as images.

Serves the repo root over HTTP (the boards load fonts and icons from
desktop/node_modules) and screenshots each board with Playwright.

Usage: python design/render.py guide-foundations [more boards...] [--width 1280]
Output: design/shots/<board>-<theme>.png
"""

from __future__ import annotations

import argparse
import functools
import http.server
import shutil
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "design" / "shots"


def serve() -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    handler.log_message = lambda *args, **kwargs: None  # type: ignore[method-assign]
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, server.server_address[1]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("boards", nargs="+")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=900)
    parser.add_argument("--themes", default="light,dark")
    args = parser.parse_args()

    SHOTS.mkdir(parents=True, exist_ok=True)
    server, port = serve()
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
            for board in args.boards:
                for theme in args.themes.split(","):
                    page = browser.new_page(
                        viewport={"width": args.width, "height": args.height},
                        color_scheme=theme,  # type: ignore[arg-type]
                    )
                    page.goto(f"http://127.0.0.1:{port}/design/{board}.html?theme={theme}")
                    page.wait_for_timeout(300)
                    page.wait_for_load_state("networkidle")
                    page.evaluate("document.fonts.ready")
                    out = SHOTS / f"{board.replace('/', '-')}-{theme}.png"
                    page.screenshot(path=str(out), full_page=True)
                    print(out.relative_to(ROOT))
                    page.close()
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
