import { useTranslation } from 'react-i18next'
import { Chip } from '@/components/ui'

/** Marks a screen that phase B hasn't built yet. */
export function Placeholder({ name }: { name: string }) {
  const { t } = useTranslation('app')
  return (
    <div data-placeholder={name} className="flex flex-col items-start gap-3 py-8">
      <Chip tone="warn">{t('placeholder.label')}</Chip>
      <h1 className="text-heading font-bold text-fg">{name}</h1>
      <p className="text-body text-fg-muted">{t('placeholder.body')}</p>
    </div>
  )
}
