import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'

import type { MascotExpression } from '@/lib/domain'

export type MascotTone = 'brand' | 'ink'

const files = import.meta.glob<string>('../../assets/mascot/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** `../../assets/mascot/happy.svg` -> "happy" */
function byName(modules: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [path, svg] of Object.entries(modules)) {
    const name = path
      .split('/')
      .pop()
      ?.replace(/\.svg$/, '')
    if (name) out[name] = svg
  }
  return out
}
const svgs = byName(files)

export interface MascotProps {
  expression?: MascotExpression
  size?: number
  /** brand: turquoise body. ink: ink body, for quiet places. */
  tone?: MascotTone
  className?: string
}

const TONES: Record<MascotTone, CSSProperties> = {
  brand: {},
  ink: {
    '--mascot-body': 'var(--color-fg)',
    '--mascot-eye': 'var(--color-bg)',
    '--mascot-pupil': 'var(--color-fg)',
  } as CSSProperties,
}

/** Lexi, the flashcard standing in front of a peach card; the face is just two eyes. Decorative (aria-hidden); a missing file shows a soft blob. */
export function Mascot({ expression = 'idle', size = 96, tone = 'brand', className }: MascotProps) {
  const svg = svgs[expression]
  const style: CSSProperties = { width: size, height: size, ...TONES[tone] }
  if (!svg) {
    return (
      <span
        aria-hidden
        data-mascot={expression}
        data-missing=""
        className={cn('inline-block shrink-0 rounded-xl bg-accent-bg', className)}
        style={style}
      />
    )
  }
  return (
    <span
      aria-hidden
      data-mascot={expression}
      className={cn('inline-block shrink-0 [&>svg]:size-full', className)}
      style={style}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
