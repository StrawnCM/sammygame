/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  type ReactNode,
} from 'react'
import { STARTER_QUESTS } from '../../lib/config/game-config'
import { SHOP_ITEMS } from '../../lib/config/shop-config'
import {
  clearGameData,
  createInitialGameData,
  loadGameData,
  saveGameData,
} from '../../lib/persistence/game-persistence'
import type {
  AvatarId,
  Difficulty,
  GameSettings,
  PlanetId,
  QuestKind,
  SavedGameData,
  WorldId,
} from '../../lib/types/game'

export type GameAction =
  | {
      type: 'completeOnboarding'
      payload: {
        username: string
        avatarId: AvatarId
      }
    }
  | {
      type: 'setSelectedAvatar'
      payload: AvatarId
    }
  | {
      type: 'setWorld'
      payload: WorldId
    }
  | {
      type: 'setMathTopic'
      payload: string
    }
  | {
      type: 'setDifficulty'
      payload: Difficulty
    }
  | {
      type: 'addCoins'
      payload: number
    }
  | {
      type: 'purchaseItem'
      payload: string
    }
  | {
      type: 'equipItem'
      payload: string
    }
  | {
      type: 'updateSettings'
      payload: Partial<GameSettings>
    }
  | {
      type: 'recordCorrectAnswer'
      payload?: {
        awardCoins?: number
      }
    }
  | {
      type: 'discoverPlanet'
      payload: PlanetId
    }
  | {
      type: 'recordEnemyDefeat'
      payload?: {
        awardCoins?: number
      }
    }
  | {
      type: 'recordParkourRun'
      payload?: {
        awardCoins?: number
      }
    }
  | {
      type: 'claimQuestReward'
      payload: string
    }
  | {
      type: 'resetProgress'
    }

interface GameStoreValue {
  state: SavedGameData
  actions: {
    completeOnboarding: (username: string, avatarId: AvatarId) => void
    setSelectedAvatar: (avatarId: AvatarId) => void
    setWorld: (worldId: WorldId) => void
    setMathTopic: (topic: string) => void
    setDifficulty: (difficulty: Difficulty) => void
    addCoins: (amount: number) => void
    purchaseItem: (itemId: string) => boolean
    equipItem: (itemId: string) => void
    updateSettings: (settings: Partial<GameSettings>) => void
    recordCorrectAnswer: (awardCoins?: number) => void
    discoverPlanet: (planetId: PlanetId) => void
    recordEnemyDefeat: (awardCoins?: number) => void
    recordParkourRun: (awardCoins?: number) => void
    claimQuestReward: (questId: string) => void
    resetProgress: () => void
  }
}

const GameStoreContext = createContext<GameStoreValue | null>(null)

function getQuestMetric(data: SavedGameData, kind: QuestKind) {
  if (kind === 'correctAnswers') {
    return data.progress.correctAnswers
  }

  if (kind === 'coinsCollected') {
    return data.progress.collectedCoins
  }

  if (kind === 'planetsDiscovered') {
    return data.progress.discoveredPlanetIds.length
  }

  if (kind === 'enemiesDefeated') {
    return data.progress.enemiesDefeated
  }

  return data.progress.parkourRunsCompleted
}

function syncQuestProgress(data: SavedGameData): SavedGameData {
  const starterQuestsById = new Map(STARTER_QUESTS.map((quest) => [quest.id, quest]))

  return {
    ...data,
    quests: data.quests.map((quest) => {
      const starterQuest = starterQuestsById.get(quest.id) ?? quest
      const progress = getQuestMetric(data, quest.kind)
      const completed = progress >= starterQuest.target

      return {
        ...quest,
        progress: Math.min(progress, starterQuest.target),
        completed,
      }
    }),
  }
}

function withCoins(data: SavedGameData, amount: number): SavedGameData {
  return syncQuestProgress({
    ...data,
    playerProfile: {
      ...data.playerProfile,
      coinBalance: data.playerProfile.coinBalance + amount,
    },
    progress: {
      ...data.progress,
      collectedCoins: data.progress.collectedCoins + Math.max(amount, 0),
    },
  })
}

function withCoinBalance(data: SavedGameData, amount: number): SavedGameData {
  return {
    ...data,
    playerProfile: {
      ...data.playerProfile,
      coinBalance: data.playerProfile.coinBalance + amount,
    },
  }
}

export function gameReducer(
  state: SavedGameData,
  action: GameAction,
): SavedGameData {
  if (action.type === 'completeOnboarding') {
    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        username: action.payload.username.trim(),
        selectedAvatarId: action.payload.avatarId,
      },
    }
  }

  if (action.type === 'setSelectedAvatar') {
    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        selectedAvatarId: action.payload,
      },
    }
  }

  if (action.type === 'setWorld') {
    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        lastSelectedWorld: action.payload,
      },
    }
  }

  if (action.type === 'setMathTopic') {
    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        mathTopicInput: action.payload,
      },
    }
  }

  if (action.type === 'setDifficulty') {
    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        difficulty: action.payload,
      },
    }
  }

  if (action.type === 'addCoins') {
    return withCoins(state, action.payload)
  }

  if (action.type === 'purchaseItem') {
    const item = SHOP_ITEMS.find((entry) => entry.id === action.payload)

    if (!item) {
      console.error(`Unknown shop item: ${action.payload}`)
      return state
    }

    if (state.playerProfile.purchasedItemIds.includes(item.id)) {
      return state
    }

    if (state.playerProfile.coinBalance < item.price) {
      return state
    }

    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        coinBalance: state.playerProfile.coinBalance - item.price,
        purchasedItemIds: [...state.playerProfile.purchasedItemIds, item.id],
      },
    }
  }

  if (action.type === 'equipItem') {
    const item = SHOP_ITEMS.find((entry) => entry.id === action.payload)

    if (!item) {
      console.error(`Unknown equipment item: ${action.payload}`)
      return state
    }

    if (!state.playerProfile.purchasedItemIds.includes(item.id)) {
      return state
    }

    const nextEquipped = state.playerProfile.equippedItemIds.filter((equippedId) => {
      const equippedItem = SHOP_ITEMS.find((entry) => entry.id === equippedId)
      return equippedItem?.category !== item.category
    })

    return {
      ...state,
      playerProfile: {
        ...state.playerProfile,
        equippedItemIds: [...nextEquipped, item.id],
      },
    }
  }

  if (action.type === 'updateSettings') {
    return {
      ...state,
      settings: {
        ...state.settings,
        ...action.payload,
      },
    }
  }

  if (action.type === 'recordCorrectAnswer') {
    const awardCoins = action.payload?.awardCoins ?? 5
    const awardedState = withCoins(state, awardCoins)

    return syncQuestProgress({
      ...awardedState,
      progress: {
        ...awardedState.progress,
        correctAnswers: awardedState.progress.correctAnswers + 1,
      },
    })
  }

  if (action.type === 'discoverPlanet') {
    if (state.progress.discoveredPlanetIds.includes(action.payload)) {
      return state
    }

    const awardedState = withCoins(state, 40)

    return syncQuestProgress({
      ...awardedState,
      progress: {
        ...awardedState.progress,
        discoveredPlanetIds: [
          ...awardedState.progress.discoveredPlanetIds,
          action.payload,
        ],
      },
    })
  }

  if (action.type === 'recordEnemyDefeat') {
    const awardCoins = action.payload?.awardCoins ?? 0
    const awardedState = withCoins(state, awardCoins)

    return syncQuestProgress({
      ...awardedState,
      progress: {
        ...awardedState.progress,
        enemiesDefeated: awardedState.progress.enemiesDefeated + 1,
      },
    })
  }

  if (action.type === 'recordParkourRun') {
    const awardCoins = action.payload?.awardCoins ?? 0
    const awardedState = withCoins(state, awardCoins)

    return syncQuestProgress({
      ...awardedState,
      progress: {
        ...awardedState.progress,
        parkourRunsCompleted: awardedState.progress.parkourRunsCompleted + 1,
      },
    })
  }

  if (action.type === 'claimQuestReward') {
    const quest = state.quests.find((entry) => entry.id === action.payload)

    if (!quest || !quest.completed || quest.rewardClaimed) {
      return state
    }

    return {
      ...withCoinBalance(state, quest.reward),
      quests: state.quests.map((entry) =>
        entry.id === quest.id ? { ...entry, rewardClaimed: true } : entry,
      ),
    }
  }

  if (action.type === 'resetProgress') {
    clearGameData()
    return createInitialGameData()
  }

  return state
}

export function GameStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, loadGameData)

  useEffect(() => {
    saveGameData(state)
  }, [state])

  return (
    <GameStoreContext.Provider
      value={{
        state,
        actions: {
          completeOnboarding: (username, avatarId) =>
            dispatch({
              type: 'completeOnboarding',
              payload: { username, avatarId },
            }),
          setSelectedAvatar: (avatarId) =>
            dispatch({ type: 'setSelectedAvatar', payload: avatarId }),
          setWorld: (worldId) => dispatch({ type: 'setWorld', payload: worldId }),
          setMathTopic: (topic) => dispatch({ type: 'setMathTopic', payload: topic }),
          setDifficulty: (difficulty) =>
            dispatch({ type: 'setDifficulty', payload: difficulty }),
          addCoins: (amount) => dispatch({ type: 'addCoins', payload: amount }),
          purchaseItem: (itemId) => {
            const item = SHOP_ITEMS.find((entry) => entry.id === itemId)

            if (!item || state.playerProfile.coinBalance < item.price) {
              return false
            }

            dispatch({ type: 'purchaseItem', payload: itemId })
            return true
          },
          equipItem: (itemId) => dispatch({ type: 'equipItem', payload: itemId }),
          updateSettings: (settings) =>
            dispatch({ type: 'updateSettings', payload: settings }),
          recordCorrectAnswer: (awardCoins) =>
            dispatch({ type: 'recordCorrectAnswer', payload: { awardCoins } }),
          discoverPlanet: (planetId) =>
            dispatch({ type: 'discoverPlanet', payload: planetId }),
          recordEnemyDefeat: (awardCoins) =>
            dispatch({ type: 'recordEnemyDefeat', payload: { awardCoins } }),
          recordParkourRun: (awardCoins) =>
            dispatch({ type: 'recordParkourRun', payload: { awardCoins } }),
          claimQuestReward: (questId) =>
            dispatch({ type: 'claimQuestReward', payload: questId }),
          resetProgress: () => dispatch({ type: 'resetProgress' }),
        },
      }}
    >
      {children}
    </GameStoreContext.Provider>
  )
}

export function useGameStore() {
  const value = useContext(GameStoreContext)

  if (!value) {
    throw new Error('useGameStore must be used inside GameStoreProvider.')
  }

  return value
}
