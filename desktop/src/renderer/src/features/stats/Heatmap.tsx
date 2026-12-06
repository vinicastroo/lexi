import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { useFormat } from '@/lib/use-format'
import {
  buildHeatmap,
  LEVEL_CLASS,
  formatDay,
  monthName,
  weekdayName,
  type HeatCell,
} from './heatmap'
import type { ActivityDay } from '@/lib/api-types'

const LABELLED_ROWS = [1, 3, 5] // Mon, Wed, Fri
const ROWS = [0, 1, 2, 3, 4, 5, 6]

interface Hover {
  text: string
  left: number
  top: number
  /** Which side of the anchor the tooltip grows to, so it never leaves the card. */
  align: 'start' | 'center' | 'end'
}

const ALIGN_CLASS: Record<Hover['align'], string> = {
  start: '',
  center: '-translate-x-1/2',
  end: '-translate-x-full',
}

export function ActivityHeatmap({ days }: { days: readonly ActivityDay[] }) {
  const { t } = useTranslation('stats')
  const format = useFormat()
  const { lang } = format
  const map = buildHeatmap(days)
  const [hover, setHover] = useState<Hover | null>(null)
  const columnCount = Math.max(1, map.columns.length)

  const describe = (cell: HeatCell) =>
    cell.reviews > 0
      ? t('activity.cell', { date: formatDay(cell.date, lang), count: cell.reviews })
      : t('activity.cellNone', { date: formatDay(cell.date, lang) })

  const summary =
    map.total > 0
      ? [
          t('activity.summary', {
            count: map.total,
            total: map.total,
            days: map.activeDays,
            span: map.span,
          }),
          map.best
            ? t('activity.best', { date: formatDay(map.best.date, lang), count: map.best.reviews })
            : '',
        ].join(' ')
      : t('activity.summaryNone')

  const gridStyle = { gridTemplateColumns: `2.25rem repeat(${columnCount}, minmax(0, 1fr))` }

  return (
    <div>
      <p className="sr-only">{summary}</p>
      <div
        aria-hidden
        data-testid="heatmap"
        className="relative grid gap-x-1.5 gap-y-1.5"
        style={gridStyle}
      >
        {/* Month labels */}
        <div />
        {map.columns.map((_, column) => {
          const entry = map.months.find((item) => item.column === column)
          return (
            <div key={column} className="relative h-4">
              {entry ? (
                <span className="absolute left-0 text-caption whitespace-nowrap text-fg-muted">
                  {monthName(entry.month, lang)}
                </span>
              ) : null}
            </div>
          )
        })}
        {ROWS.map((row) => (
          <Row
            key={row}
            row={row}
            label={LABELLED_ROWS.includes(row) ? weekdayName(row, lang) : null}
            cells={map.columns.map((column) => column[row] ?? null)}
            describe={describe}
            columns={columnCount}
            onHover={setHover}
          />
        ))}
        {hover ? (
          <div
            role="presentation"
            className={cn(
              'pointer-events-none absolute z-10 -translate-y-full rounded-sm bg-primary px-2 py-1 text-caption font-medium whitespace-nowrap text-on-primary shadow-float',
              ALIGN_CLASS[hover.align],
            )}
            style={{ left: hover.left, top: hover.top - 6 }}
          >
            {hover.text}
          </div>
        ) : null}
      </div>
      <div
        aria-hidden
        className="mt-3 flex items-center justify-end gap-1.5 text-caption text-fg-muted"
      >
        {t('activity.less')}
        {([0, 1, 2, 3, 4] as const).map((level) => (
          <span key={level} className={cn('size-3 rounded-sm', LEVEL_CLASS[level])} />
        ))}
        {t('activity.more')}
      </div>
    </div>
  )
}

function Row({
  row,
  label,
  cells,
  describe,
  columns,
  onHover,
}: {
  columns: number
  row: number
  label: string | null
  cells: (HeatCell | null)[]
  describe: (cell: HeatCell) => string
  onHover: (hover: Hover | null) => void
}) {
  return (
    <>
      <div className="flex items-center text-caption text-fg-muted">{label}</div>
      {cells.map((cell, column) =>
        cell ? (
          <div
            key={`${row}-${column}`}
            data-level={cell.level}
            data-date={cell.date}
            className={cn('aspect-square rounded-sm', LEVEL_CLASS[cell.level])}
            onMouseEnter={(event) => {
              const el = event.currentTarget
              const align = column < 3 ? 'start' : column >= columns - 3 ? 'end' : 'center'
              const anchor =
                align === 'start'
                  ? el.offsetLeft
                  : align === 'end'
                    ? el.offsetLeft + el.offsetWidth
                    : el.offsetLeft + el.offsetWidth / 2
              onHover({ text: describe(cell), left: anchor, top: el.offsetTop, align })
            }}
            onMouseLeave={() => onHover(null)}
          />
        ) : (
          <div key={`${row}-${column}`} className="aspect-square" />
        ),
      )}
    </>
  )
}
