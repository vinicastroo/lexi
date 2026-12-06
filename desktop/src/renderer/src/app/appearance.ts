import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { z } from 'zod'
import { setLanguage } from '@/i18n'
import { apiGetJson } from '@/lib/api'
import { applyTheme, resolveLanguage, type LanguageSetting, type ThemeSetting } from '@/lib/theme'
import { qk } from '@/lib/query-keys'

const appearanceSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).catch('system'),
  language: z.enum(['system', 'en', 'pt-BR']).catch('system'),
})

export interface Appearance {
  theme: ThemeSetting
  language: LanguageSetting
}

export const SYSTEM_APPEARANCE: Appearance = { theme: 'system', language: 'system' }

/** Reads theme and language from the full `GET /api/settings` response (the settings screen shares the key). */
export function parseAppearance(settings: unknown): Appearance {
  const parsed = appearanceSchema.safeParse(settings)
  return parsed.success ? parsed.data : SYSTEM_APPEARANCE
}

/**
 * Applies the saved theme (`data-theme` on <html>) and language. If the settings can't be
 * loaded it falls back to the system theme and the browser language.
 */
export function useAppearance(): Appearance {
  const { data } = useQuery({
    queryKey: qk.settings,
    queryFn: ({ signal }) => apiGetJson('/api/settings', signal),
    select: parseAppearance,
  })
  const appearance = data ?? SYSTEM_APPEARANCE

  useEffect(() => {
    applyTheme(appearance.theme)
  }, [appearance.theme])

  useEffect(() => {
    setLanguage(resolveLanguage(appearance.language))
  }, [appearance.language])

  return appearance
}

/** Renders nothing: keeps the page in sync with the saved appearance. */
export function AppearanceSync() {
  useAppearance()
  return null
}
