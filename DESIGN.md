# DESIGN.md · Lexi

> If this file and the code disagree, the code wins until the person decides. Note the conflict under Open questions.

## Product
Lexi is a desktop flashcard app for learning English, inspired by Noji. It runs on Windows first (Electron), with macOS and Linux builds. One learner uses it at a desk, mostly from the keyboard, in short daily sessions. Cards are scheduled with FSRS spaced repetition. It is also a portfolio piece, so recruiters will open it too.
Main job of the most used screen (Study): review today's due cards in a few minutes, one card at a time, without touching the mouse.
Decks are organized by environment (Work, Tech, Science, Relationships, Travel, Food, Health, Everyday) and by level (Basic, Intermediate, Advanced). A built-in library offers one ready deck per environment and level.

## Audience and voice
A Brazilian learner at intermediate level studying English words and phrases (phrasal verbs, job interview English), plus recruiters browsing the portfolio. Interface in English and Portuguese (Brazil), switchable in Settings; the default follows the system language. Voice: fun and gamified. It celebrates streaks, the daily goal and finished sessions with short, punchy lines, and never sounds childish or guilt-trips. Formats follow the language: en "Dec 5", "in 3h", "1,234"; pt-BR "5 dez", "em 3h", "1.234".

## Mood
Words: playful and colourful, calm and focused, modern and crisp, cozy. Never like: childish (a mascot on every screen, a kids' game look), a generic SaaS dashboard (grey cards, tables and charts everywhere), Anki from the 2000s (dated grey UI full of menus), neon and loud gradients (glow, purple to blue fades).

## Brand
Proposed by Claude and approved by the owner on 2026-12-06, with the accent changed to turquoise.
- Name: Lexi.
- Base: warm paper neutrals; ink is the primary action colour.
- Accent: turquoise green, for the logo, progress and highlights. Orange is kept only for the streak flame.
- One colour per deck, from an 8 hue palette, like Arc's colour per space.
- Fonts: Plus Jakarta Sans for the interface; Bricolage Grotesque for the word on a card and big numbers. Both bundled with the app, no CDN.
- Mascot and logo: Lexi, a cute flashcard standing on its little feet in front of another card (a deck). The face is only two plain white eyes: no pupils, no mouth and no cheeks. A bold, minimal silhouette with expressions (idea from a kettlebell mascot reference the owner shared), turquoise or ink, peach card behind. Appears in the logo, the app icon and a few moments only: starting, empty states, session complete.
- Deck covers: a cozy illustration set (flat, chunky, rounded objects, own palette `--color-illo-*`), one per environment plus extras for custom decks. No faces on covers, so the mascot stays special.
- UI icons: Lucide, outline, 1.75 stroke. Illustrations and UI icons never mix.
- Design system source: `desktop/src/renderer/src/styles/tokens.css` (guide: `design/guide-foundations.html`).

## References
- Noji · take: decks as visual cards with a colour and today's counts; full screen study, one big card with rating buttons below; quick card creation with audio and an example sentence; progress and streak · avoid: upsell and paywalls; an overloaded card editor.
- Duolingo · take: streak, daily goal and a celebration at the end of a session · avoid: the mascot everywhere and the childish look.
- Kettlebell mascot (a fitness brand's mascot set, screen recording shared by the owner) · take: one object of the theme turned into a cute character; bold silhouette; a row of expressions; one colour variant · avoid: copying the shape; ours is a flashcard.
- Linear · take: crispness, keyboard shortcuts, zero noise · avoid: everything dark and dense.
- Arc Browser · take: one colour per space (here, per deck); modern and cheerful · avoid: strong gradients.

## Constraints
- Desktop window 1280×800 by default, never smaller than 960×640. Windows first (assumed).
- Light and dark themes, following the system; either can be forced in Settings.
- Keyboard first in Study: Space flips, 1 to 4 answer, P plays audio, E edits, Esc leaves (assumed).
- WCAG AA contrast for all text (checked by `design/check_contrast.py`); the focus ring only shows from the keyboard.
- Motion is short and purposeful (card flip, celebration) and respects reduced motion (assumed).
- Works offline. Dictionary lookup and recorded audio need the internet and fail gracefully; text to speech works offline (assumed).

## Decisions log
- 2026-12-05 · Backend in FastAPI · the most used Python web framework in the 2025 surveys and the default in AI and remote roles; its OpenAPI schema generates the TypeScript types.
- 2026-12-05 · Interface in English and Portuguese (Brazil) · recruiters abroad read English; the owner studies in Portuguese.
- 2026-12-05 · Light and dark, following the system · chosen by the owner.
- 2026-12-05 · Voice is fun and gamified, never childish · chosen by the owner.
- 2026-12-05 · Ink as the primary action, colour from decks and ratings · keeps it calm and crisp while still colourful; avoids the generic SaaS indigo.
- 2026-12-05 · Ratings reuse the status colours (Again red, Hard amber, Good green, Easy blue) · red always means "forgot", across the app.
- 2026-12-06 · Brief and foundations approved; brand accent is turquoise green instead of tangerine · owner's call at the foundations review.
- 2026-12-06 · Orange kept as its own `streak` role · a flame reads as fire; Duolingo made orange streaks a convention.
- 2026-12-06 · Nine screens in v1: Today, Decks, Deck, Card editor, Study, Session complete, Stats, Settings, plus Generate with AI · owner approved the scope and added AI generation.
- 2026-12-06 · AI generation uses Claude (Haiku), with the API key set in Settings · owner's pick; a strong signal for AI roles.
- 2026-12-06 · Two starter decks ship with the app: phrasal verbs and job interview English · owner's pick.
- 2026-12-06 · No option round; screens follow the approved references · owner's pick.
- 2026-12-06 · State lists (`design/states.md`) approved by delegation; the owner reviews the built boards afterwards · owner went to sleep and asked Claude to continue.
- 2026-12-06 · Decks organized by environment: Work, Tech, Science, Relationships, Travel, Food, Health, Everyday, each with a default cover and colour · owner's request.
- 2026-12-06 · Three levels: Basic (A1 to A2), Intermediate (B1 to B2), Advanced (C1 to C2), shown as a three bar meter, not a colour · owner's request; colour already means deck and rating.
- 2026-12-06 · A Library screen with 24 ready decks (8 environments × 3 levels, about 15 cards each) replaces the two starter decks; job interview phrases live in Work and phrasal verbs spread across Work and Everyday · owner's request; adds screen 2.5.
- 2026-12-06 · Deck covers are a custom cozy illustration set, separate from the Lucide UI icons · owner asked for cozy icons; one set for interface icons, one for illustrations.
- 2026-12-06 · A cute mascot as the logo, used in a few moments only · owner's request (supersedes "avoid the mascot"); limited so it never becomes childish.
- 2026-12-06 · Unit tests for every module (pytest and Vitest), enforced in CI · owner's request, to make future changes safe.
- 2026-12-06 · Every state in `design/states.md` is a board in the app's state gallery (`#/__boards`, 159 boards, light and dark), and every component has a guide board with its states matrix · craft's boards mapped to code: design and code can't drift.
- 2026-12-06 · Danger buttons are a solid red ladder (`danger-strong` with `on-primary` text) · AA contrast in both themes; a bordered red label fought the "hover only darkens the border" rule.
- 2026-12-06 · Study keeps the answered card on screen until the next one arrives, inside one fixed card height · the card never jumps while saving.
- 2026-12-06 · Shortcuts keep working while a radio or checkbox has focus · they aren't places you type.
- 2026-12-06 · Thin scrollbars in token colours · the platform's grey bars looked like the dated apps we avoid.
- 2026-12-06 · Mascot redrawn as a flashcard: direction B "card stack" from three options, standing on little feet (replaces the speech bubble) · owner: "the chat bubble reads as a chat app; it could be a card". Pending the owner's look at the full expression set.
- 2026-12-06 · The mascot's face is two eyes only, no mouth and no cheeks · owner: "just the two eyes, like the kettlebell"; emotion comes from the eye shapes.
- 2026-12-06 · The eyes are plain white, with no pupils · owner: "sem o preto do olho". Expressions now come only from the eye outline (round for wow, arcs for happy and sleepy, a glance up and left for think).

## Open questions
- A native speaker should review the 360 library cards (translations and IPA were checked by the content agents and spot-checked, not by a human teacher).
- The Library subtitle counts the filtered decks ("8 ready decks" under Intermediate); say "8 of 24"?
- Phrasal verbs and job interview as their own decks, besides the environments? (assumed no; they live inside Work and Everyday)
- The mascot's name: Lexi, like the app? (assumed yes)
- Mascot details: feet size and the peach back card.
- Turquoise is deep in light mode (#0d9e8f) to keep 3:1 contrast for icons and bars, and bright in dark mode (#2dd4bf). Is the light shade too dark?
- A public deck library or community: out of the first version? (assumed out)
- How much celebration motion is too much? (assumed: one short burst in deck colours, off with reduced motion)
