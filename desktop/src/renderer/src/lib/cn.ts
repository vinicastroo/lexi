import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** Colour roles from tokens.css (the `--color-*` names mapped in app.css). */
const COLOR_ROLES = [
  'bg',
  'surface',
  'fill-1',
  'fill-2',
  'border',
  'border-hover',
  'divider',
  'fg',
  'fg-muted',
  'fg-placeholder',
  'fg-disabled',
  'tint-hover-soft',
  'tint-hover',
  'tint-selected',
  'tint-pressed',
  'primary',
  'primary-hover',
  'primary-pressed',
  'on-primary',
  'accent',
  'accent-bg',
  'accent-text',
  'streak',
  'streak-bg',
  'streak-text',
  'focus',
  'overlay',
  ...['success', 'warn', 'danger', 'info'].flatMap((s) => [`${s}-strong`, `${s}-bg`, `${s}-text`]),
  ...['again', 'hard', 'good', 'easy'].flatMap((r) => [
    `rate-${r}-bg`,
    `rate-${r}-text`,
    `rate-${r}-strong`,
  ]),
  ...['tomato', 'tangerine', 'sunflower', 'lime', 'mint', 'sky', 'grape', 'rose'].flatMap((d) => [
    `deck-${d}-bg`,
    `deck-${d}-text`,
    `deck-${d}-strong`,
  ]),
  ...[
    'ink',
    'cream',
    'butter',
    'peach',
    'terracotta',
    'blush',
    'sage',
    'teal',
    'sky',
    'lilac',
    'cocoa',
    'highlight',
    'shade',
    'shadow',
  ].map((c) => `illo-${c}`),
]

export const FONT_SIZES = [
  'caption',
  'small',
  'body',
  'lead',
  'title',
  'heading',
  'hero',
  'word',
] as const

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: COLOR_ROLES,
      text: [...FONT_SIZES],
      shadow: ['float', 'float-strong'],
      font: ['sans', 'display', 'phonetic', 'mono'],
      ease: ['standard', 'pop'],
    },
  },
})

/** Joins class names and resolves Tailwind conflicts, aware of the Lexi tokens. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
