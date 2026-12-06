import { Volume2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Chip, IconButton } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { StudyCard } from '@/lib/api-types'
import { DECK_CLASSES } from '@/lib/domain'
import { backWordSizeClass, isNewCard, wordSizeClass } from './logic'
import './study.css'

/** Same height in every state, so nothing jumps between front, back, error and empty. */
export const CARD_HEIGHT = 'h-[clamp(280px,calc(100dvh-300px),420px)]'

export interface StudyCardViewProps {
  item: StudyCard
  flipped: boolean
  canListen: boolean
  listening?: boolean
  onListen: () => void
}

/** The card: deck colour strip, a header row for the "New" chip, then the front or the back. */
export function StudyCardView({
  item,
  flipped,
  canListen,
  listening,
  onListen,
}: StudyCardViewProps) {
  const { t } = useTranslation('study')
  const { card, deck } = item
  return (
    <section
      aria-label={t('card.label')}
      aria-live="polite"
      data-flipped={flipped || undefined}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border border-border bg-surface',
        CARD_HEIGHT,
      )}
    >
      <div aria-hidden className={cn('h-1.5 shrink-0', DECK_CLASSES[deck.color].fill)} />
      <div className="flex h-12 shrink-0 items-center px-5">
        {isNewCard(card) ? <Chip tone="accent">{t('card.new')}</Chip> : null}
      </div>
      {flipped ? (
        <CardBack item={item} canListen={canListen} listening={listening} onListen={onListen} />
      ) : (
        <CardFront item={item} canListen={canListen} listening={listening} onListen={onListen} />
      )}
    </section>
  )
}

type FaceProps = Omit<StudyCardViewProps, 'flipped'>

function CardFront({ item, canListen, listening, onListen }: FaceProps) {
  const { t } = useTranslation('study')
  const { card } = item
  return (
    <div className="lexi-card-in flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-10 pb-8">
      <div className="my-auto flex flex-col items-center gap-4 text-center">
        <h2
          lang="en"
          className={cn(
            'font-display font-bold text-balance break-words text-fg',
            wordSizeClass(card.front),
          )}
        >
          {card.front}
        </h2>
        {card.phonetic ? (
          <p className="font-phonetic text-lead text-fg-muted">{card.phonetic}</p>
        ) : null}
        <div className="flex flex-col items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            icon={
              <Volume2
                size={16}
                strokeWidth={1.75}
                className={listening ? 'animate-pulse' : undefined}
              />
            }
            kbd="P"
            selected={listening}
            disabled={!canListen}
            aria-describedby={canListen ? undefined : 'study-listen-reason'}
            onClick={onListen}
          >
            {t('card.listen')}
          </Button>
          {canListen ? null : (
            <p id="study-listen-reason" className="text-caption text-fg-muted">
              {t('card.noVoice')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function CardBack({ item, canListen, listening, onListen }: FaceProps) {
  const { t } = useTranslation('study')
  const { card } = item
  return (
    <div className="lexi-card-flip flex min-h-0 flex-1 flex-col overflow-y-auto px-10 pb-8">
      <div className="my-auto flex flex-col gap-5">
        <header className="flex flex-col items-center gap-1 text-center">
          <p
            lang="en"
            className={cn(
              'font-display font-bold text-balance break-words text-fg',
              backWordSizeClass(card.front),
            )}
          >
            {card.front}
          </p>
          <div className="flex items-center gap-1">
            {card.phonetic ? (
              <span className="font-phonetic text-body text-fg-muted">{card.phonetic}</span>
            ) : null}
            <IconButton
              size="sm"
              label={t('card.listenLabel')}
              selected={listening}
              disabled={!canListen}
              onClick={onListen}
            >
              <Volume2
                size={16}
                strokeWidth={1.75}
                className={listening ? 'animate-pulse' : undefined}
              />
            </IconButton>
          </div>
        </header>
        <p
          className={cn(
            'text-lead font-semibold break-words whitespace-pre-line text-fg',
            card.back.length <= 90 && 'text-center',
          )}
        >
          {card.back}
        </p>
        {card.example || card.notes ? (
          <div className="flex flex-col gap-3 border-t border-divider pt-4">
            {card.example ? (
              <figure className="border-l-2 border-accent pl-3">
                <figcaption className="sr-only">{t('card.example')}</figcaption>
                <blockquote lang="en" className="text-body break-words text-fg">
                  {card.example}
                </blockquote>
              </figure>
            ) : null}
            {card.notes ? (
              <div className="rounded-md bg-fill-1 px-3 py-2.5 text-small break-words whitespace-pre-line text-fg-muted">
                <span className="font-semibold text-fg">{t('card.notes')}</span>
                <span aria-hidden> · </span>
                {card.notes}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
