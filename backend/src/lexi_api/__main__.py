"""``python -m lexi_api``: migrate, serve on 127.0.0.1 and print ``LEXI_READY port=<port>``."""

from __future__ import annotations

import logging
import os
import sys
import threading
from collections.abc import Callable
from typing import Any

import uvicorn

from .config import Settings
from .main import create_app


class ReadyServer(uvicorn.Server):
    """Uvicorn server that announces itself on stdout once it is accepting connections."""

    async def startup(self, sockets: list[Any] | None = None) -> None:
        await super().startup(sockets=sockets)
        if self.started:
            port = self.servers[0].sockets[0].getsockname()[1] if self.servers else self.config.port
            print(f"LEXI_READY port={port}", flush=True)


def watch_stdin(stream: Any, on_close: Callable[[], None]) -> threading.Thread:
    """Call ``on_close`` when ``stream`` reaches EOF (the parent process went away)."""

    def run() -> None:
        try:
            while stream.read(1024):
                pass
        except (OSError, ValueError):
            pass
        on_close()

    thread = threading.Thread(target=run, name="stdin-watchdog", daemon=True)
    thread.start()
    return thread


def main() -> None:
    settings = Settings()
    logging.basicConfig(
        level=settings.log_level.upper(), format="%(asctime)s %(levelname)s %(name)s: %(message)s"
    )
    app = create_app(settings)
    server = ReadyServer(
        uvicorn.Config(
            app,
            host=settings.host,
            port=settings.port,
            log_level=settings.log_level.lower(),
            workers=1,
        )
    )
    if settings.watch_stdin:

        def stop() -> None:
            server.should_exit = True
            threading.Timer(5.0, lambda: os._exit(0)).start()

        watch_stdin(sys.stdin.buffer, stop)
    server.run()


if __name__ == "__main__":
    main()
