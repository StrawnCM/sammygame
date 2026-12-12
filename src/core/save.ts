import { DEFAULT_PACK_SETTINGS, type PackSettings } from '../math/engine.ts'
import type { PackId } from '../math/types.ts'

const KEY = 'sammys-game-v3'

export interface SaveData {
  version: number
  coins: number // banked coins persist across runs
  highScore: number
  bestLevel: number // highest level reached (1-6, 7 = beaten)
  packs: PackSettings
  sound: boolean
  gameSpeed: 'chill' | 'normal' | 'fast'
  ownedCosmetics: string[]
  crosshairStyle: string
  totalsByPack: Partial<Record<PackId, { asked: number; firstTry: number }>>
}

export const DEFAULT_SAVE: SaveData = {
  version: 1,
  coins: 0,
  highScore: 0,
  bestLevel: 1,
  packs: DEFAULT_PACK_SETTINGS,
  sound: true,
  gameSpeed: 'normal',
  ownedCosmetics: [],
  crosshairStyle: 'classic',
  totalsByPack: {},
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(DEFAULT_SAVE)
    const parsed = JSON.parse(raw) as Partial<SaveData>
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      packs: {
        enabled: { ...DEFAULT_PACK_SETTINGS.enabled, ...(parsed.packs?.enabled ?? {}) },
        maxTier: parsed.packs?.maxTier ?? 3,
      },
    }
  } catch {
    return structuredClone(DEFAULT_SAVE)
  }
}

export function writeSave(data: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // storage may be unavailable (private browsing) — the game still plays
  }
}

export function resetSave(): SaveData {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  return structuredClone(DEFAULT_SAVE)
}
