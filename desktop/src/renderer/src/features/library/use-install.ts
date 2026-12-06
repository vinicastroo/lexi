import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from '@/components/ui'
import { errorMessage } from '@/i18n/errors'
import { ApiError } from '@/lib/api'
import { useFormat } from '@/lib/use-format'
import { useInstallDeck } from './queries'

/**
 * One-click "Add" for library decks, with the feedback of 2.5 · Library: a toast with "Study now"
 * when it worked, "Open deck" when it was already there (409), "Try again" otherwise.
 * Used by Library, Today and Decks (their welcome piece).
 */
export function useInstallWithFeedback() {
  const { t } = useTranslation('library')
  const { t: tc } = useTranslation('common')
  const { lang } = useFormat()
  const navigate = useNavigate()
  const mutation = useInstallDeck(lang)
  const { mutate } = mutation
  const [installingKey, setInstallingKey] = useState<string | null>(null)
  const retry = useRef<(key: string) => void>(() => undefined)

  const install = useCallback(
    (key: string) => {
      setInstallingKey(key)
      mutate(key, {
        onSuccess: (deck) => {
          toast.success(t('toast.added', { name: deck.name, count: deck.counts.total }), {
            action: {
              label: tc('buttons.studyNow'),
              onClick: () => navigate(`/study?deck=${deck.id}`),
            },
          })
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'already_installed') {
            const deckId = Number(error.extra.deck_id)
            toast.info(t('toast.alreadyAdded'), {
              action: Number.isFinite(deckId)
                ? { label: t('openDeck'), onClick: () => navigate(`/decks/${deckId}`) }
                : undefined,
            })
            return
          }
          toast.error(errorMessage(tc, error), {
            action: { label: tc('buttons.retry'), onClick: () => retry.current(key) },
          })
        },
        onSettled: () => setInstallingKey(null),
      })
    },
    [mutate, navigate, t, tc],
  )

  useEffect(() => {
    retry.current = install
  }, [install])

  return { install, installingKey }
}
