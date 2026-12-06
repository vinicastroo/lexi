"""Build the Lexi engine into a PyInstaller onedir bundle: backend/dist/lexi-backend/.

    python scripts/build_backend.py            # build
    python scripts/build_backend.py --smoke    # build, start the binary, hit /api/health, stop it
    python scripts/build_backend.py --smoke-only

Run it from anywhere; paths are resolved from this file. Uses `uv run pyinstaller` when uv is
available (the dev dependency group provides PyInstaller), else the current interpreter.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
SPEC = BACKEND / "packaging" / "lexi-backend.spec"
DIST = BACKEND / "dist"
WORK = BACKEND / "build"
EXE_NAME = "lexi-backend.exe" if sys.platform == "win32" else "lexi-backend"
EXE = DIST / "lexi-backend" / EXE_NAME
READY_TIMEOUT_S = 60


def build() -> None:
    runner = (
        ["uv", "run", "pyinstaller"]
        if shutil.which("uv")
        else [sys.executable, "-m", "PyInstaller"]
    )
    command = [
        *runner,
        str(SPEC),
        "--noconfirm",
        "--clean",
        "--distpath",
        str(DIST),
        "--workpath",
        str(WORK),
    ]
    print("+", " ".join(command), flush=True)
    subprocess.run(command, cwd=BACKEND, check=True)
    if not EXE.exists():
        raise SystemExit(f"Build finished but {EXE} is missing")
    size_mb = sum(f.stat().st_size for f in EXE.parent.rglob("*") if f.is_file()) / 1e6
    print(f"Built {EXE} ({size_mb:.1f} MB on disk)")


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def get_json(url: str, headers: dict[str, str] | None = None) -> tuple[int, object]:
    request = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(request, timeout=2) as response:
        return response.status, json.loads(response.read())


def smoke() -> None:
    """Start the frozen engine like Electron does and check that it serves /api/health."""
    if not EXE.exists():
        raise SystemExit(f"{EXE} not found: build it first")
    port = free_port()
    token = "smoke-test-token"
    with tempfile.TemporaryDirectory(prefix="lexi-smoke-") as data_dir:
        env = {
            **os.environ,
            "LEXI_PORT": str(port),
            "LEXI_API_TOKEN": token,
            "LEXI_DATA_DIR": data_dir,
            "LEXI_CORS_ORIGINS": "app://lexi",
            "LEXI_WATCH_STDIN": "1",
            "LEXI_ENV": "production",
        }
        creationflags = 0x08000000 if sys.platform == "win32" else 0  # CREATE_NO_WINDOW
        proc = subprocess.Popen(
            [str(EXE)],
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            creationflags=creationflags,
        )
        try:
            assert proc.stdout is not None
            deadline = time.monotonic() + READY_TIMEOUT_S
            ready_line = None
            while time.monotonic() < deadline:
                line = proc.stdout.readline()
                if not line:
                    raise SystemExit(f"Engine exited early with code {proc.poll()}")
                print("  engine:", line.rstrip())
                if line.startswith("LEXI_READY"):
                    ready_line = line.strip()
                    break
            if ready_line != f"LEXI_READY port={port}":
                raise SystemExit(f"Unexpected ready line: {ready_line!r}")

            base = f"http://127.0.0.1:{port}"
            status, body = get_json(f"{base}/api/health")
            print(f"GET /api/health -> {status} {body}")
            if status != 200 or not isinstance(body, dict) or body.get("status") != "ok":
                raise SystemExit("Health check failed")

            try:
                get_json(f"{base}/api/settings")
                raise SystemExit("Protected route answered without a token")
            except urllib.error.HTTPError as error:
                if error.code != 401:
                    raise SystemExit(f"Expected 401 without a token, got {error.code}") from error
            status, _ = get_json(f"{base}/api/settings", {"Authorization": f"Bearer {token}"})
            print(f"GET /api/settings (with token) -> {status}")
            library_status, library = get_json(
                f"{base}/api/library", {"Authorization": f"Bearer {token}"}
            )
            count = len(library) if isinstance(library, list) else -1
            print(f"GET /api/library -> {library_status}, {count} decks")
            if library_status != 200 or count < 1:
                raise SystemExit("Bundled library is missing from the build")
        finally:
            if proc.stdin:
                proc.stdin.close()  # the engine's stdin watchdog should exit by itself
            try:
                proc.wait(timeout=10)
                print("Engine exited after stdin closed")
            except subprocess.TimeoutExpired:
                proc.kill()
                raise SystemExit("Engine did not exit when stdin closed") from None


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--smoke", action="store_true", help="after building, run the health check")
    parser.add_argument(
        "--smoke-only", action="store_true", help="skip the build, only run the health check"
    )
    args = parser.parse_args()
    if not args.smoke_only:
        build()
    if args.smoke or args.smoke_only:
        smoke()


if __name__ == "__main__":
    main()
