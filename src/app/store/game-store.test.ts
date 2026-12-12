import { describe, expect, it } from 'vitest'
import { createInitialGameData } from '../../lib/persistence/game-persistence'
import { gameReducer } from './game-store'

describe('gameReducer progress accounting', () => {
  it('keeps collected coin progress when correct answers award coins', () => {
    const nextState = gameReducer(createInitialGameData(), {
      type: 'recordCorrectAnswer',
      payload: { awardCoins: 5 },
    })

    expect(nextState.playerProfile.coinBalance).toBe(5)
    expect(nextState.progress.collectedCoins).toBe(5)
    expect(nextState.progress.correctAnswers).toBe(1)
  })

  it('keeps collected coin progress when saving a planet awards coins', () => {
    const nextState = gameReducer(createInitialGameData(), {
      type: 'discoverPlanet',
      payload: 'planet-blue',
    })

    expect(nextState.playerProfile.coinBalance).toBe(40)
    expect(nextState.progress.collectedCoins).toBe(40)
    expect(nextState.progress.discoveredPlanetIds).toEqual(['planet-blue'])
  })

  it('does not count quest rewards as collected coins', () => {
    const readyState = {
      ...createInitialGameData(),
      quests: createInitialGameData().quests.map((quest) =>
        quest.id === 'quest-correct-answers'
          ? { ...quest, completed: true }
          : quest,
      ),
    }

    const nextState = gameReducer(readyState, {
      type: 'claimQuestReward',
      payload: 'quest-correct-answers',
    })

    expect(nextState.playerProfile.coinBalance).toBe(25)
    expect(nextState.progress.collectedCoins).toBe(0)
  })
})
