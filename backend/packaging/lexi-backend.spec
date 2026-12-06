# PyInstaller spec for the Lexi engine (onedir). Build it with `python scripts/build_backend.py`.
#
# Output: backend/dist/lexi-backend/lexi-backend(.exe), which electron-builder copies to
# <resources>/backend/lexi-backend (see desktop/electron-builder.yml).
from pathlib import Path

from PyInstaller.utils.hooks import collect_data_files, collect_submodules

backend = Path(SPECPATH).parent  # noqa: F821  (SPECPATH is injected by PyInstaller)
package = backend / "src" / "lexi_api"

# Alembic loads migrations/env.py and the version scripts from disk at run time, and the library
# decks are read as JSON files: both ship as data next to the frozen modules.
datas = [
    (str(package / "migrations"), "lexi_api/migrations"),
    (str(package / "library"), "lexi_api/library"),
]
datas += collect_data_files("certifi")  # CA bundle for httpx / anthropic

# Things that are imported dynamically (by name, by entry point or from a file Alembic loads)
# and therefore invisible to PyInstaller's static analysis.
hiddenimports = [
    "logging.config",
    "sqlalchemy.dialects.sqlite",
    "email.mime.text",
]
for name in ("lexi_api", "uvicorn", "alembic", "anyio", "anthropic", "sqlalchemy.dialects.sqlite"):
    hiddenimports += collect_submodules(name)

a = Analysis(  # noqa: F821
    [str(backend / "packaging" / "entry.py")],
    pathex=[str(backend / "src")],
    datas=datas,
    hiddenimports=hiddenimports,
    excludes=["tkinter", "pytest", "mypy", "ruff", "PyInstaller", "pip", "setuptools"],
    noarchive=False,
)
pyz = PYZ(a.pure)  # noqa: F821
exe = EXE(  # noqa: F821
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="lexi-backend",
    console=True,  # stdout carries the LEXI_READY line; Electron spawns it with windowsHide
    upx=False,
)
coll = COLLECT(  # noqa: F821
    exe,
    a.binaries,
    a.datas,
    upx=False,
    name="lexi-backend",
)
