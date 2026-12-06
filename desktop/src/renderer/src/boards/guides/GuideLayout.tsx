import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

import { STATES } from './states'

/** Page frame of a component guide: title, one-line purpose, anatomy legend and the rules it follows. */
export function GuideLayout({
  title,
  intro,
  anatomy,
  rules,
  children,
}: {
  title: string
  intro: string
  /** Numbered parts of the component. */
  anatomy?: string[]
  /** One line per interaction rule that applies. */
  rules?: string[]
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-8 text-fg">
      <header>
        <p className="text-small font-medium text-fg-muted">Component guide</p>
        <h1 className="text-heading font-bold">{title}</h1>
        <p className="mt-1 max-w-2xl text-body text-fg-muted">{intro}</p>
      </header>
      {anatomy || rules ? (
        <div className="grid grid-cols-2 gap-6">
          {anatomy ? (
            <section
              aria-label="Anatomy"
              className="rounded-lg border border-border bg-surface p-5"
            >
              <h2 className="text-small font-semibold text-fg-muted uppercase">Anatomy</h2>
              <ol className="mt-3 flex flex-col gap-1.5 text-body">
                {anatomy.map((item, index) => (
                  <li key={item} className="flex items-baseline gap-2.5">
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-fill-2 text-caption font-semibold">
                      {index + 1}
                    </span>
                    {item}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {rules ? (
            <section aria-label="Rules" className="rounded-lg border border-border bg-surface p-5">
              <h2 className="text-small font-semibold text-fg-muted uppercase">Rules</h2>
              <ul className="mt-3 flex flex-col gap-1.5 text-body">
                {rules.map((rule) => (
                  <li key={rule} className="flex gap-2.5">
                    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                    {rule}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}

export interface MatrixRow {
  label: string
  hint?: string
  /** One cell per column; `null` renders "n/a". */
  cells: (ReactNode | null)[]
}

/** Variants (rows) × states (columns) with live components frozen in each state. */
export function StatesMatrix({
  columns = STATES,
  rows,
  className,
}: {
  columns?: readonly string[]
  rows: MatrixRow[]
  className?: string
}) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-surface', className)}>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-divider text-small text-fg-muted">
            <th scope="col" className="px-4 py-3 font-medium">
              Variant
            </th>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-2 py-3 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-divider last:border-b-0">
              <th scope="row" className="px-4 py-4 align-middle text-small font-semibold">
                {row.label}
                {row.hint ? (
                  <span className="block font-normal text-fg-muted">{row.hint}</span>
                ) : null}
              </th>
              {row.cells.map((cell, index) => (
                <td key={columns[index]} className="px-2 py-4 align-middle">
                  {cell ?? <span className="text-caption text-fg-placeholder">n/a</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A labelled block of examples under the matrix. */
export function Showcase({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-title font-semibold">{title}</h2>
      <div className={cn('flex flex-wrap items-start gap-4', className)}>{children}</div>
    </section>
  )
}
