/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import { Flame } from 'lucide-react'
import {
  CoverTile,
  CountsBar,
  DeckTile,
  LevelMeter,
  Mascot,
  RatingButton,
  StatTile,
  StreakChip,
} from '@/components/domain'
import { Chip, ProgressBar, ProgressRing, type ChipTone } from '@/components/ui'
import { COVER_KEYS, DECK_COLORS, LEVELS, MASCOT_EXPRESSIONS, RATINGS } from '@/lib/domain'
import type { Board } from '../types'
import { GuideLayout, Showcase, StatesMatrix } from './GuideLayout'

const noop = () => undefined
const INTERVALS = { again: '<1 min', hard: '6 min', good: '1 day', easy: '4 days' } as const

function ChipGuide() {
  const tones: ChipTone[] = ['neutral', 'accent', 'success', 'warn', 'danger', 'info', 'streak']
  return (
    <GuideLayout
      title="Chip"
      intro="A small read-only label: card state, counts, tags. It is not interactive, filters use the segmented control."
      anatomy={['Container (24 px, radius sm)', 'Icon, optional', 'Label (caption, semibold)']}
      rules={[
        'Tones come from the status roles: -bg for the ground, -text for the label.',
        'Text always reads at AA on its own ground.',
      ]}
    >
      <Showcase title="Tones">
        {tones.map((tone) => (
          <Chip key={tone} tone={tone}>
            {tone}
          </Chip>
        ))}
        <Chip tone="streak" icon={<Flame size={14} strokeWidth={1.75} />}>
          12 day streak
        </Chip>
      </Showcase>
    </GuideLayout>
  )
}

function LevelGuide() {
  return (
    <GuideLayout
      title="Level meter"
      intro="Three bars for Basic, Intermediate and Advanced. Never a colour: colour already means deck and rating."
      anatomy={['Bars (1 to 3 filled, rising heights)', 'Name', 'CEFR range']}
      rules={['Without text it is an image with a label ("Intermediate · B1–B2").']}
    >
      <StatesMatrix
        columns={['Bars only', 'With name', 'Name and CEFR']}
        rows={LEVELS.map((level) => ({
          label: level,
          cells: [
            <LevelMeter key="a" level={level} showLabel={false} />,
            <LevelMeter key="b" level={level} />,
            <LevelMeter key="c" level={level} showCefr />,
          ],
        }))}
      />
    </GuideLayout>
  )
}

function DeckTileGuide() {
  const base = {
    name: 'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager',
    cover: 'work',
    color: 'sky',
    topic: 'work',
    level: 'intermediate',
    due: 34,
    newCount: 5,
    total: 1234,
    mastery: 0.42,
  } as const
  return (
    <GuideLayout
      title="Deck tile"
      intro="A deck as a visual card: its cover on the deck colour, name, topic, level and today's counts."
      anatomy={[
        'Cover on the deck colour',
        'Name (two lines, then truncated)',
        'Topic and level meter',
        'Due and new chips, total',
        'Mastery bar',
      ]}
      rules={[
        'Bordered: hover only darkens the border; pressed fills; selected inks the border.',
        'A deck without topic or level shows the cover and name only.',
        'Numbers use the language (1,234 · 1.234).',
      ]}
    >
      <StatesMatrix
        columns={['Normal', 'Hover', 'Pressed', 'Focus', 'Selected']}
        rows={[
          {
            label: 'Deck tile',
            cells: [
              <div key="n" className="w-52">
                <DeckTile {...base} onClick={noop} />
              </div>,
              <div key="h" className="w-52">
                <DeckTile {...base} data-force="hover" onClick={noop} />
              </div>,
              <div key="p" className="w-52">
                <DeckTile {...base} data-force="pressed" onClick={noop} />
              </div>,
              <div key="f" className="w-52">
                <DeckTile {...base} data-force="focus" onClick={noop} />
              </div>,
              <div key="s" className="w-52">
                <DeckTile {...base} selected onClick={noop} />
              </div>,
            ],
          },
        ]}
      />
      <Showcase title="Data variations" className="[&>*]:w-52">
        <DeckTile
          name="Travel basics"
          cover="travel"
          color="tangerine"
          topic="travel"
          level="basic"
          due={0}
          newCount={15}
          total={15}
          mastery={0}
        />
        <DeckTile
          name="My custom deck"
          cover="books"
          color="grape"
          due={3}
          total={9999}
          mastery={0.9}
        />
        <DeckTile name="Brand new" cover="music" color="rose" total={0} />
      </Showcase>
    </GuideLayout>
  )
}

function CoverTileGuide() {
  return (
    <GuideLayout
      title="Cover tile"
      intro="The cozy covers on their deck colour. Decorative: they are hidden from assistive tech, the deck name carries the meaning."
      anatomy={['Ground: the deck colour -bg role', 'Illustration (flat, rounded, cozy palette)']}
      rules={[
        'Eight deck colours, sixteen covers. If an illustration is missing a soft blob shows instead.',
      ]}
    >
      <Showcase title="Every cover on its topic colour" className="gap-3">
        {COVER_KEYS.map((cover, index) => (
          <CoverTile
            key={cover}
            cover={cover}
            color={DECK_COLORS[index % DECK_COLORS.length]!}
            size={80}
          />
        ))}
      </Showcase>
      <Showcase title="Sizes">
        <CoverTile cover="work" color="sky" size={32} />
        <CoverTile cover="food" color="tomato" size={48} />
        <CoverTile cover="nature" color="lime" size={64} />
        <CoverTile cover="music" color="grape" size={96} />
      </Showcase>
    </GuideLayout>
  )
}

function RatingGuide() {
  const rows = RATINGS.map((rating, index) => {
    const props = { rating, interval: INTERVALS[rating], keyHint: String(index + 1) }
    return {
      label: rating,
      cells: [
        <RatingButton key="n" {...props} />,
        <RatingButton key="h" {...props} data-force="hover" />,
        <RatingButton key="p" {...props} pressed />,
        <RatingButton key="f" {...props} data-force="focus" />,
        <RatingButton key="d" {...props} disabled />,
        <RatingButton key="l" {...props} loading />,
        null,
      ],
    }
  })
  return (
    <GuideLayout
      title="Rating button"
      intro="Again, Hard, Good, Easy with the next interval and the key. Red always means forgot."
      anatomy={[
        'Container on the rating -bg role',
        'Label (translated)',
        'Next interval',
        'Key hint (1 to 4)',
      ]}
      rules={[
        'Borderless: hover and press are translucent tints over the colour.',
        'Pressed by key looks like pressed by mouse.',
        'Loading keeps the exact size.',
      ]}
    >
      <StatesMatrix
        columns={['Normal', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Loading', 'Selected']}
        rows={rows}
      />
    </GuideLayout>
  )
}

function ProgressGuide() {
  return (
    <GuideLayout
      title="Progress ring and bar"
      intro="The daily goal ring, the study progress bar and the mastery bar. Each is a progressbar with a name."
      anatomy={[
        'Track (fill-2)',
        'Fill (accent, success when complete, or the deck colour)',
        'Centre content (ring)',
      ]}
      rules={['Fills grow with the medium duration; reduced motion makes them instant.']}
    >
      <Showcase title="Ring">
        {[0, 0.4, 0.8, 1].map((value) => (
          <ProgressRing key={value} value={value} label="Daily goal" size={96}>
            <span className="font-display text-title font-bold">{Math.round(value * 30)}</span>
          </ProgressRing>
        ))}
      </Showcase>
      <Showcase title="Bar" className="[&>*]:w-72">
        <ProgressBar value={0.2} label="Progress" />
        <ProgressBar value={0.6} label="Progress" size="md" tone="success" />
        <ProgressBar value={0.9} label="Mastery" tone="grape" />
      </Showcase>
    </GuideLayout>
  )
}

function MascotGuide() {
  return (
    <GuideLayout
      title="Mascot"
      intro="Lexi appears in the logo, the app icon and a few moments only: starting, empty states and session complete."
      anatomy={[
        'Body: brand turquoise or ink',
        'Face in negative space',
        'Expression: eight variants',
      ]}
      rules={[
        'Always aria-hidden: the text beside it carries the meaning.',
        'Sizes 128, 64 and 32.',
      ]}
    >
      {(['brand', 'ink'] as const).map((tone) => (
        <Showcase key={tone} title={tone === 'brand' ? 'Brand' : 'Ink'} className="gap-6">
          {MASCOT_EXPRESSIONS.map((expression) => (
            <figure key={expression} className="flex flex-col items-center gap-1">
              <Mascot expression={expression} tone={tone} size={96} />
              <figcaption className="text-caption text-fg-muted">{expression}</figcaption>
            </figure>
          ))}
        </Showcase>
      ))}
      <Showcase title="Sizes" className="items-end">
        <Mascot expression="happy" size={128} />
        <Mascot expression="happy" size={64} />
        <Mascot expression="happy" size={32} />
      </Showcase>
    </GuideLayout>
  )
}

function SmallPiecesGuide() {
  return (
    <GuideLayout
      title="Streak chip, counts and stat tile"
      intro="Small display pieces used by Today, Study and Stats."
      rules={[
        'Flame fills only when today counted.',
        'Counts use info, warn and success like Anki.',
      ]}
    >
      <Showcase title="Streak chip">
        <StreakChip days={0} />
        <StreakChip days={12} />
        <StreakChip days={12} studiedToday />
      </Showcase>
      <Showcase title="Counts bar">
        <CountsBar new={12} learning={3} review={1234} />
      </Showcase>
      <Showcase title="Stat tile" className="[&>*]:w-56">
        <StatTile label="Retention (30 days)" value="92%" hint="Based on 340 reviews" />
        <StatTile label="Retention (30 days)" value="—" hint="Needs 10 reviews" />
      </Showcase>
    </GuideLayout>
  )
}

const guide = (id: string, title: string, Component: () => React.ReactNode): Board => ({
  id,
  title,
  section: 'Component guides',
  layout: 'bare',
  render: () => <Component />,
})

export const boards: Board[] = [
  guide('guide-chip', 'Guide · Chip', ChipGuide),
  guide('guide-level-meter', 'Guide · Level meter', LevelGuide),
  guide('guide-deck-tile', 'Guide · Deck tile', DeckTileGuide),
  guide('guide-cover-tile', 'Guide · Cover tile', CoverTileGuide),
  guide('guide-rating-button', 'Guide · Rating button', RatingGuide),
  guide('guide-progress', 'Guide · Progress ring and bar', ProgressGuide),
  guide('guide-mascot', 'Guide · Mascot', MascotGuide),
  guide('guide-small-pieces', 'Guide · Streak, counts, stat tile', SmallPiecesGuide),
]
