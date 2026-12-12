export class Hud {
  private el: HTMLDivElement
  private banner: HTMLDivElement
  private toastEl: HTMLDivElement
  private bannerTimer = 0
  private toastTimer = 0

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div')
    this.el.id = 'hud'
    parent.appendChild(this.el)

    this.banner = document.createElement('div')
    this.banner.id = 'levelBanner'
    parent.appendChild(this.banner)

    this.toastEl = document.createElement('div')
    this.toastEl.id = 'toast'
    parent.appendChild(this.toastEl)
  }

  update(data: {
    score: number
    coins: number
    hearts: number
    health: number
    levelNum: number
    levelName: string
    progressLabel: string
    streak: number
  }) {
    const hearts = '❤️'.repeat(Math.max(0, data.hearts)) || '💀'
    const streakPart =
      data.streak >= 3 ? `<div class="streak">Streak: ${'🔥'.repeat(Math.min(5, Math.floor(data.streak / 3)))} ${data.streak}</div>` : ''
    this.el.innerHTML =
      `<div>Score: ${data.score.toLocaleString('en-US')}</div>` +
      `<div>Coins: ${data.coins}</div>` +
      `<div>Health: ${Math.max(0, data.health)}</div>` +
      `<div>Lives: ${hearts}</div>` +
      `<div>Level: ${data.levelNum}/6 — ${data.levelName}</div>` +
      `<div>Progress: ${data.progressLabel}</div>` +
      streakPart
  }

  clearMessages() {
    clearTimeout(this.bannerTimer)
    clearTimeout(this.toastTimer)
    this.banner.style.display = this.toastEl.style.display = 'none'
  }

  showBanner(text: string, ms = 1600) {
    this.banner.textContent = text
    this.banner.style.display = 'block'
    clearTimeout(this.bannerTimer)
    this.bannerTimer = window.setTimeout(() => (this.banner.style.display = 'none'), ms)
  }

  toast(text: string, ms = 1500) {
    this.toastEl.textContent = text
    this.toastEl.style.display = 'block'
    clearTimeout(this.toastTimer)
    this.toastTimer = window.setTimeout(() => (this.toastEl.style.display = 'none'), ms)
  }
}
