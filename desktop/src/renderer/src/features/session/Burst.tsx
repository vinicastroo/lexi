import { useMemo, type CSSProperties } from 'react'
import { cn } from '@/lib/cn'
import type { DeckColor } from '@/lib/domain'
import { burstPalette, burstPieces } from './logic'
import { prefersReducedMotion } from './motion'
import './session.css'

export interface BurstProps {
  color?: DeckColor
  /** Draw nothing (reduced motion). Defaults to the system setting. */
  disabled?: boolean
  count?: number
}

/** Decorative pieces flying out from the centre of their parent. Not announced. */
export function Burst({ color, disabled, count = 18 }: BurstProps) {
  const pieces = useMemo(() => burstPieces(count), [count])
  const palette = burstPalette(color)
  if (disabled ?? prefersReducedMotion()) return null
  return (
    <div
      aria-hidden
      data-burst
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className={cn('lexi-burst-piece absolute rounded-full', palette[piece.tone])}
          style={
            {
              width: piece.width,
              height: piece.height,
              animationDelay: `${piece.delay}ms`,
              '--tx': `${piece.tx}px`,
              '--ty': `${piece.ty}px`,
              '--rot': `${piece.rot}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
