import type {
  Avatar,
  Difficulty,
  Planet,
  Quest,
  WorldId,
} from '../types/game'

export const STORAGE_KEY = 'sammys-game-save-v1'
export const SAVE_VERSION = 1
export const USERNAME_PATTERN = '^[A-Za-z0-9_]+$'
export const USERNAME_ERROR_MESSAGE =
  'Only letters, numbers, and underscores allowed.'

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  {
    label: string
    correctAnswersToSavePlanet: number
    enemySpeed: number
    parkourJumpGrace: number
    operandBoost: number
  }
> = {
  easy: {
    label: 'Easy',
    correctAnswersToSavePlanet: 3,
    enemySpeed: 68,
    parkourJumpGrace: 160,
    operandBoost: 0,
  },
  medium: {
    label: 'Medium',
    correctAnswersToSavePlanet: 5,
    enemySpeed: 82,
    parkourJumpGrace: 110,
    operandBoost: 1,
  },
  hard: {
    label: 'Hard',
    correctAnswersToSavePlanet: 7,
    enemySpeed: 96,
    parkourJumpGrace: 70,
    operandBoost: 2,
  },
}

export const WORLD_OPTIONS: Array<{ id: WorldId; label: string }> = [
  { id: 'space', label: 'Space Mission' },
  { id: 'medieval', label: 'Medieval End' },
  { id: 'parkour', label: 'Parkour Ice Cream' },
]

export const STARTER_AVATARS: Avatar[] = [
  {
    id: 'astro-sammy',
    label: 'Astro Sammy',
    role: 'Space explorer',
    description: 'Ready for rockets, rings, and shiny keys.',
    colors: {
      primary: '#4ac4ff',
      secondary: '#daf7ff',
      accent: '#ffe85f',
    },
  },
  {
    id: 'knight-comet',
    label: 'Knight Comet',
    role: 'Brave defender',
    description: 'A bright shield hero for the medieval road ahead.',
    colors: {
      primary: '#88ff8c',
      secondary: '#f4ffe4',
      accent: '#ff9b54',
    },
  },
  {
    id: 'sprinkle-scout',
    label: 'Sprinkle Scout',
    role: 'Dessert jumper',
    description: 'Built for rainbow runs and extra-sweet parkour.',
    colors: {
      primary: '#ff80dd',
      secondary: '#fff1fb',
      accent: '#6be6ff',
    },
  },
]

export const SPACE_PLANETS: Planet[] = [
  {
    id: 'planet-blue',
    name: 'Azure Echo',
    color: '#42c8ff',
    accent: '#d5fbff',
    description: 'Glowing crystal winds sweep across this icy world.',
    backdrop: 'linear-gradient(135deg, #0f2454 0%, #1a9ed8 52%, #d8fbff 100%)',
  },
  {
    id: 'planet-pink',
    name: 'Cotton Nova',
    color: '#ff69e7',
    accent: '#ffe8fd',
    description: 'Magenta dunes drift like cotton candy under starlight.',
    backdrop: 'linear-gradient(135deg, #4b165e 0%, #ff69e7 55%, #ffe8fd 100%)',
  },
  {
    id: 'planet-green',
    name: 'Jungle Pulse',
    color: '#61ff7a',
    accent: '#e7fff0',
    description: 'Neon vines and bright leaves buzz with hidden energy.',
    backdrop: 'linear-gradient(135deg, #0d4122 0%, #28b75b 54%, #dbffe8 100%)',
  },
  {
    id: 'planet-orange',
    name: 'Magma Dusk',
    color: '#ff9d3d',
    accent: '#fff2d8',
    description: 'Warm volcanic skies flicker over glowing stone paths.',
    backdrop: 'linear-gradient(135deg, #60200c 0%, #ff8a30 52%, #ffecc4 100%)',
  },
  {
    id: 'planet-yellow',
    name: 'Golden Spark',
    color: '#ffe24d',
    accent: '#fffbe0',
    description: 'Golden plains shimmer with tiny sparks and hidden keys.',
    backdrop: 'linear-gradient(135deg, #6b4d03 0%, #f6d540 54%, #fffce4 100%)',
  },
]

export const STARTER_QUESTS: Quest[] = [
  {
    id: 'quest-correct-answers',
    title: 'Brain Boost',
    description: 'Answer 5 math questions correctly.',
    kind: 'correctAnswers',
    target: 5,
    reward: 25,
    progress: 0,
    completed: false,
    rewardClaimed: false,
  },
  {
    id: 'quest-coin-collector',
    title: 'Coin Collector',
    description: 'Collect 20 coins anywhere in the game.',
    kind: 'coinsCollected',
    target: 20,
    reward: 40,
    progress: 0,
    completed: false,
    rewardClaimed: false,
  },
  {
    id: 'quest-first-planet',
    title: 'Planet Finder',
    description: 'Save 1 planet to the index.',
    kind: 'planetsDiscovered',
    target: 1,
    reward: 50,
    progress: 0,
    completed: false,
    rewardClaimed: false,
  },
]
