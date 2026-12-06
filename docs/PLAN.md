# Lexi · technical plan

The plan every agent follows. Written by the orchestrator (Claude Opus) after the design brief; executed by Claude Sonnet agents in parallel, then integrated and reviewed by the orchestrator.

Read first: `DESIGN.md` (brief, decisions), `design/states.md` (every state of every screen), `design/guide-foundations.html` (tokens and interaction rules, rendered in `design/shots/`).

---

## 1. What we are building

Lexi is a desktop flashcard app for Brazilians learning English, inspired by Noji. Electron + React + TypeScript on the front, a local FastAPI engine in Python on the back, SQLite storage, FSRS spaced repetition. It is a **portfolio piece**: code quality, tests, docs and the commit history are part of the product.

Non-negotiables for every agent:

1. **Tests for everything you add** (owner's explicit request: "unit tests so future changes are safe"). Backend pytest coverage ≥ 85% (enforced by `pyproject.toml`); frontend Vitest coverage thresholds in `vitest.config.ts`. A module without tests is not done.
2. **Tokens only.** Every colour, radius, shadow, font and font size comes from `tokens.css` through the Tailwind utilities mapped in `app.css` (`bg-surface`, `text-fg-muted`, `border-border`, `rounded-lg`, `shadow-float`, `font-display`, `text-word`...). No hex values, no Tailwind default palette (it is removed), no `dark:` variant (roles switch theme by themselves).
3. **Interaction rules from the foundations guide.** Bordered pieces darken only the border on hover; borderless pieces use the translucent tints; hover is subtler than selected; selecting never changes font weight; the focus ring only appears from the keyboard (`:focus-visible`); loading keeps the exact size; one primary action per screen.
4. **Every string in both languages** (en and pt-BR) through i18next. No hard-coded UI text.
5. **Accessibility:** semantic HTML, labels on every control, `aria-label` on icon-only buttons, dialogs with titles, keyboard paths for every action, decorative illustrations `aria-hidden`.
6. **No git commits.** The orchestrator commits (authored by the owner). Don't run `git commit`, `git push` or change git config.
7. **Stay in your lane.** Only edit the files your section owns (§11). If you need a change elsewhere, write it in your final report instead.

## 2. Stack

| Layer | Choice | Why (portfolio and job-market signal) |
|---|---|---|
| Desktop shell | Electron 45 + electron-vite 6 + electron-builder 26 | The most requested desktop stack in TS job posts; Chromium everywhere |
| UI | React 19, TypeScript 5.9 (strict), Vite 8 | Default frontend stack in job posts |
| Styling | Tailwind CSS 4 over our design tokens | Fast, consistent, token-driven |
| Server state | TanStack Query 5 + `openapi-fetch` with types generated from the API (`openapi-typescript`) | End-to-end type safety from Pydantic to React |
| Routing | React Router 8 (hash router, works under a custom protocol) | |
| Forms | React Hook Form + Zod 4 | |
| i18n | i18next + react-i18next | |
| Charts | Recharts 3 | |
| Primitives | Radix (Dialog, DropdownMenu, Tooltip), sonner (toasts), lucide-react (UI icons) | Accessible by default |
| Backend | Python 3.12+, FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2 (typed ORM), Alembic, SQLite | FastAPI is the most used Python framework in 2025 surveys |
| Scheduling | `fsrs` 6 (py-fsrs), the algorithm Anki adopted | |
| AI | Anthropic Python SDK 2.x, model `claude-haiku-5-5`, structured outputs (`messages.parse(output_format=PydanticModel)`) | Owner's pick; AI roles |
| HTTP out | httpx (dictionary, translation) | |
| Quality | pytest + pytest-cov, Ruff (lint + format), mypy strict; Vitest + Testing Library, ESLint 10 + typescript-eslint, Prettier; Playwright (e2e) | |
| Tooling | uv (Python), npm (Node 22) | |
| Packaging / CI | PyInstaller (engine binary), electron-builder (installers), GitHub Actions | |

Everything is already installed: `backend/.venv` via `uv sync`, `desktop/node_modules` via `npm install`. **Do not add dependencies** unless your section says so; if you truly need one, add it with `uv add` / `npm install` and say so in your report.

## 3. Repository layout

```
lexi/
├── DESIGN.md                 brief + decisions log (orchestrator)
├── docs/PLAN.md              this file (orchestrator)
├── design/                   tokens guide, states, boards, render scripts, shots (orchestrator, illustration agent)
├── backend/
│   ├── pyproject.toml, uv.lock
│   ├── openapi.json          generated, committed (backend agent)
│   ├── scripts/              validate_library.py (given), build_backend.py (desktop agent)
│   ├── packaging/            PyInstaller spec (desktop agent)
│   ├── src/lexi_api/
│   │   ├── __main__.py       `python -m lexi_api`: migrate, serve, print LEXI_READY
│   │   ├── main.py           create_app()
│   │   ├── config.py         Settings (env prefix LEXI_)
│   │   ├── db.py             engine, session dependency, migrations runner
│   │   ├── models.py         SQLAlchemy models
│   │   ├── schemas.py        Pydantic API schemas
│   │   ├── security.py       bearer token dependency
│   │   ├── clock.py          injectable clock + study-day helpers
│   │   ├── errors.py         AppError + handlers
│   │   ├── routers/          health, decks, cards, library, study, stats, settings, lookup, ai, io
│   │   ├── services/         scheduler, study, stats, decks, cards, library, settings, dictionary, ai, csv_io, demo
│   │   ├── migrations/       Alembic env + versions
│   │   ├── library/          <topic>.json × 8 (content agents)
│   │   └── openapi.py        `python -m lexi_api.openapi <path>` writes the schema
│   └── tests/
├── desktop/
│   ├── package.json, configs (vite, electron-vite, vitest, eslint, prettier, tsconfig*)  (orchestrator)
│   ├── electron-builder.yml, build/ (icons)                                             (desktop, illustration)
│   ├── e2e/                  Playwright specs (phase C)
│   └── src/
│       ├── main/             Electron main process (desktop agent)
│       ├── preload/          bridge; index.d.ts is the contract (desktop agent)
│       └── renderer/
│           ├── index.html
│           └── src/
│               ├── main.tsx, app/          bootstrap, providers, router, shell (ui-kit agent)
│               ├── styles/                 tokens.css, app.css (orchestrator)
│               ├── lib/                    api client, query keys, format, tts, hotkeys, theme, runtime (ui-kit)
│               ├── i18n/                   setup + locales/<lang>/<namespace>.json (ui-kit creates all files)
│               ├── components/ui/          design-system components (ui-kit)
│               ├── components/domain/      shared domain pieces: DeckTile, CoverArt, Mascot, RatingButton... (ui-kit)
│               ├── assets/mascot, covers   SVG illustrations (illustration agent)
│               ├── boards/                 state gallery infrastructure (ui-kit)
│               └── features/<feature>/     one folder per screen (phase B agents)
└── .github/workflows/        ci.yml, release.yml (desktop agent)
```

## 4. Runtime architecture

```
┌──────────────── Electron ────────────────┐        ┌──────── lexi-backend (Python) ────────┐
│ main process                             │ spawn  │ FastAPI on 127.0.0.1:<random port>    │
│  · EngineManager: port, token, spawn,    │──────▶ │ SQLite in <userData>/lexi.db          │
│    readiness (LEXI_READY), restart, kill │ stdin  │ exits when stdin closes (watchdog)    │
│  · app:// protocol serves out/renderer   │        └───────────────▲───────────────────────┘
│ preload: window.lexi bridge (contract)   │                        │ fetch + Bearer token
│ renderer (React) ── app://lexi ──────────┼────────────────────────┘ CORS allows app://lexi
└──────────────────────────────────────────┘
```

- **Engine process.** The main process picks a free port, generates a 32-byte token and spawns the engine with env `LEXI_PORT`, `LEXI_API_TOKEN`, `LEXI_DATA_DIR=<app.getPath('userData')>`, `LEXI_CORS_ORIGINS=app://lexi,http://localhost:5173`, `LEXI_WATCH_STDIN=1`, `LEXI_ENV=production|development`. Dev command: `uv run --project ../backend python -m lexi_api` (cwd `backend/`); packaged: `<resources>/backend/lexi-backend/lexi-backend(.exe)` (PyInstaller onedir). `LEXI_BACKEND_CMD` overrides the command (tests, debugging).
- **Readiness.** The engine prints one line `LEXI_READY port=<port>` to stdout when Uvicorn is serving. The main process also polls `GET /api/health` as a fallback (timeout 30 s). Status goes to the renderer: `starting → ready | failed` (`EngineStatus` in `src/preload/index.d.ts`).
- **Shutdown.** With `LEXI_WATCH_STDIN=1` the engine exits when its stdin closes (the parent died). On quit the main process kills the child (process tree on Windows).
- **Renderer loading.** Production: custom protocol `app://lexi/` registered as standard + secure, serving `out/renderer` with path-traversal protection; unknown paths fall back to `index.html`. Development: `ELECTRON_RENDERER_URL` (Vite dev server, port 5173).
- **Bridge.** `window.lexi` (preload, `contextBridge`) exposes exactly the `LexiBridge` interface in `src/preload/index.d.ts`. `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- **Browser-only mode.** `npm run web` serves the renderer on http://127.0.0.1:5173 with no Electron. The renderer then reads `VITE_API_URL` (default `http://127.0.0.1:8765`) and `VITE_API_TOKEN` (default none). Run the engine with `uv run python -m lexi_api` (port 8765, no token). This mode powers Vitest-free manual checks, Playwright e2e and the screenshots of the state gallery.
- **Time.** Timestamps are UTC ISO 8601 on the wire. A **study day** starts at 04:00 local time (`LEXI_DAY_START_HOUR`, default 4) so late-night sessions count for the same day, like Anki. Local timezone: `LEXI_TIMEZONE` (IANA) or the system's.

## 5. Backend (backend agent)

### 5.1 Config (`config.py`, pydantic-settings, prefix `LEXI_`)
`env` (development|production|test, default development) · `host` (127.0.0.1) · `port` (8765) · `api_token` (None → no auth) · `data_dir` (default `./.lexi-data`) · `cors_origins` (list, default `http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:4173`) · `day_start_hour` (4) · `timezone` (None) · `learn_ahead_minutes` (20) · `watch_stdin` (False) · `dictionary_url` (`https://api.dictionaryapi.dev/api/v2/entries/en/`) · `translate_url` (`https://api.mymemory.translated.net/get`) · `log_level` (info). The database is `<data_dir>/lexi.db`.

### 5.2 Data model (`models.py`, SQLAlchemy 2 typed `Mapped[...]`)
- **decks**: id, name (≤80), description (≤280, null), color (DeckColor), cover (CoverKey), topic (Topic, null), level (Level, null), library_key (unique, null: which library deck it came from), created_at, updated_at.
- **cards**: id, deck_id (FK, cascade), front (≤500), back (≤1000), example (≤1000, null), phonetic (≤120, null), notes (≤2000, null), audio_url (≤500, null); FSRS state: state (int 1 learning · 2 review · 3 relearning), step (int, null), stability (float, null), difficulty (float, null), due (datetime UTC, indexed), last_review (null), reps (int, 0), lapses (int, 0); created_at, updated_at, deleted_at (soft delete for Undo). Index `(deck_id, due)`. A card is **new** while `reps == 0`.
- **review_logs**: id, card_id (FK, cascade), rating (1–4), reviewed_at (UTC, indexed), duration_ms (null), was_new (bool), state_before (int); undo snapshot: prev_state, prev_step, prev_stability, prev_difficulty, prev_due, prev_last_review, prev_reps, prev_lapses.
- **app_settings**: key (PK), value (JSON text).
- SQLite pragmas on connect: `foreign_keys=ON`, `journal_mode=WAL`.
- Alembic migrations live in `src/lexi_api/migrations` and run programmatically at startup (`db.run_migrations()`), so packaged builds upgrade old databases. `0001_initial` creates everything. Tests use a temp `data_dir`.

### 5.3 Enums (exact values, they are part of the API)
- `DeckColor`: tomato, tangerine, sunflower, lime, mint, sky, grape, rose
- `CoverKey`: work, tech, science, relationships, travel, food, health, everyday, books, music, nature, movies, sports, home, money, chat
- `Topic` (environment): work, tech, science, relationships, travel, food, health, everyday
- `Level`: basic, intermediate, advanced (CEFR A1–A2, B1–B2, C1–C2)
- `CardState`: new, learning, review, relearning (derived: `new` when reps == 0)
- Rating: 1 Again · 2 Hard · 3 Good · 4 Easy
- `Theme`: system, light, dark · `Language`: system, en, pt-BR

Topic defaults (library decks and the "new deck" form): work → sky + work · tech → grape + tech · science → mint + science · relationships → rose + relationships · travel → tangerine + travel · food → tomato + food · health → lime + health · everyday → sunflower + everyday.

### 5.4 Scheduling (`services/scheduler.py`)
Wrap `fsrs.Scheduler(desired_retention=<setting>, learning_steps=(1 min, 10 min), relearning_steps=(10 min,), maximum_interval=36500, enable_fuzzing=True)`. Convert DB rows to `fsrs.Card(state, step, stability, difficulty, due, last_review)`; a new card is `fsrs.Card(due=now)`. Interval previews use a twin scheduler with `enable_fuzzing=False` and return, per rating, the due date and the seconds from now. Lapse: rating Again on a card whose state before was review.

### 5.5 Study queue (`services/study.py`)
Given `now`, optional `deck_id`, settings and the study day:
1. learning/relearning cards (reps > 0) due ≤ now, by due;
2. review cards due ≤ now, by due;
3. new cards (reps == 0) by created_at, id, while the daily allowance lasts: `new_cards_per_day − new cards answered this study day` (global across decks);
4. learning/relearning cards due ≤ now + learn_ahead (20 min), by due (so a session never stalls on a 1-minute step).
Counts: `new = min(new available, allowance)`, `learning` = items of 1 and 4, `review` = items of 2. `next_due_at` = earliest future due among reviewed cards when nothing is left. Soft-deleted cards never appear.
Review: apply FSRS, store the undo snapshot, update the card, reps += 1. Undo: restore the latest review log's snapshot and delete it (409 `nothing_to_undo` when empty).

### 5.6 Stats (`services/stats.py`)
- Streak: consecutive study days with ≥ 1 review ending today (or yesterday if nothing yet today); `best` is the longest run; `at_risk` = current > 0 and nothing studied today.
- Today: reviews, new_learned (was_new), again, time_ms (sum of duration_ms), goal (daily_goal), goal_met.
- Retention (30 days): share of answers that weren't Again among reviews of cards that were in review state; `null` under 10 such reviews; return the sample size too.
- Card breakdown: new, learning (learning + relearning), young (review, stability < 21), mature (review, stability ≥ 21).
- Activity: reviews per study day for the last N days (default 84), zeros included, oldest first.
- Forecast: reviewed cards due per study day for the next N days (default 14); day 0 includes overdue.
- Hardest: cards with lapses ≥ 1 by lapses desc, then again rate.
- Session: summary of the logs since a timestamp (optional deck).

### 5.7 Library (`services/library.py`)
Loads `library/<topic>.json` (schema checked by `scripts/validate_library.py`, keep the loader's models identical). 24 decks: 8 topics × 3 levels. Install creates a deck with the topic's colour and cover, `topic`, `level`, `library_key`, and new cards. Installing twice → 409 `already_installed` with `deck_id`. Names and descriptions come localized (`lang` query param: en | pt-BR, default en). Card content is always English front, Portuguese back. Ship the files with the package (PyInstaller data).

### 5.8 Lookup (`services/dictionary.py`)
`GET {dictionary_url}{word}` (dictionaryapi.dev) and, concurrently (`asyncio.gather`), `GET {translate_url}?q=<word>&langpair=en|pt-BR` (MyMemory) for a suggested translation. Map: 404 → 404 `not_found`; connection errors → 503 `offline`; other failures → 502 `upstream_error`. Translation is best effort (null on any failure, 4 s timeout). One shared `httpx.AsyncClient` created in the app lifespan, injected as a dependency (tests use `httpx.MockTransport`). Keep at most 5 definitions per part of speech; pick the first phonetic text and the first non-empty audio URL.

### 5.9 AI generation (`services/ai.py`)
- `CardGenerator` Protocol: `async generate(text, count, level, existing_fronts) -> GeneratedCards`.
- `AnthropicCardGenerator`: `AsyncAnthropic(api_key=..., max_retries=1, timeout=60)` then `await client.messages.parse(model=settings.ai_model, max_tokens=4096, system=..., messages=[...], output_format=CardsPayload)` and read `response.parsed_output`. Model default `claude-haiku-5-5`.
- System prompt: an English teacher for Brazilian Portuguese speakers; exactly N cards; front in English (word, phrasal verb or short phrase), back a short Portuguese (Brazil) meaning, one natural English example using the front, IPA (US) between slashes for words and short phrases, optional notes in Portuguese (false friends, register, irregular forms); CEFR guidance per level; if the text is a word list, one card per word; if it's a topic or a passage, pick the most useful items; never repeat any of the existing fronts given.
- Error mapping (status · code): no key 400 `no_api_key`; `AuthenticationError`, `PermissionDeniedError` 401 `invalid_api_key`; `RateLimitError`, `OverloadedError`, `ServiceUnavailableError`, `InternalServerError` 503 `busy`; `APIConnectionError`, `APITimeoutError` 503 `offline`; `PaymentRequiredError` 402 `billing`; parse failure or empty output 502 `bad_output`.
- Mark `duplicate: true` on cards whose normalized front already exists in the target deck.
- `POST /api/settings/ai/test` makes a 1-token call and maps errors the same way.
- The generator is a FastAPI dependency; tests override it with a fake. Add one adapter test with `anthropic.DefaultAsyncHttpxClient(transport=httpx2.MockTransport(...))` to cover the error mapping (the SDK uses `httpx2`).
- The API key lives in `app_settings` (local file) and is **never** returned: only `has_api_key` and a hint like `…a1B2`.

### 5.10 CSV (`services/csv_io.py`)
Import (`multipart file`, ≤ 2 MB): UTF-8 (with or without BOM), delimiter sniffed among `, ; \t`, optional header row (`front,back,example,phonetic,notes` in any order); rows need front and back; duplicates of existing fronts in the deck are skipped. Result: imported, skipped, errors `[{line, message}]` (max 50). Export: CSV with header, UTF-8 with BOM (opens right in Excel).

### 5.11 Errors
Every non-2xx response: `{"detail": {"code": "<snake_case>", "message": "<English sentence>", ...extra}}` through an `AppError(status, code, message, **extra)` exception and handler. FastAPI's 422 validation errors keep their default shape. Codes: `unauthorized`, `not_found`, `deck_not_found`, `card_not_found`, `already_installed`, `nothing_to_undo`, `no_api_key`, `invalid_api_key`, `busy`, `offline`, `billing`, `bad_output`, `upstream_error`, `invalid_csv`, `file_too_large`.

### 5.12 Auth and CORS
If `api_token` is set, every `/api/*` route except `/api/health` requires `Authorization: Bearer <token>` (constant-time compare) → 401 `unauthorized`. CORS from `cors_origins` (allow `Authorization`, `Content-Type`; all methods). Preflight requests must pass without a token.

### 5.13 Entry point and tooling
- `python -m lexi_api`: configure logging, create the data dir, run migrations, start Uvicorn (one worker, `host`/`port` from settings), print `LEXI_READY port=<port>` (flush) once serving, stdin watchdog thread when `watch_stdin`.
- `python -m lexi_api.openapi <path>` writes the OpenAPI schema (sorted keys, 2-space indent). Commit the result as `backend/openapi.json`; the frontend generates its types from it.
- `python -m lexi_api.demo [--data-dir DIR] [--days 60] [--seed 7]` fills a database with 6 installed library decks and a realistic, deterministic review history (FSRS-driven, some misses, a current streak). Used for screenshots and manual testing.
- Checks that must pass: `uv run ruff check`, `uv run ruff format --check`, `uv run mypy`, `uv run pytest --cov` (≥ 85%).

## 6. API contract

All routes are under `/api`. JSON in and out. Times are UTC ISO 8601. IDs are integers. Pydantic models live in `schemas.py`; names below are the schema names that appear in OpenAPI (keep them, the frontend imports them by name).

**Health** · `GET /health` → `Health {status: "ok", version}` (no auth).

**Decks**
- `GET /decks` → `DeckOut[]` (sorted by created_at)
- `POST /decks` `DeckCreate {name, description?, color, cover, topic?, level?}` → 201 `DeckOut`
- `GET /decks/{deck_id}` → `DeckOut` · `PATCH /decks/{deck_id}` `DeckUpdate` (all optional) → `DeckOut` · `DELETE /decks/{deck_id}` → 204
- `GET /decks/{deck_id}/cards?q=&sort=next_review|newest|alphabetical&offset=0&limit=100` → `CardPage {items: CardOut[], total, offset, limit}` (q matches front, back, example; case-insensitive)
- `POST /decks/{deck_id}/import` (multipart `file`) → `ImportResult {imported, skipped, errors: ImportError[] {line, message}}`
- `GET /decks/{deck_id}/export` → `text/csv` attachment
- `DeckOut {id, name, description, color, cover, topic, level, library_key, created_at, updated_at, counts: DeckCounts}`
- `DeckCounts {total, new, learning, review_due, due_now, mature, next_due_at}` (`due_now` = learning due within learn-ahead + review due now)

**Library**
- `GET /library?lang=en|pt-BR` → `LibraryDeckOut[]` (24) `{key, topic, level, name, description, color, cover, card_count, installed, installed_deck_id, sample: LibrarySample[] {front, back} (3)}`
- `POST /library/{key}/install` → 201 `DeckOut` (409 `already_installed` with `deck_id`)

**Cards**
- `POST /cards` `CardCreate {deck_id, front, back, example?, phonetic?, notes?, audio_url?}` → 201 `CardOut`
- `POST /cards/bulk` `CardBulkCreate {deck_id, cards: CardDraft[]}` → 201 `CardOut[]`
- `GET /cards/duplicate?deck_id=&front=` → `DuplicateCheck {exists, card_id}`
- `GET /cards/{card_id}` → `CardOut` · `PATCH /cards/{card_id}` `CardUpdate` (all optional, includes `deck_id` to move) → `CardOut`
- `DELETE /cards/{card_id}` → 204 (soft) · `POST /cards/{card_id}/restore` → `CardOut` · `POST /cards/{card_id}/reset` → `CardOut` (back to new)
- `CardOut {id, deck_id, front, back, example, phonetic, notes, audio_url, state: CardState, due, last_review, reps, lapses, stability, difficulty, created_at, updated_at}`

**Study**
- `GET /study/next?deck_id=` → `StudyNext {card: StudyCard | null, counts: StudyCounts {new, learning, review}, next_due_at}`
- `StudyCard {card: CardOut, deck: DeckRef {id, name, color, cover}, intervals: IntervalPreview[] {rating, due, seconds}}` (4 items, ratings 1–4)
- `POST /study/review` `ReviewIn {card_id, rating, duration_ms?}` → `ReviewOut {review_id, card: CardOut}`
- `POST /study/undo` → `UndoOut {card: CardOut}` (409 `nothing_to_undo`)

**Stats**
- `GET /stats/overview` → `StatsOverview {streak: Streak {current, best, studied_today, at_risk}, today: TodayStats {reviews, new_learned, again, time_ms, goal, goal_met}, retention: Retention {rate, sample}, cards: CardBreakdown {total, new, learning, young, mature}}` (`rate` is null under 10)
- `GET /stats/activity?days=84` → `ActivityDay[] {date: "YYYY-MM-DD", reviews}`
- `GET /stats/forecast?days=14` → `ForecastDay[] {date, due}`
- `GET /stats/hardest?limit=5` → `HardCard[] {id, deck_id, front, back, lapses, again_rate}`
- `GET /stats/session?since=<iso>&deck_id=` → `SessionSummary {reviews, again, accuracy, new_learned, time_ms}` (`accuracy` null when no reviews)

**Settings**
- `GET /settings` → `SettingsOut {daily_goal, new_cards_per_day, desired_retention, level, theme, language, tts_voice, tts_rate, ai: AiSettings {model, has_api_key, api_key_hint}}`
- `PATCH /settings` `SettingsPatch` (all optional; `ai_api_key` sets the key, `null` clears it; `ai_model`) → `SettingsOut`
- Defaults and bounds: daily_goal 30 (1–500), new_cards_per_day 15 (0–200), desired_retention 0.90 (0.80–0.97), level intermediate, theme system, language system, tts_voice null, tts_rate 1.0 (0.5–1.5), model `claude-haiku-5-5`.
- `POST /settings/ai/test` → `AiTestResult {ok, code, message}`
- `POST /settings/reset-progress` → 204 (every card back to new, logs deleted)

**Lookup** · `GET /lookup?word=` → `LookupResult {word, phonetic, audio_url, meanings: Meaning[] {part_of_speech, definitions: Definition[] {definition, example}}, translation, source}`

**AI** · `POST /ai/generate` `GenerateIn {text (1–10000), deck_id, count (5–30, default 15), level}` → `GenerateOut {cards: GeneratedCard[] {front, back, example, phonetic, notes, duplicate}, requested, model}`

**Export everything** · `GET /export` → JSON backup `{version, exported_at, settings (no API key), decks: [{...deck, cards: [...card fields]}], review_logs: [...]}` as an attachment.

## 7. Frontend (ui-kit agent in phase A, screen agents in phase B)

### 7.1 Bootstrap
`main.tsx`: `getRuntimeConfig()` (window.lexi in Electron, env in the browser) → `initApi(config)` → `initI18n()` → render `<App/>` with `QueryClientProvider`, Radix `TooltipProvider`, `<Toaster/>`, `<EngineGate>` (desktop: shows **0 · App · starting / engine failed** from `EngineStatus`; browser: polls `/api/health`), then the router. Settings drive theme (`data-theme` on `<html>`, removed for system) and language ('system' → `navigator.language` starts with "pt" → pt-BR, else en).

### 7.2 API client (`lib/api.ts`)
`openapi-fetch` `createClient<paths>({ baseUrl })` with a middleware that adds `Authorization: Bearer <token>` when present. `unwrap()` turns `{data, error, response}` into data or throws `ApiError {status, code, message, extra}` (handles both our error shape and FastAPI's 422 list). Types come from `lib/api-schema.d.ts`, generated by `npm run gen:api` from `backend/openapi.json`; export friendly aliases in `lib/api-types.ts` (`type DeckOut = components['schemas']['DeckOut']`...). Never hand-write API types.

### 7.3 Server state
TanStack Query; keys only from `lib/query-keys.ts` (given). Feature hooks live in `features/<feature>/queries.ts`. Invalidation: any deck/card/library/import change → `qk.decks.all`, `qk.study.all`, `qk.stats.all`; review/undo → `qk.decks.all`, `qk.stats.all`; settings patch → `setQueryData(qk.settings)` and invalidate `qk.study.all` when limits or retention change. Defaults: `staleTime 30s`, `retry 1`, `refetchOnWindowFocus false`.

### 7.4 Views and pages (how screens are built)
Every screen is two components:
- `XxxView` (pure): props in, callbacks out, no hooks that fetch, no router access. It renders **every state** from `design/states.md` through props (`status: 'loading' | 'error' | 'ready'`, data, flags).
- `XxxPage` (container): wires queries, mutations, router and hotkeys into the view.
Each feature exports boards from `features/<feature>/<feature>.boards.tsx`: one board per state in `design/states.md`, named exactly `<n> · <Screen> · <state>`, rendered with realistic messy fixtures from `features/<feature>/fixtures.ts`. Unit tests (`*.test.tsx`) cover the view's states and the page's wiring (mock the query hooks).

### 7.5 State gallery (`boards/`, ui-kit agent)
- `#/__boards` lists every board (grouped by number), `#/__boards/<id>` renders one at 1280×800 with the app frame when `layout: 'app'` (sidebar shown, the screen's nav item selected), `'full'` for Study, `'dialog'` for dialogs over a dimmed page, `'bare'` for component guides. `?theme=light|dark` forces the theme.
- Boards are collected with `import.meta.glob('../**/*.boards.tsx', { eager: true })`, each module exporting `boards: Board[]` with `{ id, title, section, layout, render }` (`id` like `1.1-today-default`). Expose `window.__LEXI_BOARDS__ = [{id, title}]` for the screenshot script.
- Available in dev builds and when `VITE_ENABLE_BOARDS=1`; never in the packaged app.
- Component guides (craft-system "anatomy + states matrix") are boards too: `guide-button`, `guide-field`, `guide-deck-tile`, `guide-rating-button`... each a table of variants × states (normal, hover, pressed, focus, disabled, loading, selected) with live components frozen in each state (`data-state` props or forced classes), plus a one-line legend per rule.

### 7.6 i18n
i18next with namespaces, resources bundled from `i18n/locales/<lang>/<ns>.json` via `import.meta.glob`. Namespaces: `common` (buttons, units, errors by API code), `app` (shell, engine states), `today`, `decks`, `library`, `deck`, `card`, `ai`, `study`, `session`, `stats`, `settings`. The ui-kit agent creates all 24 files (`{}` for screens it doesn't own) and the typed resources declaration so keys are type-checked. Pluralization with i18next `_one/_other`. Voice and tone: `design/guide-foundations.html` › How we write.

### 7.7 Shared libs (ui-kit agent)
- `lib/format.ts` (Intl, both languages): `formatInterval(seconds)` for rating buttons (<1m, 6m, 1d, 4d, 3mo, 1.2y · pt-BR <1 min, 6 min, 1 dia...), `formatRelative(date)` ("in 3h", "em 3 h"), `formatDuration(ms)`, `formatNumber`, `formatPercent`, `formatShortDate`.
- `lib/tts.ts`: English voices from `speechSynthesis`, `speak(text, {voiceURI, rate})`, `stop()`, `useSpeech()`; `playPronunciation({audioUrl, text})` plays the recorded audio and falls back to TTS.
- `lib/hotkeys.ts`: `useHotkeys(bindings, {enabled})` with names like `space`, `1`, `escape`, `mod+enter`, `/`; ignored while typing in fields unless the binding opts in.
- `lib/theme.ts`, `lib/runtime.ts`, `lib/cn.ts` (clsx + tailwind-merge configured for our custom utilities).

### 7.8 Components (ui-kit agent; each with a guide board and tests)
`components/ui`: Button (primary, secondary, ghost, danger · sm 32 / md 40 / lg 48 · loading keeps size · icon · kbd hint), IconButton (needs `label`, shows a tooltip), Input, Textarea (auto-grow to N rows), Field (label, optional tag, hint, error, counter), Select (native, styled), Checkbox, SegmentedControl (radio group, bordered, selected state), Slider, Dialog (Radix; sizes 520 / 680; open 250 ms, close 150 ms), ConfirmDialog (danger variant), Menu (Radix DropdownMenu), Tooltip, Toaster + `toast` helpers (with an action for Undo), Kbd, Chip (tones neutral, accent, success, warn, danger, info, streak), ProgressBar, ProgressRing, Skeleton (static under reduced motion), Spinner, EmptyState (the one standard empty piece; optional mascot), ErrorState (inline card with Try again), Banner (inside dialogs and panels).
`components/domain`: Mascot (`expression`, `size`, `tone: brand|ink`), CoverArt (`cover`, `size`), CoverTile (cover on the deck's `-bg` colour), DeckTile (cover, name, topic, LevelMeter, due/new chips, mastery bar; hover, pressed, focus), LevelMeter (three bars + label + CEFR), StreakChip, CountsBar (new · learning · review in info · warn · success), RatingButton (again, hard, good, easy · interval · key hint · loading · pressed-by-key), StatTile, AppShell (sidebar 240: logo mascot + "Lexi", nav Today · Decks · Library · Stats · Settings with Lucide icons, streak at the bottom, version), PageHeader.

### 7.9 Screens (phase B; numbering from `design/states.md`)
- **screens-a**: 1.1 Today, 2.1 Decks (+ New deck dialog with colour and cover pickers), 2.5 Library, 2.2 Deck (+ import, export, delete).
- **screens-b**: 2.3 Card editor (dialog, with lookup), 2.4 Generate with AI (dialog), 5.1 Settings.
- **screens-c**: 3.1 Study, 3.2 Session complete, 4.1 Stats, 0 App states (starting, engine failed) in `features/app`.
Study keys: Space flips, then Space = Good; 1–4 answer; P listen; E edit; U undo; Esc exit. Session complete receives `{since, deckId}` and reads `GET /stats/session`.

## 8. Illustrations (illustration agent)

- **Mascot "Lexi"**: base in `design/mascot/lexi-base.svg`: a flashcard standing on its little feet in front of a peach card (a deck); the face is only two eyes (white with dark pupils), no mouth and no cheeks. 8 expressions as separate SVGs in `desktop/src/renderer/src/assets/mascot/`: `idle`, `happy`, `wink`, `wow`, `sleepy`, `cheer` (with sparkles), `think`, `love`; emotion comes from the eye shapes and small extras. Colours only through `var(--mascot-body, var(--color-accent))`, `var(--mascot-back, var(--color-illo-peach))`, `var(--mascot-eye, var(--color-illo-highlight))`, `var(--mascot-pupil, var(--color-illo-ink))`, `var(--color-illo-shadow)`, `var(--color-illo-butter)` (sparkles), `var(--color-illo-blush)` (love hearts). viewBox `0 0 128 128`, no `width`/`height` attributes, no ids that could clash (or prefix them), no `<style>`, no text, no gradients, no filters.
- **App icon**: `desktop/build/icon.svg` with **fixed hex colours** (no CSS variables: icon renderers don't know our tokens): the brand mascot (idle) on a cream squircle; export `icon.png` 1024×1024 (and 512, 256) with Playwright; electron-builder converts it.
- **Deck covers**: 16 cozy SVGs in `desktop/src/renderer/src/assets/covers/<key>.svg` for every `CoverKey` (§5.3): work (laptop + mug), tech (phone or monitor with code), science (round flask with bubbles), relationships (two mugs and a heart), travel (suitcase with a sticker), food (noodle bowl), health (apple with a leaf or a heart with a pulse), everyday (sunny window or alarm clock), books, music (headphones), nature (potted plant), movies (popcorn), sports (ball), home (little house), money (piggy bank), chat (two speech bubbles). Style: flat, chunky and rounded (same corner language as the mascot), 2 to 4 colours from `--color-illo-*` plus `--color-illo-shade` overlays for depth and `--color-illo-highlight` dots, a soft `--color-illo-shadow` ground ellipse, small cozy details (steam, sparkles, leaves). No faces, no outlines heavier than 2px, no gradients, no text. viewBox `0 0 96 96`.
- **Boards**: `design/guide-mascot.html` (the expression row like the reference, brand and ink, sizes 128/64/32, on light and dark) and `design/guide-covers.html` (every cover on every deck colour, 96 and 48 px). Render them with `python design/render.py guide-mascot guide-covers` and look at the images; fix what looks off before finishing.

## 9. Content (content agents)

`backend/src/lexi_api/library/<topic>.json`, validated by `uv run python scripts/validate_library.py <topic>` (no errors; read the warnings). Shape:

```json
{
  "topic": "work",
  "decks": [
    {
      "key": "work-basic",
      "level": "basic",
      "name": { "en": "First week at work", "pt-BR": "Primeira semana no trabalho" },
      "description": { "en": "Everyday office words: meetings, schedules and coworkers.", "pt-BR": "Palavras do escritório: reuniões, horários e colegas." },
      "cards": [
        { "front": "meeting", "back": "reunião", "example": "Our team meeting starts at nine.", "phonetic": "/ˈmiːtɪŋ/", "notes": null }
      ]
    }
  ]
}
```

Rules: three decks per topic (basic, intermediate, advanced), **15 cards each**; fronts unique across the topic; front in English (lowercase unless a proper noun; verbs without "to" unless needed; phrasal verbs and short phrases welcome from intermediate on); back a short Portuguese (Brazil) meaning (≤ 60 characters is ideal; two senses separated by "; " when both are common); one natural example (8–20 words) that uses the front and fits the topic; IPA between slashes for words and short phrases (null for long phrases), broad General American like Cambridge's US entries but **without diacritics**: write the flap as t (/ˈmiːtɪŋ/, /ˈwɑːtɚ/), r as r, ɚ and ɝ for r-coloured vowels, ˈ and ˌ for stress, ː allowed, syllable dots optional (the validator rejects other symbols); notes in Portuguese only when they help (false friends, irregular forms, register, a common mistake by Brazilians). Levels follow CEFR: basic A1–A2 (high-frequency words), intermediate B1–B2 (collocations, phrasal verbs), advanced C1–C2 (idioms, nuance, formal register). Work includes job interview phrases (intermediate and advanced); phrasal verbs appear in Work and Everyday. Accuracy matters more than cleverness: double-check every translation and IPA.

## 10. Desktop shell, packaging, CI (desktop agent)

- `src/main/engine.ts`: `EngineManager` with injectable `spawn`, port finder and clock, so it's unit-testable (Vitest, node project). Handles command resolution (§4), env, `LEXI_READY` parsing, health polling fallback, status events, restart, stop, stderr tail for the "engine failed" screen, log file `<userData>/logs/engine.log`.
- `src/main/index.ts`: single instance lock, window 1280×800 (min 960×640), `show: false` until `ready-to-show`, background colour from `nativeTheme`, `app://` protocol (§4), security (contextIsolation, sandbox, no node integration, deny `window.open` and open http(s) in the system browser, block navigation away from the app origin), CSP header for `app://` responses (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; media-src 'self' https: blob: data:; font-src 'self' data:; connect-src 'self' http://127.0.0.1:*`), IPC handlers for the bridge.
- `src/preload/index.ts`: implements `LexiBridge` with `contextBridge` + `ipcRenderer` only.
- Smoke test: `LEXI_SMOKE_TEST=1` makes the app quit with code 0 once the engine is ready and the window has loaded (1 otherwise); verify with `xvfb-run -a npx electron-vite preview` or `xvfb-run -a npx electron .` after `npm run build` (xvfb is installed).
- `backend/packaging/lexi-backend.spec` + `backend/scripts/build_backend.py`: PyInstaller **onedir** build named `lexi-backend`, including `lexi_api/migrations` and `lexi_api/library` data; output `backend/dist/lexi-backend/`. Prove it on Linux: build, run with `LEXI_PORT` and hit `/api/health`.
- `electron-builder.yml`: appId `dev.vinicastro.lexi`, productName Lexi, output `release/`, `files: out/**`, `extraResources: ../backend/dist/lexi-backend → backend/lexi-backend`, Windows NSIS (x64, per-user), macOS dmg, Linux AppImage, icons from `build/`.
- `.github/workflows/ci.yml` (push + PR): backend (uv, ruff, ruff format check, mypy, pytest with coverage, `openapi.json` up to date), desktop (Node 22, npm ci, lint, prettier check, typecheck, vitest with coverage, build), design (`python design/check_contrast.py`), library (`validate_library.py`). `release.yml` (tags `v*`): matrix windows/macOS/ubuntu, build engine with PyInstaller, `npm run package`, upload installers to the GitHub Release.

## 11. Ownership (who may edit what)

| Path | Owner |
|---|---|
| `backend/src/lexi_api/**` except `library/*.json`; `backend/tests/**`; `backend/openapi.json`; `backend/alembic.ini` | backend |
| `backend/src/lexi_api/library/{work,tech}.json` | content-1 |
| `…/library/{science,relationships}.json` | content-2 |
| `…/library/{travel,food}.json` | content-3 |
| `…/library/{health,everyday}.json` | content-4 |
| `desktop/src/renderer/src/assets/**`, `desktop/build/icon.*`, `design/guide-mascot.html`, `design/guide-covers.html`, `design/mascot/**` | illustration |
| `desktop/src/renderer/src/{main.tsx, app/**, components/**, lib/** (not query-keys.ts, api-schema.d.ts), i18n/**, boards/**, test/**}` and `features/*/index.ts` placeholders | ui-kit |
| `desktop/src/main/**`, `desktop/src/preload/**`, `desktop/electron-builder.yml`, `backend/packaging/**`, `backend/scripts/build_backend.py`, `.github/**` | desktop |
| `desktop/src/renderer/src/features/<feature>/**` + that feature's i18n namespace files | the phase B agent that owns the screen |
| Everything else (`DESIGN.md`, `docs/`, `design/` boards and scripts, configs, `tokens.css`, `app.css`, `query-keys.ts`, root files) | orchestrator |

## 12. Definition of done (every agent)

1. Your section's features work and match `design/states.md` and the foundations guide.
2. Your checks pass: backend `ruff check`, `ruff format --check`, `mypy`, `pytest --cov`; desktop `npm run lint`, `npm run typecheck`, `npm test` (and `npm run format:check` on your files).
3. Tests cover your code (thresholds above) and test behaviour, not implementation details.
4. Final report (your last message): what you built, files touched, how to run it, test results (numbers), anything you couldn't do or that needs the orchestrator, and any deviation from this plan with the reason.
