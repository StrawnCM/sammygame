import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../config/game-config'
import { loadGameData } from './game-persistence'

function createLocalStorageStub(initialValue: string) {
  return {
    getItem: vi.fn((key: string) => (key === STORAGE_KEY ? initialValue : null)),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  }
}

describe('loadGameData', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('falls back from invalid saved enum ids to safe defaults', () => {
    const localStorage = createLocalStorageStub(
      JSON.stringify({
        playerProfile: {
          username: 'sammy_star',
          selectedAvatarId: 'unknown-avatar',
          difficulty: 'extreme',
          lastSelectedWorld: 'ocean',
          purchasedItemIds: ['bronze-sword', 'missing-item'],
          equippedItemIds: ['missing-item'],
        },
        progress: {
          discoveredPlanetIds: ['planet-blue', 'planet-purple'],
        },
      }),
    )

    vi.stubGlobal('window', { localStorage })

    const data = loadGameData()

    expect(data.playerProfile.selectedAvatarId).toBe('astro-sammy')
    expect(data.playerProfile.difficulty).toBe('easy')
    expect(data.playerProfile.lastSelectedWorld).toBe('space')
    expect(data.playerProfile.purchasedItemIds).toEqual(['bronze-sword'])
    expect(data.playerProfile.equippedItemIds).toEqual(['bronze-sword'])
    expect(data.progress.discoveredPlanetIds).toEqual(['planet-blue'])
  })
})
