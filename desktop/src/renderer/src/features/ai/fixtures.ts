import type { GeneratedCard } from '@/lib/api-types'

export const DECK_NAME =
  'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager'

export const boardDecks = [
  { id: 1, name: DECK_NAME },
  { id: 2, name: 'Work · Basic' },
  { id: 3, name: 'Job interview English' },
]

/** [front, back, example, phonetic, notes] */
const SEEDS: [string, string, string, string | null, string | null][] = [
  [
    'bring up',
    'mencionar; levantar um assunto',
    'Can I bring up the budget before we wrap up?',
    '/brɪŋ ʌp/',
    null,
  ],
  [
    "to put up with something you can't change",
    'aguentar algo que não dá para mudar',
    "I can't put up with the noise any longer, but there's nothing I can do about it.",
    '/pʊt ʌp wɪð/',
    'Informal. Em textos formais, prefira "tolerate".',
  ],
  ['follow up', 'dar seguimento', "I'll follow up with Ana after the call.", '/ˈfɑːloʊ ʌp/', null],
  [
    'circle back',
    'voltar ao assunto depois',
    "Let's circle back to this once we have the numbers.",
    '/ˈsɝːkl bæk/',
    'Jargão comum em reuniões.',
  ],
  ['wrap up', 'encerrar; concluir', "Let's wrap up in five minutes.", '/ræp ʌp/', null],
  [
    'drop off',
    'cair; deixar (alguém ou algo)',
    'Attendance drops off after lunch.',
    '/drɑːp ɔːf/',
    null,
  ],
  ['loop in', 'incluir alguém na conversa', 'Please loop in the design team.', '/luːp ɪn/', null],
  ['sign off', 'aprovar; encerrar', 'The manager signed off on the plan.', '/saɪn ɔːf/', null],
  ['pick up', 'retomar; pegar', "Let's pick up where we left off.", '/pɪk ʌp/', null],
  ['set up', 'configurar; marcar', "I'll set up a call for Thursday.", '/set ʌp/', null],
  ['run through', 'passar por cima de', 'Can we run through the slides once?', '/rʌn θruː/', null],
  ['hand over', 'passar adiante', 'She handed over the project to Leo.', '/hænd ˈoʊvɚ/', null],
  ['look into', 'investigar', "I'll look into the bug today.", '/lʊk ˈɪntuː/', null],
  ['catch up', 'pôr em dia', "Let's catch up after the stand-up.", '/kætʃ ʌp/', null],
  ['move on', 'seguir em frente', "If there are no questions, let's move on.", '/muːv ɑːn/', null],
  ['back up', 'apoiar; fazer backup', 'Can you back up that claim with data?', '/bæk ʌp/', null],
  ['hold off', 'adiar', "Let's hold off on hiring until Q3.", '/hoʊld ɔːf/', null],
  ['reach out', 'entrar em contato', "I'll reach out to the client tomorrow.", '/riːtʃ aʊt/', null],
  ['ramp up', 'aumentar o ritmo', 'We need to ramp up before the launch.', '/ræmp ʌp/', null],
  ['sort out', 'resolver', "We'll sort out the details offline.", '/sɔːrt aʊt/', null],
  [
    'walk through',
    'explicar passo a passo',
    'Can you walk me through the process?',
    '/wɑːk θruː/',
    null,
  ],
  ['touch base', 'dar um alô; alinhar', "Let's touch base on Monday.", '/tʌtʃ beɪs/', null],
  ['take over', 'assumir', 'Mia will take over the onboarding.', '/teɪk ˈoʊvɚ/', null],
  [
    'figure out',
    'descobrir; entender',
    "We'll figure out the schedule together.",
    '/ˈfɪɡjɚ aʊt/',
    null,
  ],
  [
    'keep up',
    'acompanhar o ritmo',
    "It's hard to keep up with so many threads.",
    '/kiːp ʌp/',
    null,
  ],
  ['pass on', 'repassar; recusar', "I'll pass on your feedback to the team.", '/pæs ɑːn/', null],
  ['roll out', 'lançar gradualmente', 'We roll out the feature next week.', '/roʊl aʊt/', null],
  ['cut down on', 'reduzir', 'We should cut down on status meetings.', '/kʌt daʊn ɑːn/', null],
  ['team up', 'unir forças', "Let's team up on the migration.", '/tiːm ʌp/', null],
  ['call off', 'cancelar', 'They called off the meeting at the last minute.', '/kɔːl ɔːf/', null],
]

function card(index: number, duplicate = false): GeneratedCard {
  const [front, back, example, phonetic, notes] = SEEDS[index % SEEDS.length]!
  return { front, back, example, phonetic, notes, duplicate }
}

/** 20 cards, two of them already in the deck. */
export const twentyCards: GeneratedCard[] = Array.from({ length: 20 }, (_, i) =>
  card(i, i === 2 || i === 9),
)

/** The model returned fewer than asked. */
export const twelveCards: GeneratedCard[] = Array.from({ length: 12 }, (_, i) => card(i, i === 3))

/** 30 cards with several duplicates, for the many-rows state. */
export const thirtyCards: GeneratedCard[] = Array.from({ length: 30 }, (_, i) =>
  card(i, i % 7 === 2),
)

export const pastedText = `Standup notes, Monday.
We need to bring up the migration plan with Ana and follow up on the invoice dispute.
Sam will walk us through the new onboarding flow, then we circle back to the roadmap.`

/** A text over the 10,000 limit. */
export const hugeText = Array.from(
  { length: 120 },
  (_, i) =>
    `Paragraph ${i + 1}: we kept bringing up the same issues in every stand-up, so the manager asked the team to wrap up early and follow up in writing.`,
)
  .join('\n')
  .slice(0, 10_342)
