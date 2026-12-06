import { useTranslation } from 'react-i18next'
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  type TooltipContentProps,
} from 'recharts'
import type { ForecastDay } from '@/lib/api-types'
import { useFormat } from '@/lib/use-format'
import { compactNumber, formatDay } from './heatmap'

export const CHART_HEIGHT = 208

interface Row {
  date: string
  due: number
  tick: string
}

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

const TICK = {
  fill: 'var(--color-fg-muted)',
  fontFamily: 'var(--font-sans)',
  fontSize: 'var(--text-caption)',
} as const

export function ForecastChart({ days }: { days: readonly ForecastDay[] }) {
  const { t } = useTranslation('stats')
  const format = useFormat()
  const { lang } = format
  const rows: Row[] = days.map((day, index) => ({
    date: day.date,
    due: day.due,
    tick: index === 0 ? t('forecast.today') : String(Number(day.date.slice(8, 10))),
  }))
  const total = rows.reduce((sum, row) => sum + row.due, 0)
  const busiest = rows.reduce<Row | null>(
    (top, row) => (row.due > (top?.due ?? 0) ? row : top),
    null,
  )
  const summary =
    total > 0
      ? [
          t('forecast.summary', { count: total, total }),
          busiest
            ? t('forecast.busiest', { date: formatDay(busiest.date, lang), count: busiest.due })
            : '',
        ].join(' ')
      : t('forecast.summaryNone')

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="sr-only">{summary}</p>
      <div
        role="img"
        aria-label={t('forecast.chartLabel')}
        className="min-h-0 flex-1"
        style={{ minHeight: CHART_HEIGHT }}
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 480, height: CHART_HEIGHT }}
        >
          <BarChart
            data={rows}
            margin={{ top: 18, right: 0, bottom: 0, left: 0 }}
            barCategoryGap="18%"
          >
            <XAxis
              dataKey="tick"
              axisLine={false}
              tickLine={false}
              interval={0}
              tick={TICK}
              tickMargin={8}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-tint-hover)', radius: 8 }}
              content={(props) => <ChartTooltip {...props} />}
              isAnimationActive={false}
            />
            <Bar
              dataKey="due"
              fill="var(--color-accent)"
              radius={[6, 6, 2, 2]}
              maxBarSize={28}
              minPointSize={0}
              isAnimationActive={!reducedMotion()}
              animationDuration={350}
            >
              <LabelList
                dataKey="due"
                position="top"
                offset={6}
                formatter={(value: unknown) =>
                  Number(value) > 0 ? compactNumber(Number(value), lang) : ''
                }
                style={TICK}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function ChartTooltip({ active, payload }: TooltipContentProps) {
  const { t } = useTranslation('stats')
  const { lang } = useFormat()
  const row = payload?.[0]?.payload as Row | undefined
  if (!active || !row) return null
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-small shadow-float">
      <p className="font-semibold text-fg">{formatDay(row.date, lang)}</p>
      <p className="text-fg-muted">{t('forecast.tooltip', { count: row.due })}</p>
    </div>
  )
}
