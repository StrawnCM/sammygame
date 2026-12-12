import { audio } from '../core/audio.ts'
import type { SaveData } from '../core/save.ts'
import type { PackSettings, StatsByPack } from '../math/engine.ts'
import type { Tier } from '../math/types.ts'
import { PACKS } from '../math/types.ts'

export interface ShopItem {
  id: string
  name: string
  desc: string
  cost: number
  kind: 'run' | 'cosmetic'
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'heart', name: 'Extra Heart', desc: '+1 life for this run (max 5).', cost: 40, kind: 'run' },
  { id: 'shield', name: 'Shield Booster', desc: 'Asteroid Dodge shield can take 1 extra hit this run.', cost: 30, kind: 'run' },
  { id: 'repellent', name: 'Ghost Repellent', desc: 'Maze ghosts move 25% slower this run.', cost: 30, kind: 'run' },
  { id: 'slowmo', name: 'Chrono Crystal', desc: 'Enemies move 15% slower this run.', cost: 50, kind: 'run' },
  { id: 'xhair-amber', name: 'Amber Crosshair', desc: 'A blazing amber crosshair. Forever yours.', cost: 25, kind: 'cosmetic' },
  { id: 'xhair-cyan', name: 'Cyan Crosshair', desc: 'A cool cyan crosshair. Forever yours.', cost: 25, kind: 'cosmetic' },
]

function overlay(id: string, parent: HTMLElement): HTMLDivElement {
  const el = document.createElement('div')
  el.id = id
  el.className = 'overlay'
  parent.appendChild(el)
  return el
}

function btn(label: string, onClick: () => void, secondary = false): HTMLButtonElement {
  const b = document.createElement('button')
  b.className = secondary ? 'btn secondary' : 'btn'
  b.textContent = label
  b.addEventListener('click', () => {
    audio.unlock()
    audio.play('click')
    onClick()
  })
  return b
}

function reportCard(stats: StatsByPack): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'report'
  const rows = PACKS.filter((p) => stats[p.id] && stats[p.id]!.asked > 0)
  if (rows.length === 0) {
    wrap.textContent = 'No questions answered yet.'
    return wrap
  }
  for (const p of rows) {
    const s = stats[p.id]!
    const pct = Math.round((s.firstTry / s.asked) * 100)
    const row = document.createElement('div')
    row.className = 'rrow'
    row.innerHTML =
      `<span style="width:110px">${p.short}</span>` +
      `<span class="bar"><i style="width:${pct}%"></i></span>` +
      `<span style="width:104px;text-align:right">${s.firstTry}/${s.asked} (${pct}%)</span>`
    wrap.appendChild(row)
  }
  return wrap
}

export class Screens {
  title: HTMLDivElement
  shop: HTMLDivElement
  settings: HTMLDivElement
  pause: HTMLDivElement
  gameOver: HTMLDivElement
  win: HTMLDivElement

  onRound: (index: number) => void = () => { }
  onStart: () => void = () => { }
  onResume: () => void = () => { }
  onShopClose: () => void = () => { }
  onSettingsClose: () => void = () => { }
  onBackToTitle: () => void = () => { }
  onBuy: (item: ShopItem) => boolean = () => false
  onPackSettingsChange: (packs: PackSettings) => void = () => { }
  onToggleSound: (on: boolean) => void = () => { }
  onSpeedChange: (speed: SaveData['gameSpeed']) => void = () => { }
  onResetSave: () => void = () => { }

  constructor(parent: HTMLElement) {
    this.title = overlay('titleScreen', parent)
    this.shop = overlay('shopScreen', parent)
    this.settings = overlay('settingsScreen', parent)
    this.pause = overlay('pauseScreen', parent)
    this.gameOver = overlay('gameOverScreen', parent)
    this.win = overlay('winScreen', parent)
  }

  private show(el: HTMLDivElement) {
    el.classList.add('open')
  }
  hideAll() {
    for (const el of [this.title, this.shop, this.settings, this.pause, this.gameOver, this.win]) {
      el.classList.remove('open')
    }
  }

  showTitle(save: SaveData) {
    this.hideAll()
    this.title.innerHTML = ''
    const h1 = document.createElement('h1')
    h1.textContent = "Sammy's Game"
    const tag = document.createElement('h2')
    tag.className = 'tag'
    tag.textContent = 'GRADE 5   /   MENTAL MATH ARCADE'
    this.title.append(h1, tag)
    this.title.appendChild(btn('Start campaign', () => this.onStart()))
    const caption = document.createElement('p')
    caption.textContent = 'OR PICK ONE ROUND'
    const rounds = document.createElement('div')
    rounds.className = 'rounds'
    const titles = ['Skull Shooter', 'Asteroid Dodge', 'Neon Highway', 'Ghost Maze', 'Moon Hopper', 'Final Gauntlet']
    titles.forEach((name, index) => {
      const b = btn(name, () => this.onRound(index), true)
      b.dataset.num = '0' + (index + 1)
      rounds.append(b)
    })
    this.title.append(caption, rounds)
    const row = document.createElement('div')
    row.appendChild(btn('Supply Shop', () => this.showShop(save, 'title'), true))
    row.appendChild(btn('Grown-Ups', () => this.showSettings(save), true))
    this.title.appendChild(row)
    const hiscore = document.createElement('div')
    hiscore.className = 'hiscore'
    hiscore.textContent = `High Score: ${save.highScore.toLocaleString('en-US')}   •   Coins: ${save.coins}`
    this.title.appendChild(hiscore)
    const packline = document.createElement('div')
    packline.className = 'packline'
    const enabled = PACKS.filter((p) => save.packs.enabled[p.id]).map((p) => p.short)
    packline.textContent = `Training on: ${enabled.join(', ') || 'nothing?! (see Grown-Ups)'}`
    this.title.appendChild(packline)
    this.show(this.title)
  }

  showShop(save: SaveData, context: 'title' | 'run', runCoins?: () => number) {
    this.hideAll()
    this.shop.innerHTML = ''
    const panel = document.createElement('div')
    panel.className = 'panel'
    const h2 = document.createElement('h2')
    h2.textContent = 'SUPPLY SHOP'
    panel.appendChild(h2)
    const coinsEl = document.createElement('div')
    coinsEl.style.marginBottom = '8px'
    panel.appendChild(coinsEl)
    const itemsWrap = document.createElement('div')
    panel.appendChild(itemsWrap)

    const render = () => {
      const coins = runCoins ? runCoins() : save.coins
      coinsEl.textContent = `Coins: ${coins}`
      itemsWrap.innerHTML = ''
      for (const item of SHOP_ITEMS) {
        const row = document.createElement('div')
        row.className = 'shop-item'
        const owned = item.kind === 'cosmetic' && save.ownedCosmetics.includes(item.id)
        const equipped = owned && save.crosshairStyle === item.id
        const runOnly = item.kind === 'run' && context === 'title'
        row.innerHTML =
          `<div class="info"><div class="name">${item.name} — ${item.cost} coins</div>` +
          `<div class="desc">${item.desc}${runOnly ? ' (buy between levels)' : ''}</div></div>`
        const buy = document.createElement('button')
        buy.textContent = equipped ? 'Equipped' : owned ? 'Equip' : 'Buy'
        buy.disabled = equipped || runOnly || (!owned && coins < item.cost)
        buy.addEventListener('click', () => {
          audio.play('coin')
          if (this.onBuy(item)) render()
        })
        row.appendChild(buy)
        itemsWrap.appendChild(row)
      }
    }
    render()

    panel.appendChild(
      btn(context === 'run' ? 'Continue Mission' : 'Back', () => {
        this.hideAll()
        this.onShopClose()
      }),
    )
    this.shop.appendChild(panel)
    this.show(this.shop)
  }

  showSettings(save: SaveData) {
    this.hideAll()
    this.settings.innerHTML = ''
    const panel = document.createElement('div')
    panel.className = 'panel'
    panel.innerHTML = '<h2>GROWN-UPS ROOM</h2>'

    const packGroup = document.createElement('div')
    packGroup.className = 'group'
    packGroup.innerHTML = '<div class="label">Math skill packs (what the game asks)</div>'
    for (const p of PACKS) {
      const label = document.createElement('label')
      label.className = 'row'
      const cb = document.createElement('input')
      cb.type = 'checkbox'
      cb.checked = save.packs.enabled[p.id]
      cb.addEventListener('change', () => {
        if (!cb.checked && PACKS.filter(x => save.packs.enabled[x.id]).length === 1) { cb.checked = true; return }
        save.packs.enabled[p.id] = cb.checked
        this.onPackSettingsChange(save.packs)
      })
      label.append(cb, document.createTextNode(` ${p.label}`))
      packGroup.appendChild(label)
    }
    const note = document.createElement('div')
    note.className = 'note'
    note.textContent = 'Keep at least one skill on. Ghost Maze favors quick facts. Moon Hopper favors fractions and decimals.'
    packGroup.appendChild(note)
    panel.appendChild(packGroup)

    const tierGroup = document.createElement('div')
    tierGroup.className = 'group'
    tierGroup.innerHTML = '<div class="label">Challenge ceiling</div>'
    const tierSel = document.createElement('select')
      ;[
        [1, 'Tier 1 — Warm up'],
        [2, 'Tier 2 — Build speed'],
        [3, 'Tier 3 — Mixed mental math'],
      ].forEach(([v, label]) => {
        const opt = document.createElement('option')
        opt.value = String(v)
        opt.textContent = String(label)
        tierSel.appendChild(opt)
      })
    tierSel.value = String(save.packs.maxTier)
    tierSel.addEventListener('change', () => {
      save.packs.maxTier = Number(tierSel.value) as Tier
      this.onPackSettingsChange(save.packs)
    })
    tierGroup.appendChild(tierSel)
    panel.appendChild(tierGroup)

    const optsGroup = document.createElement('div')
    optsGroup.className = 'group'
    optsGroup.innerHTML = '<div class="label">Game options</div>'
    const soundLabel = document.createElement('label')
    soundLabel.className = 'row'
    const soundCb = document.createElement('input')
    soundCb.type = 'checkbox'
    soundCb.checked = save.sound
    soundCb.addEventListener('change', () => this.onToggleSound(soundCb.checked))
    soundLabel.append(soundCb, document.createTextNode(' Sound effects'))
    optsGroup.appendChild(soundLabel)
    const speedSel = document.createElement('select')
      ; (['chill', 'normal', 'fast'] as const).forEach((s) => {
        const opt = document.createElement('option')
        opt.value = s
        opt.textContent = `Game speed: ${s}`
        speedSel.appendChild(opt)
      })
    speedSel.value = save.gameSpeed
    speedSel.addEventListener('change', () => this.onSpeedChange(speedSel.value as SaveData['gameSpeed']))
    optsGroup.appendChild(speedSel)
    panel.appendChild(optsGroup)

    const lifetime = document.createElement('div')
    lifetime.className = 'group'
    lifetime.innerHTML = '<div class="label">Lifetime report card (first-try accuracy)</div>'
    lifetime.appendChild(reportCard(save.totalsByPack))
    panel.appendChild(lifetime)

    const resetBtn = btn('Reset ALL progress', () => {
      if (confirm('Erase coins, high score, and the report card?')) {
        this.onResetSave()
      }
    }, true)
    panel.appendChild(resetBtn)
    panel.appendChild(btn('Done', () => {
      this.hideAll()
      this.onSettingsClose()
    }))
    this.settings.appendChild(panel)
    this.show(this.settings)
  }

  showPause() {
    this.pause.innerHTML = ''
    const panel = document.createElement('div')
    panel.className = 'panel'
    panel.innerHTML = '<h2>PAUSED</h2>'
    panel.appendChild(btn('Resume', () => {
      this.hideAll()
      this.onResume()
    }))
    panel.appendChild(btn('Quit to Title', () => {
      this.hideAll()
      this.onBackToTitle()
    }, true))
    this.pause.appendChild(panel)
    this.show(this.pause)
  }
  hidePause() {
    this.pause.classList.remove('open')
  }

  showGameOver(score: number, stats: StatsByPack, round?: number) {
    this.hideAll()
    this.gameOver.innerHTML = ''
    const h1 = document.createElement('h1')
    h1.textContent = 'GAME OVER'
    const scoreEl = document.createElement('h2')
    scoreEl.textContent = `Final Score: ${score.toLocaleString('en-US')}`
    this.gameOver.append(h1, scoreEl)
    const label = document.createElement('div')
    label.textContent = "This run's report card:"
    label.style.color = '#ffb347'
    this.gameOver.appendChild(label)
    this.gameOver.appendChild(reportCard(stats))
    this.gameOver.appendChild(btn('Play Again', () => round === undefined ? this.onStart() : this.onRound(round)))
    this.gameOver.appendChild(btn('Title Screen', () => this.onBackToTitle(), true))
    this.show(this.gameOver)
  }

  showWin(score: number, stats: StatsByPack, round?: number) {
    this.hideAll()
    this.win.innerHTML = ''
    const h1 = document.createElement('h1')
    h1.textContent = round === undefined ? 'YOU BEAT THE GAME!' : 'ROUND CLEARED!'
    const scoreEl = document.createElement('h2')
    scoreEl.textContent = `Final Score: ${score.toLocaleString('en-US')}`
    this.win.append(h1, scoreEl)
    const label = document.createElement('div')
    label.textContent = "This run's report card:"
    label.style.color = '#00ff66'
    this.win.appendChild(label)
    this.win.appendChild(reportCard(stats))
    this.win.appendChild(btn('Play Again', () => round === undefined ? this.onStart() : this.onRound(round)))
    this.win.appendChild(btn('Title Screen', () => this.onBackToTitle(), true))
    this.show(this.win)
  }
}
