import type { Lang } from './format'

export type ThemeSetting = 'system' | 'light' | 'dark'
export type LanguageSetting = 'system' | Lang

export const THEMES: readonly ThemeSetting[] = ['system', 'light', 'dark']

/** `light`/`dark` force a theme through `data-theme`; `system` removes it (the OS decides). */
export function applyTheme(
  theme: ThemeSetting,
  root: HTMLElement = document.documentElement,
): void {
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
}

/** "system" follows the browser: any "pt" locale is pt-BR, everything else English. */
export function resolveLanguage(
  setting: LanguageSetting,
  browserLanguage: string = typeof navigator === 'undefined' ? 'en' : navigator.language,
): Lang {
  if (setting === 'en' || setting === 'pt-BR') return setting
  return browserLanguage.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
}
