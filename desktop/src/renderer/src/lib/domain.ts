/**
 * Plain unions for the closed sets of the product (docs/PLAN.md §5.3). Components
 * take these as props instead of API types; they match the OpenAPI enums by value.
 */
export const DECK_COLORS = [
  'tomato',
  'tangerine',
  'sunflower',
  'lime',
  'mint',
  'sky',
  'grape',
  'rose',
] as const
export type DeckColor = (typeof DECK_COLORS)[number]

export const COVER_KEYS = [
  'work',
  'tech',
  'science',
  'relationships',
  'travel',
  'food',
  'health',
  'everyday',
  'books',
  'music',
  'nature',
  'movies',
  'sports',
  'home',
  'money',
  'chat',
] as const
export type CoverKey = (typeof COVER_KEYS)[number]

export const TOPICS = [
  'work',
  'tech',
  'science',
  'relationships',
  'travel',
  'food',
  'health',
  'everyday',
] as const
export type Topic = (typeof TOPICS)[number]

export const LEVELS = ['basic', 'intermediate', 'advanced'] as const
export type Level = (typeof LEVELS)[number]

export const RATINGS = ['again', 'hard', 'good', 'easy'] as const
export type RatingKey = (typeof RATINGS)[number]

/** The default colour and cover of each topic (PLAN §5.3). */
export const TOPIC_DEFAULTS: Record<Topic, { color: DeckColor; cover: CoverKey }> = {
  work: { color: 'sky', cover: 'work' },
  tech: { color: 'grape', cover: 'tech' },
  science: { color: 'mint', cover: 'science' },
  relationships: { color: 'rose', cover: 'relationships' },
  travel: { color: 'tangerine', cover: 'travel' },
  food: { color: 'tomato', cover: 'food' },
  health: { color: 'lime', cover: 'health' },
  everyday: { color: 'sunflower', cover: 'everyday' },
}

/** Full class names per deck colour (Tailwind needs them written out to generate them). */
export const DECK_CLASSES: Record<
  DeckColor,
  { bg: string; text: string; strong: string; fill: string }
> = {
  tomato: {
    bg: 'bg-deck-tomato-bg',
    text: 'text-deck-tomato-text',
    strong: 'text-deck-tomato-strong',
    fill: 'bg-deck-tomato-strong',
  },
  tangerine: {
    bg: 'bg-deck-tangerine-bg',
    text: 'text-deck-tangerine-text',
    strong: 'text-deck-tangerine-strong',
    fill: 'bg-deck-tangerine-strong',
  },
  sunflower: {
    bg: 'bg-deck-sunflower-bg',
    text: 'text-deck-sunflower-text',
    strong: 'text-deck-sunflower-strong',
    fill: 'bg-deck-sunflower-strong',
  },
  lime: {
    bg: 'bg-deck-lime-bg',
    text: 'text-deck-lime-text',
    strong: 'text-deck-lime-strong',
    fill: 'bg-deck-lime-strong',
  },
  mint: {
    bg: 'bg-deck-mint-bg',
    text: 'text-deck-mint-text',
    strong: 'text-deck-mint-strong',
    fill: 'bg-deck-mint-strong',
  },
  sky: {
    bg: 'bg-deck-sky-bg',
    text: 'text-deck-sky-text',
    strong: 'text-deck-sky-strong',
    fill: 'bg-deck-sky-strong',
  },
  grape: {
    bg: 'bg-deck-grape-bg',
    text: 'text-deck-grape-text',
    strong: 'text-deck-grape-strong',
    fill: 'bg-deck-grape-strong',
  },
  rose: {
    bg: 'bg-deck-rose-bg',
    text: 'text-deck-rose-text',
    strong: 'text-deck-rose-strong',
    fill: 'bg-deck-rose-strong',
  },
}

export const MASCOT_EXPRESSIONS = [
  'idle',
  'happy',
  'wink',
  'wow',
  'sleepy',
  'cheer',
  'think',
  'love',
] as const
export type MascotExpression = (typeof MASCOT_EXPRESSIONS)[number]
