import { describe, it, expect, vi } from 'vitest'
import type { LevelApi } from '../game.ts'
import { MathEngine, DEFAULT_PACK_SETTINGS } from '../math/engine.ts'
import { GauntletLevel } from './gauntlet.ts'
import { Pulses } from './pulses.ts'
import { CanyonLevel } from './canyon.ts'
import { NumberLineLevel } from './numberline.ts'

function setup() {
  const stage = { pointer: { x: 480, y: 350, down: false }, left: () => false, right: () => false, up: () => false, down: () => false, keys: new Set<string>() }
  const api = {
    stage, engine: new MathEngine(DEFAULT_PACK_SETTINGS), speed: () => 1, damage: vi.fn(), addCoins: vi.fn(), addScore: vi.fn(), heal: vi.fn(),
    recordAim: vi.fn(), streak: () => 1, toast: vi.fn(), setProgress: vi.fn(), complete: vi.fn(), ask: vi.fn().mockResolvedValue({ correct: true, firstTry: true })
  }
  return { api: api as unknown as LevelApi, f: api }
}

describe('action controls', () => {
  it('uses the current pointer for the eight-shot Skull Shooter clip', () => {
    const { api, f } = setup(), level = new CanyonLevel()
    level.init(api)
    for (let i = 0; i < 8; i++)level.fire()
    expect(f.ask).toHaveBeenCalledTimes(1)
    expect(level['flash']).toBeGreaterThan(0)
  })
  it('sweeps a shot across low frame rates and removes it after one hit', () => {
    const p = new Pulses()
    p.fire(30, 200, 2)
    p.step(.05)
    expect(p.hit(60, 185, 8)).toBe(0)
    expect(p.hit(30, 185, 8)).toBe(2)
    expect(p.hit(30, 185, 8)).toBe(0)
  })
  it('firing in Moon Hopper never submits an answer', () => {
    const { api, f } = setup(), level = new NumberLineLevel()
    level.init(api)
    f.stage.keys.add(' ')
    for (let i = 0; i < 150; i++) { if (i % 15 === 0) level.fire(); level.update(1 / 60) }
    expect(level['phase']).toBe('aim')
    expect(f.recordAim).not.toHaveBeenCalled()
    f.stage.keys.add('enter')
    level.update(1 / 60)
    expect(level['phase']).toBe('jump')
  })
  it('lets the player move and take damage, with no automatic boss damage', () => {
    const { api, f } = setup(), level = new GauntletLevel()
    level.init(api)
    f.stage.right = () => true
    for (let i = 0; i < 600; i++)level.update(1 / 60)
    expect(level['ship'].x).toBe(924)
    expect(f.damage).toHaveBeenCalled()
    expect(level['bossHp']).toBe(12)
    expect(f.ask).not.toHaveBeenCalled()
  })
  it('requires a shield answer per boss and survives a failed attempt before victory', async () => {
    const { api, f } = setup(), level = new GauntletLevel()
    f.ask.mockResolvedValueOnce({ correct: false, firstTry: false })
    level.init(api)
    for (let i = 0; i < 60 * 180 && !f.complete.mock.calls.length; i++) {
      if (level['phase'] === 'charge') await Promise.resolve()
      // Pilot tracks the boss rather than modifying its health.
      const off = level['bossPos']()[0] - level['ship'].x
      f.stage.left = () => off < -3
      f.stage.right = () => off > 3
      if (i % 15 === 0) level.fire()
      level.update(1 / 60)
    }
    expect(f.ask).toHaveBeenCalledTimes(4)
    expect(f.heal).toHaveBeenCalledTimes(2)
    expect(f.complete).toHaveBeenCalledTimes(1)
  })
})

describe('wall tarantulas', () => {
  function round() {
    const { api, f } = setup()
    const level = new CanyonLevel()
    level.init(api)
    Object.assign(f, { health: () => 100 })
    const tick = (n: number) => {
      for (let i = 0; i < n; i++) {
        level.update(1 / 60)
        level['skulls'] = []
      }
    }
    return { level, f, tick }
  }
  it('plants feet, advances outward on all surfaces and takes damage once per escape', () => {
    const { level, f, tick } = round()
    tick(361)
    expect(level['spiders'].map(s => s.wall)).toEqual([0, 1, 2, 3])
    for (const s of level['spiders']) {
      const start = s.project(0, 0)
      const foot = s.project(...s.leg(-1, 0)[3])
      s.advance(.05)
      const end = s.project(0, 0)
      const after = s.project(...s.leg(-1, 0)[3])
      expect(after[0]).toBeCloseTo(foot[0])
      expect(after[1]).toBeCloseTo(foot[1])
      const axis = s.wall % 2 ? 0 : 1
      expect((end[axis] - start[axis]) * (s.wall < 2 ? 1 : -1)).toBeGreaterThan(0)
    }
    tick(120)
    expect(f.damage).toHaveBeenCalledExactlyOnceWith(10)
  })
  it('hits legs and bodies with Space, ignores a miss and reloads on shot eight', () => {
    const { level, f, tick } = round()
    tick(250)
    for (let i = 0; i < 6; i++) level.fire()
    expect(level['spiders']).toHaveLength(3)
    const [a, b] = level['spiders']
    for (const [x, y] of [a.project(...a.leg(1, 2)[3]), b.project(0, 16, b.lift)]) {
      Object.assign(f.stage.pointer, { x, y })
      level.fire()
    }
    expect(f.addScore).toHaveBeenCalledTimes(2)
    expect(level['spiders']).toHaveLength(1)
    expect(f.ask).toHaveBeenCalledTimes(1)
  })
})
