export type Username = string
export type CoinBalance = number

export type Difficulty = 'easy' | 'medium' | 'hard'
export type WorldId = 'space' | 'medieval' | 'parkour'
export type PlanetId =
  | 'planet-blue'
  | 'planet-pink'
  | 'planet-green'
  | 'planet-orange'
  | 'planet-yellow'
export type AvatarId = 'astro-sammy' | 'knight-comet' | 'sprinkle-scout'
export type ItemCategory = 'avatar' | 'sword' | 'shoes' | 'rocket'
export type QuestKind =
  | 'correctAnswers'
  | 'coinsCollected'
  | 'planetsDiscovered'
  | 'enemiesDefeated'
  | 'parkourRuns'
export type MathOperation =
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'division'
  | 'decimals'
  | 'fractions'
  | 'fallback'

export interface Avatar {
  id: AvatarId
  label: string
  role: string
  description: string
  colors: {
    primary: string
    secondary: string
    accent: string
  }
}

export interface InventoryItem {
  id: string
  name: string
  category: ItemCategory
  price: number
  description: string
  ownedByDefault?: boolean
  equippable?: boolean
  effectValue?: number
}

export interface Planet {
  id: PlanetId
  name: string
  color: string
  accent: string
  description: string
  backdrop: string
}

export interface Quest {
  id: string
  title: string
  description: string
  kind: QuestKind
  target: number
  reward: number
  progress: number
  completed: boolean
  rewardClaimed: boolean
}

export interface MathTopic {
  rawText: string
  operation: MathOperation
  focusLabel: string
  difficulty: Difficulty
  range?: [number, number]
  digitCount?: number
  usesDecimals?: boolean
  usesFractions?: boolean
  requiresRegrouping?: boolean
}

export interface MathProblem {
  id: string
  prompt: string
  answer: string
  topicLabel: string
  explanation: string
  operation: MathOperation
}

export interface GameProgress {
  collectedCoins: number
  correctAnswers: number
  enemiesDefeated: number
  parkourRunsCompleted: number
  discoveredPlanetIds: PlanetId[]
}

export interface PlayerProfile {
  username: Username
  selectedAvatarId: AvatarId
  coinBalance: CoinBalance
  purchasedItemIds: string[]
  equippedItemIds: string[]
  difficulty: Difficulty
  lastSelectedWorld: WorldId
  mathTopicInput: string
}

export interface GameSettings {
  soundEnabled: boolean
  musicEnabled: boolean
  textSize: 'comfortable' | 'large'
  showControlsHelp: boolean
}

export interface WorldSessionState {
  worldId: WorldId
  status: 'idle' | 'playing' | 'question' | 'complete'
  activePlanetId?: PlanetId
  lastCheckpointId?: string
  lastMessage?: string
}

export interface SavedGameData {
  version: number
  playerProfile: PlayerProfile
  progress: GameProgress
  quests: Quest[]
  settings: GameSettings
  worldSessions: Record<WorldId, WorldSessionState>
}
