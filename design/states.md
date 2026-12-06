# Lexi · screen states

Written with `craft-states` before any screen was built. Each screen walks the catalogue groups (Data, System, Activity, People, Interaction).

- ✓ applies: what the screen shows
- ✗ doesn't apply: why
- ? open question for the owner

Boards are named `<n> · <screen> · <state>` and live in the app's state gallery (route `#/__boards`, dev builds), rendered to `design/shots/boards/`. Interaction states (hover, pressed, focus, disabled, loading, selected) come from the components' states matrices (`#/__boards/guide-*`); a screen only shows one when it changes layout or content.

Approval: delegated by the owner on 2026-12-06 ("go ahead, I'll review tomorrow").

Mascot: Lexi appears only in 0 · starting, the empty states (one standard empty piece with a mascot slot) and 3.2 · Session complete. Deck tiles show the deck's cozy cover on its colour, the topic and a level meter (Basic · Intermediate · Advanced as 1 to 3 bars, never a colour).

Sample data is long and messy on purpose: deck "Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager", fronts like "to put up with something you can't change", counts like 1,234.

---

## 0 · App (whole window)

| State | |
|---|---|
| ✓ starting | Mascot (sleepy, blinking) and "Starting Lexi…" while the local engine (Python) boots. After 3 s: "Still starting, first launch takes a bit longer". |
| ✓ engine failed | Full window, mascot (wow): "Lexi's engine didn't start" + Restart + Copy error details. |
| ✗ offline | The core app is local. Only online features (dictionary, AI, recorded audio) show their own inline offline states. |
| ✗ roles, someone else, expired | One person, one window, nothing expires. |
| ✓ toasts | Bottom right. Success after create/edit; delete card has Undo for 5 s. |

## 1.1 · Today

**Data**
- ✓ default: greeting by time of day, streak chip, daily goal ring (reviews done of goal), counts (due · new · learning), primary "Study now · 34", decks with cards due (up to 6 tiles, deck colours), "Up next: 21 tomorrow".
- ✓ empty first time (no decks): mascot (happy) welcome "Your English starts here", a level picker (Basic · Intermediate · Advanced, preselected from Settings), the 8 library decks of that level as cover tiles to add in one click, "Browse the library", "Create a deck", "Generate with AI".
- ✓ all done today: ring complete, "All caught up! Next review in 3h"; the primary action becomes "Add new cards".
- ✓ one item: one deck with one card due; the list still looks intentional.
- ✓ many: 40 decks with cards due: top 6 by due count + "See all decks (40)".
- ✓ very long text: deck names wrap to 2 lines then truncate; counts up to 1,234.
- ✓ custom deck without topic or level: tile shows only the cover and name.

**System**
- ✓ first load: skeleton of streak, ring, counts and 3 tiles in the final layout.
- ✓ refresh: back from Study, counts update in place, no skeleton.
- ✓ couldn't load: inline card "Couldn't load today's plan" + Try again.
- ✗ offline, partly failed, slow: one local source answering in milliseconds.
- ✗ changed while viewing, someone else, expired: one person, one window.

**Activity**
- ✓ streak states: 0 ("Start a streak today"), at risk (evening, nothing studied: "Study 1 card to keep your 12 day streak"), extended today (flame filled).
- ✗ in progress, undo: nothing runs here; sessions happen in Study.

**People**
- ✓ first time vs returning: first time is the empty state above.
- ✗ roles: one person.

## 2.1 · Decks

**Data**
- ✓ default: grid of deck tiles (cover on the deck colour, name, topic, level meter, cards, due and new chips, mastery bar), "New deck" (primary), "Browse the library", "Generate with AI", search, filter chips by level (All · Basic · Intermediate · Advanced) and a "Group by environment" toggle (sections Work, Tech, Science...).
- ✓ empty first time: the same welcome piece as Today (one standard empty state).
- ✓ filtered to nothing: "No decks match 'idioms'" + Clear search.
- ✓ one / few: a single tile; three tiles leave the rest of the grid empty, aligned left.
- ✓ many: 60 decks, the grid scrolls under a sticky header.
- ✓ very long text: names wrap to 2 lines; 9,999 cards.
- ✓ missing optional: custom deck without topic or level; a deck with no cards ("Empty · add cards").

**System**
- ✓ first load: skeleton tiles. ✓ couldn't load: inline error + Try again. ✓ refresh in place.
- ✗ offline, slow, someone else: local, one person.

**Activity**
- ✓ new deck dialog: name (required), environment (optional; picking one suggests its cover and colour), level (optional), cover (16 cozy covers, selected state), colour (8 swatches, selected state), live tile preview; saving keeps the button size; couldn't save shows a banner inside the dialog and keeps the values.
- ✓ created just now: toast and the new tile briefly highlighted.

## 2.5 · Library

**Data**
- ✓ default: 8 environments as sections (Work, Tech, Science, Relationships, Travel, Food, Health, Everyday), each with its 3 level decks as cover tiles (name, level meter, CEFR, 15 cards, 3 sample words), "Add" per deck; level filter chips (All · Basic · Intermediate · Advanced) preselected from Settings.
- ✓ already added: tile shows "Added" with a check and "Open deck" instead of "Add".
- ✓ all of a level added: the section shows them all as added; nothing special.
- ✓ filtered by level: 8 tiles, one per environment.
- ✓ very long text: Portuguese names are longer ("Negociação e liderança no trabalho") and wrap to 2 lines.
- ✗ empty: the library always ships 24 decks.

**System**
- ✓ first load: skeleton sections. ✓ couldn't load: inline error + Try again.
- ✓ adding: the Add button shows loading at the same size; ✓ couldn't add: toast with Try again, the tile stays.

**Activity**
- ✓ added just now: toast "Work · Basic added. 15 new cards" with "Study now".

## 2.2 · Deck

**Data**
- ✓ default: header on the deck colour (cover, name, topic, level meter, description, total · due · new · learning), primary "Study this deck · 12", "Add card", menu (Edit deck, Generate with AI, Import CSV, Export CSV, Delete deck); card list (front, meaning, next review "in 3 days" or "New", state chip), search, sort (next review, newest, A to Z).
- ✓ empty first time (no cards): mascot (think) "No cards yet" + Add card · Generate with AI · Import CSV.
- ✓ filtered to nothing: "No cards match 'bring up'" + Clear search.
- ✓ nothing due: primary disabled with its reason, "Nothing due · next card in 2h"; Add card stays.
- ✓ one card; ✓ many: 1,200 cards, 100 at a time with "Load more", sticky header.
- ✓ very long text: fronts of 120 characters and examples of 300 truncate in the row; full text in the editor.
- ✓ missing optional: rows without example or IPA show only front and meaning.

**System**
- ✓ first load: skeleton rows. ✓ couldn't load: inline error + Try again.
- ✓ deck not found (deleted): "This deck doesn't exist anymore" + Back to decks.

**Activity**
- ✓ import CSV: picking a file, "Importing 120 cards…", result "Imported 118 · skipped 2 duplicates" with the skipped lines listed.
- ✓ delete deck: confirm dialog with the card count, "This can't be undone" (no undo).
- ✓ delete card: toast "Card deleted" with Undo · 5 s (soft delete + restore).
- ? Export CSV in v1 (assumed yes, simple).

## 2.3 · Card editor (dialog)

**Data**
- ✓ new: Front (English, required), Meaning (Portuguese, required), Example sentence, Phonetic (IPA), Notes (optional fields marked "optional"); "Look up" next to Front; Listen; "Save" (primary), "Save and add another" (Ctrl+Enter), Cancel.
- ✓ edit: same fields filled + "Next review in 4 days · reviewed 6 times" + Reset progress + Delete.
- ✓ very long text: textareas grow to 4 lines then scroll; counters near limits (front 500, meaning 1,000).
- ✓ duplicate front in the deck: warning, not blocking: "This deck already has 'bring up'".

**System**
- ✓ look up loading: spinner in the Look up button, fields stay editable.
- ✓ look up result with several meanings: list of definitions by part of speech; picking one fills the example; IPA, audio and a suggested translation fill empty fields only.
- ✓ look up no entry: "No entry for 'gonna'. Fill it in yourself."
- ✓ look up offline: "You're offline. Look up needs the internet."
- ✓ look up failed: "Couldn't reach the dictionary. Try again."
- ✓ saving keeps the button size; ✓ couldn't save: banner in the dialog, values kept.

**Activity**
- ✓ validation: required fields show the error under the field.
- ✓ unsaved changes on close: "Discard changes?" confirm.
- ✓ saved: toast "Card added"; with "Save and add another" the form clears and focus returns to Front.

## 2.4 · Generate with AI (dialog)

**Data**
- ✓ default: big text area "Paste a text, a list of words or a topic", target deck, number of cards (5 to 30), level (Basic · Intermediate · Advanced, preselected from the deck or Settings), primary "Generate".
- ✓ no API key: piece inside the dialog: "Add your Claude API key to generate cards" + Open Settings.
- ✓ very long input: up to 10,000 characters with a counter; over the limit blocks Generate with the reason.
- ✓ result preview: generated cards with a checkbox each (all on), front · meaning · example; primary "Add 18 cards to Phrasal verbs".
- ✓ fewer than asked: "Got 12 of 20 cards".
- ✓ duplicates: cards already in the deck tagged "Already in deck" and unchecked.

**System**
- ✓ generating: "Writing 20 cards…" with skeleton rows; Cancel.
- ✓ slow: after 8 s "Still writing… long texts take up to 30 seconds".
- ✓ key rejected: "Claude rejected the API key. Check it in Settings."
- ✓ busy or rate limited: "Claude is busy right now. Try again in a minute."
- ✓ offline: "You're offline. Generating needs the internet."
- ✓ unreadable answer: "Couldn't read Claude's answer. Try again."

**Activity**
- ✓ added: toast "18 cards added to Phrasal verbs"; the dialog closes.

## 3.1 · Study

**Data**
- ✓ front: top bar with Exit (Esc), deck name or "All decks", counts (new · learning · review), progress bar; the card shows the word in the display face, IPA, Listen, a "New" chip for first-time cards; "Show answer" with the Space hint.
- ✓ back: the word smaller on top, the meaning, example sentence, notes; four rating buttons with their next interval and key (1 to 4); Space answers Good.
- ✓ very long text: the word steps down in size by length (48, 34, 26 px); a long back scrolls inside the card.
- ✓ missing optional: only front and meaning.
- ✓ nothing due: "Nothing to review right now. Next card in 2h 14m" + Back to Today + Add cards.
- ✗ waiting for a learning step: cards due within 20 minutes are shown early (learn ahead), so the session never stalls.

**System**
- ✓ first load: skeleton card.
- ✓ couldn't load the next card: error inside the card area + Try again.
- ✓ answer didn't save: the card stays, toast "Couldn't save your answer. Try again.", buttons enabled again.
- ✓ slow save (over 1 s): the pressed rating button shows loading at the same size.
- ✓ audio: playing state on Listen; no English voice installed: Listen disabled with the reason.
- ✗ offline: local (recorded audio falls back to the system voice).

**Activity**
- ✓ undo last answer (U): toast "Answer undone", the previous card comes back.
- ✓ edit during study (E): the card editor opens; the card updates in place.
- ✓ again: the card returns later in the same session and the counts update.

## 3.2 · Session complete

- ✓ default: the mascot (cheer) with a short burst in deck colours, "Nice! 24 cards done", reviewed · accuracy · time · new learned, streak chip "6 day streak 🔥" (+1 when extended today), goal ring, "Next review in 3h", "Back to Today" (primary), "Study another deck".
- ✓ goal reached today for the first time: "Daily goal reached".
- ✓ flawless (no Again): "Flawless! Not a single miss."
- ✓ tough session (40% or more Again): "Tough one. Those cards come back sooner, that's how they stick."
- ✓ streak already extended earlier today: no +1.
- ✓ reduced motion: no burst, still layout.
- ✓ couldn't load the streak: session numbers without the streak chip.
- ✗ zero answers (left right away): this screen is skipped.

## 4.1 · Stats

**Data**
- ✓ default: tiles (streak with best, reviews today, retention 30 days, cards: new · learning · young · mature), activity heatmap (12 weeks), upcoming reviews (next 14 days), hardest cards (top 5 by misses).
- ✓ empty first time: zeros and dashes, charts replaced by the empty piece with the mascot (think): "Your stats show up after your first session" + Study now.
- ✓ one day of data: one heatmap cell, a short forecast.
- ✓ many: 2 years of history, numbers like 12,345.
- ✓ not enough data: retention "—" with "Needs 10 reviews".
- ✓ very long text: hardest card fronts truncate.

**System**
- ✓ first load: skeleton per section. ✓ partly failed: one section errors inline with Try again, the others still show.
- ✗ offline, someone else: local, one person.

**Interaction**
- ✓ hover on a heatmap cell or bar: exact number and date; each chart has a text summary for screen readers.

## 5.1 · Settings

- ✓ default: Study (my level, daily goal, new cards per day, desired retention 80 to 97% with a plain explanation), Appearance (theme System · Light · Dark, language English · Português), Voice (English voice, speed, Test), AI (Claude API key, model), Data (Import CSV, Export everything, Reset all progress), About (version, GitHub, LinkedIn).
- ✓ auto save: each change saves with a small "Saved"; couldn't save shows the error at the field and reverts.
- ✓ API key: empty · set (shown as ••••1234) · testing · works · rejected · offline (can't test).
- ✓ no English voice installed: the voice select is disabled with how to install one in Windows.
- ✓ reset progress: danger confirm dialog.
- ✓ first load skeleton; ✓ couldn't load + Try again.
- ✗ roles: one person.

---

## Open questions (also in DESIGN.md)
- ? Export CSV per deck in v1 (assumed yes).
- ? Undo for deck delete (assumed no; a confirm dialog instead).
- ? "Study ahead" when nothing is due (assumed not in v1).
- ? Group decks by environment by default, or a flat grid? (assumed flat grid with a toggle)
