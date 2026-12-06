import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { qk } from '@/lib/query-keys'
import type { SettingsOut, SettingsPatch } from '@/lib/api-types'
import { usePatchSettings } from './queries'

export type FieldKey =
  | 'level'
  | 'daily_goal'
  | 'new_cards_per_day'
  | 'desired_retention'
  | 'theme'
  | 'language'
  | 'tts_voice'
  | 'tts_rate'
  | 'ai_model'
  | 'ai_key'

export type FieldStatus = { state: 'saving' } | { state: 'saved' } | { state: 'error' }

/** What to show right away, before the engine answers (undo it when the save fails). */
export type Optimistic = (settings: SettingsOut) => SettingsOut

const SAVED_VISIBLE_MS = 2500
/** Saves that change the study queue or the goal ring refresh those screens too. */
const STUDY_FIELDS: readonly FieldKey[] = ['new_cards_per_day', 'desired_retention']
const STATS_FIELDS: readonly FieldKey[] = ['daily_goal']

/**
 * Auto-save for the settings screen. `save()` shows the new value at once (so theme and
 * language apply instantly), sends the PATCH and then stores the engine's answer in
 * `qk.settings`. A failed save puts the previous value back and flags the field.
 */
export function useAutoSave() {
  const client = useQueryClient()
  const patch = usePatchSettings()
  const [statuses, setStatuses] = useState<Partial<Record<FieldKey, FieldStatus>>>({})
  const inflight = useRef(new Map<number, Optimistic>())
  const nextId = useRef(0)
  const clearTimers = useRef(new Map<FieldKey, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const timers = clearTimers.current
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [])

  const setStatus = useCallback((field: FieldKey, status: FieldStatus | undefined) => {
    setStatuses((current) => ({ ...current, [field]: status }))
  }, [])

  const save = useCallback(
    async (field: FieldKey, body: SettingsPatch, optimistic?: Optimistic): Promise<boolean> => {
      const id = nextId.current++
      const previous = client.getQueryData<SettingsOut>(qk.settings)
      clearTimeout(clearTimers.current.get(field))
      setStatus(field, { state: 'saving' })
      if (optimistic && previous) {
        inflight.current.set(id, optimistic)
        client.setQueryData<SettingsOut>(qk.settings, optimistic(previous))
      }
      try {
        const saved = await patch.mutateAsync(body)
        inflight.current.delete(id)
        // Keep what other saves still in flight are showing.
        let merged = saved
        for (const apply of inflight.current.values()) merged = apply(merged)
        client.setQueryData<SettingsOut>(qk.settings, merged)
        if (STUDY_FIELDS.includes(field)) void client.invalidateQueries({ queryKey: qk.study.all })
        if (STATS_FIELDS.includes(field)) void client.invalidateQueries({ queryKey: qk.stats.all })
        setStatus(field, { state: 'saved' })
        clearTimers.current.set(
          field,
          setTimeout(() => setStatus(field, undefined), SAVED_VISIBLE_MS),
        )
        return true
      } catch {
        inflight.current.delete(id)
        if (optimistic && previous) {
          // Put back only what this change touched.
          const changed = optimistic(previous)
          client.setQueryData<SettingsOut>(qk.settings, (current) => {
            if (!current) return current
            const reverted = { ...current } as Record<string, unknown>
            for (const key of Object.keys(changed) as (keyof SettingsOut)[]) {
              if (changed[key] !== previous[key]) reverted[key] = previous[key]
            }
            return reverted as unknown as SettingsOut
          })
        }
        setStatus(field, { state: 'error' })
        return false
      }
    },
    [client, patch, setStatus],
  )

  return { statuses, save }
}
