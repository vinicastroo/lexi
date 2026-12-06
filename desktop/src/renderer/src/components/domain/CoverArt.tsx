import { cn } from '@/lib/cn'
import { DECK_CLASSES, type CoverKey, type DeckColor } from '@/lib/domain'

const files = import.meta.glob<string>('../../assets/covers/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const covers: Record<string, string> = {}
for (const [path, svg] of Object.entries(files)) {
  const name = path
    .split('/')
    .pop()
    ?.replace(/\.svg$/, '')
  if (name) covers[name] = svg
}

export interface CoverArtProps {
  cover: CoverKey
  size?: number
  className?: string
}

/** The cozy illustration of a cover. Decorative; a missing file shows a soft blob. */
export function CoverArt({ cover, size = 96, className }: CoverArtProps) {
  const svg = covers[cover]
  const style = { width: size, height: size }
  if (!svg) {
    return (
      <span
        aria-hidden
        data-cover={cover}
        data-missing=""
        className={cn('inline-block shrink-0 rounded-lg bg-fill-2', className)}
        style={style}
      />
    )
  }
  return (
    <span
      aria-hidden
      data-cover={cover}
      className={cn('inline-block shrink-0 [&>svg]:size-full', className)}
      style={style}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

export interface CoverTileProps {
  cover: CoverKey
  color: DeckColor
  /** Tile side in px; the illustration takes 72% of it. */
  size?: number
  className?: string
}

/** A cover on its deck colour's ground (pickers, previews, headers). */
export function CoverTile({ cover, color, size = 64, className }: CoverTileProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg',
        DECK_CLASSES[color].bg,
        className,
      )}
      style={{ width: size, height: size }}
    >
      <CoverArt cover={cover} size={Math.round(size * 0.78)} />
    </span>
  )
}
