import type { LibraryDeckOut } from '@/lib/api-types'
import { LEVELS, TOPICS, TOPIC_DEFAULTS, type Level, type Topic } from '@/lib/domain'

const NAMES: Record<Topic, Record<Level, [string, string[]]>> = {
  work: {
    basic: ['First week at work', ['meeting', 'deadline', 'coworker']],
    intermediate: ['Meetings, emails and interviews', ['follow up on', 'bring up', 'touch base']],
    advanced: ['Leadership and negotiation', ['leverage', 'buy-in', 'push back on']],
  },
  tech: {
    basic: ['Phones, apps and the internet', ['download', 'password', 'screen']],
    intermediate: ['Everyday devices and apps', ['log in', 'back up', 'plug in']],
    advanced: ['Software, data and AI', ['scalable', 'deploy', 'bottleneck']],
  },
  science: {
    basic: ['Nature and the human body', ['planet', 'brain', 'energy']],
    intermediate: ['Experiments and discoveries', ['hypothesis', 'carry out', 'findings']],
    advanced: ['Research and evidence', ['peer-reviewed', 'correlation', 'rule out']],
  },
  relationships: {
    basic: ['Family and friends', ['neighbour', 'get along', 'grandparents']],
    intermediate: ['Dating and keeping in touch', ['ask out', 'break up', 'catch up']],
    advanced: ['Feelings and difficult talks', ['resentment', 'clear the air', 'open up']],
  },
  travel: {
    basic: ['Tickets, hotels and directions', ['luggage', 'turn left', 'reservation']],
    intermediate: ['At the airport and the hotel', ['check in', 'layover', 'get off']],
    advanced: ['Off the beaten path', ['itinerary', 'detour', 'jet lag']],
  },
  food: {
    basic: ['Fruit, drinks and the menu', ['bill', 'spicy', 'a glass of water']],
    intermediate: ['Cooking and ordering out', ['take away', 'run out of', 'leftovers']],
    advanced: ['Taste, dishes and etiquette', ['savoury', 'a pinch of', 'dietary restrictions']],
  },
  health: {
    basic: ['Body and feeling sick', ['headache', 'fever', 'sore throat']],
    intermediate: ['Doctor, pharmacy and gym', ['come down with', 'work out', 'side effects']],
    advanced: ['Wellbeing and the health system', ['chronic', 'burnout', 'check-up']],
  },
  everyday: {
    basic: ['Home, shopping and time', ['groceries', 'rent', 'on time']],
    intermediate: ['Errands and small talk', ['run into', 'pick up', 'it slipped my mind']],
    advanced: ['Idioms of daily life', ['a blessing in disguise', 'by the book', 'cut corners']],
  },
}

/** The 24 library decks. `installed` lists keys already in the learner's decks. */
export function libraryFixture(installed: readonly string[] = []): LibraryDeckOut[] {
  return TOPICS.flatMap((topic) =>
    LEVELS.map((level) => {
      const [name, samples] = NAMES[topic][level]
      const key = `${topic}-${level}`
      const isInstalled = installed.includes(key)
      return {
        key,
        topic,
        level,
        name,
        description: `${name}: 15 ready cards.`,
        color: TOPIC_DEFAULTS[topic].color,
        cover: TOPIC_DEFAULTS[topic].cover,
        card_count: 15,
        installed: isInstalled,
        installed_deck_id: isInstalled
          ? TOPICS.indexOf(topic) * 3 + LEVELS.indexOf(level) + 1
          : null,
        sample: samples.map((front) => ({ front, back: 'exemplo' })),
      }
    }),
  )
}

/** Portuguese names are longer: they wrap to two lines. */
export function libraryFixturePt(installed: readonly string[] = []): LibraryDeckOut[] {
  const long: Record<string, string> = {
    'work-basic': 'Primeira semana no trabalho',
    'work-intermediate': 'Reuniões, e-mails e entrevistas de emprego',
    'work-advanced': 'Negociação e liderança no trabalho',
    'tech-basic': 'Celulares, aplicativos e a internet',
    'tech-intermediate': 'Dispositivos e aplicativos do dia a dia',
    'tech-advanced': 'Software, dados e inteligência artificial',
  }
  return libraryFixture(installed).map((deck) => ({ ...deck, name: long[deck.key] ?? deck.name }))
}
