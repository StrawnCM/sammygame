import {
  SAVE_VERSION,
  SPACE_PLANETS,
  STARTER_AVATARS,
  STARTER_QUESTS,
  STORAGE_KEY,
} from '../config/game-config'
import {
  DEFAULT_EQUIPPED_ITEM_IDS,
  DEFAULT_PURCHASED_ITEM_IDS,
  SHOP_ITEMS,
} from '../config/shop-config'
import type {
  AvatarId,
  Difficulty,
  GameSettings,
  PlanetId,
  Quest,
  SavedGameData,
  WorldId,
  WorldSessionState,
} from '../types/game'

const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']
const VALID_WORLD_IDS: WorldId[] = ['space', 'medieval', 'parkour']

function createDefaultSettings(): GameSettings {
  return {
    soundEnabled: true,
    musicEnabled: true,
    textSize: 'comfortable',
    showControlsHelp: true,
  }
}

function createDefaultWorldSessions(): Record<WorldId, WorldSessionState> {
  return {
    space: {
      worldId: 'space',
      status: 'idle',
    },
    medieval: {
      worldId: 'medieval',
      status: 'idle',
    },
    parkour: {
      worldId: 'parkour',
      status: 'idle',
    },
  }
}

function cloneStarterAvatarId(): AvatarId {
  return STARTER_AVATARS[0].id
}

function cloneStarterDifficulty(): Difficulty {
  return 'easy'
}

function cloneStarterQuests() {
  return STARTER_QUESTS.map((quest) => ({ ...quest }))
}

export function createInitialGameData(): SavedGameData {
  return {
    version: SAVE_VERSION,
    playerProfile: {
      username: '',
      selectedAvatarId: cloneStarterAvatarId(),
      coinBalance: 0,
      purchasedItemIds: [...DEFAULT_PURCHASED_ITEM_IDS],
      equippedItemIds: [...DEFAULT_EQUIPPED_ITEM_IDS],
      difficulty: cloneStarterDifficulty(),
      lastSelectedWorld: 'space',
      mathTopicInput: 'multiplication facts 6 through 9',
    },
    progress: {
      collectedCoins: 0,
      correctAnswers: 0,
      enemiesDefeated: 0,
      parkourRunsCompleted: 0,
      discoveredPlanetIds: [],
    },
    quests: cloneStarterQuests(),
    settings: createDefaultSettings(),
    worldSessions: createDefaultWorldSessions(),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function sanitizeStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) {
    return [...fallback]
  }

  return value.filter((entry): entry is string => typeof entry === 'string')
}

function sanitizeEnumValue<T extends string>(
  value: unknown,
  validValues: readonly T[],
  fallback: T,
): T {
  return typeof value === 'string' && validValues.includes(value as T)
    ? (value as T)
    : fallback
}

function sanitizeShopItemIds(value: unknown, fallback: string[]): string[] {
  const validItemIds = new Set(SHOP_ITEMS.map((item) => item.id))
  const sanitized = sanitizeStringArray(value, fallback).filter((itemId) =>
    validItemIds.has(itemId),
  )

  return [...new Set([...fallback, ...sanitized])]
}

function sanitizePlanetIds(value: unknown): PlanetId[] {
  const validPlanetIds = new Set(SPACE_PLANETS.map((planet) => planet.id))

  return sanitizeStringArray(value).filter((planetId): planetId is PlanetId =>
    validPlanetIds.has(planetId as PlanetId),
  )
}

function sanitizeQuests(value: unknown): Quest[] {
  if (!Array.isArray(value)) {
    return cloneStarterQuests()
  }

  const savedQuestsById = new Map(
    value.filter(isRecord).map((quest) => [quest.id, quest]),
  )

  return STARTER_QUESTS.map((fallbackQuest) => {
    const savedQuest = savedQuestsById.get(fallbackQuest.id)

    if (!isRecord(savedQuest)) {
      return { ...fallbackQuest }
    }

    return {
      ...fallbackQuest,
      progress:
        typeof savedQuest.progress === 'number'
          ? savedQuest.progress
          : fallbackQuest.progress,
      completed:
        typeof savedQuest.completed === 'boolean'
          ? savedQuest.completed
          : fallbackQuest.completed,
      rewardClaimed:
        typeof savedQuest.rewardClaimed === 'boolean'
          ? savedQuest.rewardClaimed
          : fallbackQuest.rewardClaimed,
    }
  })
}

export function loadGameData(): SavedGameData {
  const fallback = createInitialGameData()

  if (typeof window === 'undefined') {
    return fallback
  }

  const raw = window.localStorage.getItem(STORAGE_KEY)

  if (!raw) {
    return fallback
  }

  try {
    const parsed = JSON.parse(raw) as unknown

    if (!isRecord(parsed)) {
      return fallback
    }

    const playerProfile = isRecord(parsed.playerProfile)
      ? parsed.playerProfile
      : {}
    const progress = isRecord(parsed.progress) ? parsed.progress : {}
    const settings = isRecord(parsed.settings) ? parsed.settings : {}
    const sessions = isRecord(parsed.worldSessions) ? parsed.worldSessions : {}

    return {
      version: SAVE_VERSION,
      playerProfile: {
        username:
          typeof playerProfile.username === 'string'
            ? playerProfile.username
            : fallback.playerProfile.username,
        selectedAvatarId:
          sanitizeEnumValue(
            playerProfile.selectedAvatarId,
            STARTER_AVATARS.map((avatar) => avatar.id),
            fallback.playerProfile.selectedAvatarId,
          ),
        coinBalance:
          typeof playerProfile.coinBalance === 'number'
            ? playerProfile.coinBalance
            : fallback.playerProfile.coinBalance,
        purchasedItemIds: sanitizeShopItemIds(
          playerProfile.purchasedItemIds,
          fallback.playerProfile.purchasedItemIds,
        ),
        equippedItemIds: sanitizeShopItemIds(
          playerProfile.equippedItemIds,
          fallback.playerProfile.equippedItemIds,
        ),
        difficulty: sanitizeEnumValue(
          playerProfile.difficulty,
          VALID_DIFFICULTIES,
          fallback.playerProfile.difficulty,
        ),
        lastSelectedWorld: sanitizeEnumValue(
          playerProfile.lastSelectedWorld,
          VALID_WORLD_IDS,
          fallback.playerProfile.lastSelectedWorld,
        ),
        mathTopicInput:
          typeof playerProfile.mathTopicInput === 'string'
            ? playerProfile.mathTopicInput
            : fallback.playerProfile.mathTopicInput,
      },
      progress: {
        collectedCoins:
          typeof progress.collectedCoins === 'number'
            ? progress.collectedCoins
            : fallback.progress.collectedCoins,
        correctAnswers:
          typeof progress.correctAnswers === 'number'
            ? progress.correctAnswers
            : fallback.progress.correctAnswers,
        enemiesDefeated:
          typeof progress.enemiesDefeated === 'number'
            ? progress.enemiesDefeated
            : fallback.progress.enemiesDefeated,
        parkourRunsCompleted:
          typeof progress.parkourRunsCompleted === 'number'
            ? progress.parkourRunsCompleted
            : fallback.progress.parkourRunsCompleted,
        discoveredPlanetIds: sanitizePlanetIds(progress.discoveredPlanetIds),
      },
      quests: sanitizeQuests(parsed.quests),
      settings: {
        soundEnabled:
          typeof settings.soundEnabled === 'boolean'
            ? settings.soundEnabled
            : fallback.settings.soundEnabled,
        musicEnabled:
          typeof settings.musicEnabled === 'boolean'
            ? settings.musicEnabled
            : fallback.settings.musicEnabled,
        textSize:
          settings.textSize === 'large'
            ? 'large'
            : fallback.settings.textSize,
        showControlsHelp:
          typeof settings.showControlsHelp === 'boolean'
            ? settings.showControlsHelp
            : fallback.settings.showControlsHelp,
      },
      worldSessions: {
        space: {
          ...fallback.worldSessions.space,
          ...(isRecord(sessions.space) ? sessions.space : {}),
        },
        medieval: {
          ...fallback.worldSessions.medieval,
          ...(isRecord(sessions.medieval) ? sessions.medieval : {}),
        },
        parkour: {
          ...fallback.worldSessions.parkour,
          ...(isRecord(sessions.parkour) ? sessions.parkour : {}),
        },
      },
    }
  } catch (error) {
    console.error('Unable to load save data.', error)
    return fallback
  }
}

export function saveGameData(data: SavedGameData) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function clearGameData() {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.removeItem(STORAGE_KEY)
}
