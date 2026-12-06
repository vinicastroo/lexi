import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import type { ForcedState } from './force'

export interface SliderProps extends Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange'> {
  value: number
  min: number
  max: number
  step?: number
  onValueChange: (value: number) => void
  /** Text for assistive tech, e.g. "90%" or "1.0×". */
  valueText?: string
  'data-force'?: ForcedState
}

const TRACK =
  '[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-accent)_var(--fill),var(--color-fill-2)_var(--fill))]'
const THUMB =
  '[&::-webkit-slider-thumb]:-mt-[7px] [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-border-hover [&::-webkit-slider-thumb]:bg-surface [&::-webkit-slider-thumb]:shadow-float [&::-webkit-slider-thumb]:transition-[border-color] [&::-webkit-slider-thumb]:duration-(--duration-quick) enabled:hover:[&::-webkit-slider-thumb]:border-fg-muted'

/** Native range input: labelled by its Field, keyboard arrows for free. */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onValueChange,
  valueText,
  className,
  ...props
}: SliderProps) {
  const fill = `${((value - min) / (max - min)) * 100}%`
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-valuetext={valueText}
      onChange={(event) => onValueChange(Number(event.target.value))}
      style={{ '--fill': fill } as React.CSSProperties}
      className={cn(
        'h-5 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed disabled:opacity-50 data-[force=focus]:outline-2 data-[force=focus]:outline-offset-2 data-[force=focus]:outline-focus',
        TRACK,
        THUMB,
        className,
      )}
      {...props}
    />
  )
}
