<p align="center">
  <img src="desktop/build/icon-256.png" alt="Lexi" width="112" />
</p>

<h1 align="center">Lexi</h1>

<p align="center">
  <b>Learn English with flashcards that know when you're about to forget.</b><br />
  A desktop app for Brazilians learning English: spaced repetition (FSRS), 24 ready decks by environment and level, AI card generation with Claude, and a cozy, keyboard-first interface in English and Portuguese.
</p>

<p align="center">
  Electron · React 19 · TypeScript · Tailwind 4 · FastAPI · SQLAlchemy 2 · FSRS · Claude API
</p>

<p align="center">
  <img src="docs/screenshots/today-light.png" alt="Today: daily goal, streak and the decks with cards due" width="100%" />
</p>

| Study from the keyboard | Progress at a glance |
|---|---|
| ![Study screen with the answer and the four rating buttons](docs/screenshots/study-back-light.png) | ![Stats in dark mode: streak, retention, activity heatmap and upcoming reviews](docs/screenshots/stats-dark.png) |
| **24 ready decks by environment and level** | **Light and dark, following the system** |
| ![Library of ready decks with cozy covers](docs/screenshots/library-light.png) | ![Study screen in dark mode](docs/screenshots/study-back-dark.png) |


## Why

Apps like Noji and Anki prove that spaced repetition works, but they either hide the good parts behind a paywall or look like 2005. Lexi is a focused take for Portuguese speakers: decks organized by the situations you'll actually be in (work, tech, travel, relationships...), at your level, with Portuguese meanings, IPA, example sentences and notes on false friends. It schedules every card with **FSRS**, the open algorithm Anki adopted, so you review a word right before you'd forget it.

> Em português: o Lexi é um app desktop de flashcards para aprender inglês com repetição espaçada (FSRS). Vem com 24 decks prontos por ambiente (trabalho, tecnologia, ciência, relacionamentos, viagem, comida, saúde, dia a dia) e nível (básico, intermediário, avançado), gera cards com IA (Claude), busca pronúncia e exemplos no dicionário e funciona offline. A interface é em inglês e português.

## Features

- **Spaced repetition with FSRS**: Again / Hard / Good / Easy show the next interval before you answer; learning steps, a daily new-card limit, learn-ahead so sessions never stall, and one-level undo.
- **A library of 24 decks**: 8 environments × 3 levels (CEFR A1 to C2), 360 hand-checked cards with Brazilian Portuguese meanings, General American IPA, examples and notes ("actually ≠ atualmente").
- **Your own decks**: cozy covers, a colour per deck, CSV import and export (Anki friendly), full JSON backup.
- **Card editor with dictionary lookup**: fills IPA, audio, examples and a suggested translation; warns about duplicates.
- **Generate cards with AI**: paste a text, a word list or a topic and Claude (Haiku) writes the cards at your level, with structured outputs and duplicate detection.
- **Keyboard first**: Space flips, 1 to 4 answers, P plays the pronunciation, E edits, U undoes.
- **Progress that motivates**: streak on a 04:00 study day, daily goal, retention, a 12-week heatmap, upcoming reviews and your hardest cards. Celebrations, never guilt.
- **Bilingual interface** (English and Português), **light and dark** themes following the system, offline by default.

## Architecture

```mermaid
flowchart LR
  subgraph Electron
    M[Main process<br/>EngineManager · app:// protocol · CSP] -- IPC --> P[Preload<br/>window.lexi bridge]
    P --> R[Renderer<br/>React · TanStack Query · i18next]
  end
  M -- spawns, stdin watchdog --> E[Lexi engine<br/>FastAPI · FSRS · SQLAlchemy]
  R -- "fetch + Bearer token (CORS app://lexi)" --> E
  E --> DB[(SQLite<br/>userData/lexi.db)]
  E -. optional .-> D[dictionaryapi.dev<br/>MyMemory]
  E -. optional .-> C[Claude API]
```

- The **engine** is a FastAPI app frozen with PyInstaller and spawned by Electron on a random local port with a per-session token. It prints `LEXI_READY` when it's serving and exits when its parent's stdin closes, so it never outlives the app.
- The **renderer** is served from a custom `app://lexi` protocol with a strict Content Security Policy; the window runs with context isolation and the sandbox on, and the only bridge is a typed `window.lexi` API.
- **End-to-end types**: Pydantic models → OpenAPI (`backend/openapi.json`) → generated TypeScript (`openapi-typescript`) → a typed `openapi-fetch` client. A test fails if the schema file is stale.
- **Design system in code**: role-named tokens (`--color-fg-muted`, `--color-rate-good-bg`...) with light and dark side by side through `light-dark()`; Tailwind only exposes those roles (its default palette is removed), so a raw colour can't sneak in.
- **Every state is a board**: screens are split into pure Views and container Pages; each state from [`design/states.md`](design/states.md) is rendered with messy fixtures in a built-in state gallery (`#/__boards`) and screenshotted in light and dark.

More in [`docs/PLAN.md`](docs/PLAN.md) (architecture, API contract, data model, scheduling rules) and [`DESIGN.md`](DESIGN.md) (design brief and decisions log).

## Tech stack

| Layer | Tools |
|---|---|
| Desktop | Electron 45, electron-vite, electron-builder (NSIS, dmg, AppImage) |
| Interface | React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, Radix primitives, TanStack Query, React Router, React Hook Form + Zod, i18next, Recharts, Lucide |
| Engine | Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, SQLite, `fsrs`, httpx, Anthropic SDK |
| Quality | pytest + coverage, Ruff, mypy (strict), Vitest + Testing Library, ESLint, Prettier, Playwright |
| Delivery | uv, npm, PyInstaller, GitHub Actions (CI on Linux and Windows, release builds for Windows, macOS and Linux) |

## Getting started

Prerequisites: Node 22, Python 3.12+ and [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/vinicastroo/lexi.git
cd lexi
(cd backend && uv sync)
(cd desktop && npm install)

cd desktop
npm run dev          # Electron + the engine, with hot reload
```

Browser-only mode (no Electron), handy for development and tests:

```bash
cd backend && uv run python -m lexi_api.demo --data-dir .lexi-data --reset   # optional: realistic demo data
cd backend && LEXI_DATA_DIR=.lexi-data uv run python -m lexi_api            # engine on :8765
cd desktop && npm run web                                                    # http://127.0.0.1:5173
```

To generate cards with AI, add your Claude API key in **Settings › AI**. The key stays on your machine and is never sent back to the interface.

## Tests and quality

```bash
cd backend
uv run ruff check && uv run ruff format --check && uv run mypy && uv run pytest --cov

cd desktop
npm run lint && npm run typecheck && npm test && npm run test:e2e
```

| Suite | Tests | Coverage |
|---|---|---|
| Engine (pytest) | 261 | 99.75% |
| Interface and Electron main process (Vitest) | 946 | 95.6% statements · 92.5% branches |
| End to end (Playwright, real engine + production build) | 5 flows | add a deck, study it, stats, create a card, switch language |

Type checking is strict on both sides (mypy strict, TypeScript strict), and CI runs everything on Linux plus the desktop checks and an Electron smoke test on Windows.

The design checks run in CI too: `python design/check_contrast.py` verifies WCAG AA for every text token pair in both themes, and `backend/scripts/validate_library.py` validates the deck library (schema, IPA symbols, duplicates).

## Packaging

```bash
python backend/scripts/build_backend.py --smoke   # freezes the engine with PyInstaller and checks it boots
cd desktop && npm run package -- --win            # or --mac / --linux
```

Pushing a `v*` tag builds installers for Windows, macOS and Linux on GitHub Actions and attaches them to the release.

## Design process

The interface was designed before it was coded, with the [craft](https://github.com/diego3g/craft) skills: a short interview produced the brief ([`DESIGN.md`](DESIGN.md)); the foundations (tokens and interaction rules) were rendered and approved ([`design/guide-foundations.html`](design/guide-foundations.html)); every screen got its list of states before any drawing ([`design/states.md`](design/states.md)); and each component has a guide page with a states matrix in the app's state gallery. The mascot and the cozy deck covers are hand-written SVGs themed with the same tokens.

## Project structure

```
backend/    FastAPI engine (src/lexi_api), tests, deck library, PyInstaller packaging
desktop/    Electron main and preload, React renderer, e2e tests, electron-builder config
design/     design boards, tokens guide, state lists, screenshots and their scripts
docs/       technical plan
```

## Author

Vinicius Castro · [GitHub](https://github.com/vinicastroo) · [LinkedIn](https://www.linkedin.com/in/vinicius-castro-da-costa)

Licensed under the [MIT License](LICENSE).
