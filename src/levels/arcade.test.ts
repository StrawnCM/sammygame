import { describe, expect, it, vi } from 'vitest'
import type { LevelApi } from '../game.ts'
import { MathEngine, DEFAULT_PACK_SETTINGS } from '../math/engine.ts'
import { HighwayLevel } from './highway.ts'
import { NumberLineLevel } from './numberline.ts'

function fixture() {
  const stage = { keys: new Set<string>(), left: () => false, right: () => false, pointer: { x: 480 }, onShoot: null as null | ((x: number, y: number) => void) }
  const engine = new MathEngine(DEFAULT_PACK_SETTINGS)
  const services = { stage, engine, speed: () => 1, setProgress: vi.fn(), complete: vi.fn(), addScore: vi.fn(), damage: vi.fn(), recordAim: vi.fn(), addCoins: vi.fn() }
  return { ...services, api: services as unknown as LevelApi }
}
function step(level: HighwayLevel | NumberLineLevel, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 60); i++)level.update(1 / 60)
}
describe('arcade rounds', () => {
  it('highway lets a wrong gate pass, then finishes after six correct lanes', () => {
    const f = fixture(), h = new HighwayLevel()
    const gate = f.engine.nextGate()
    vi.spyOn(f.engine, 'nextGate').mockReturnValue(gate)
    h.init(f.api)
    let last = 0
    for (let i = 0; i < 60 * 110 && !f.complete.mock.calls.length; i++) {
      const lane = (Number(gate.answer) + (last === 0 ? 1 : 0)) % 3
      f.stage.onShoot!(480 + (lane - 1) * 220, 510)
      h.update(1 / 60)
      last = f.recordAim.mock.calls.length
    }
    expect(f.recordAim.mock.calls.map(a => a[1])).toEqual([false, true, true, true, true, true, true])
    expect(f.complete).toHaveBeenCalledTimes(1)
    expect(f.setProgress).toHaveBeenLastCalledWith('6 / 6 gates')
    h.dispose()
    expect(f.stage.onShoot).toBeNull()
  })
  it('moon landing accepts a retry and awards one rescue per flight', () => {
    const f = fixture(), level = new NumberLineLevel()
    const p = f.engine.nextNumberLine(4)
    vi.spyOn(f.engine, 'nextNumberLine').mockReturnValue(p)
    const x = 90 + 780 * p.line!.target / p.line!.max
    level.init(f.api)
    f.stage.onShoot!(90, 409)
    step(level, 2.5)
    expect(f.recordAim).not.toHaveBeenCalled()
    for (let i = 0; i < 6; i++) {
      f.stage.onShoot!(x, 409)
      f.stage.onShoot!(90, 409)
      step(level, 2)
      if (i === 1 || i === 3) {
        const before = f.recordAim.mock.calls.length
        for (let k = 0; k < 40; k++) { level.fire(); step(level, .2) }
        expect(f.recordAim.mock.calls.length).toBe(before)
      }
    }
    expect(f.complete).toHaveBeenCalledTimes(1)
    expect(f.recordAim.mock.calls.map(a => a[1])).toEqual([false, true, true, true, true, true])
    expect(f.addCoins).toHaveBeenCalledTimes(6)
  })
  it('a second missed landing reveals the answer without awarding a rescue', () => {
    const f = fixture(), level = new NumberLineLevel()
    level.init(f.api)
    for (let i = 0; i < 2; i++) { f.stage.onShoot!(90, 409); step(level, 4) }
    expect(f.recordAim).toHaveBeenCalledTimes(1)
    expect(f.recordAim.mock.calls[0][1]).toBe(false)
    expect(f.addCoins).not.toHaveBeenCalled()
  })
})
