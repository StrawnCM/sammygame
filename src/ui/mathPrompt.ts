import { audio } from '../core/audio.ts'
import { checkDivRem, checkFraction, checkNumeric } from '../math/engine.ts'
import { formatAnswer, type Problem } from '../math/types.ts'

export interface AskResult {
  correct: boolean // answered correctly within two tries
  firstTry: boolean
}

// The v1-style bottom-center math box. Opens for numeric / fraction /
// divrem / choice problems; number-line problems are handled in-canvas by
// Moon Hopper. The game loop pauses while this is open.
export class MathPrompt {
  private el: HTMLDivElement
  private titleEl: HTMLHeadingElement
  private qEl: HTMLDivElement
  private bodyEl: HTMLDivElement
  private feedbackEl: HTMLDivElement
  isOpen = false
  private resolver: ((r: AskResult) => void) | null = null
  private problem: Problem | null = null
  private attempt = 0

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div')
    this.el.id = 'mathPrompt'
    this.titleEl = document.createElement('h2')
    this.qEl = document.createElement('div')
    this.qEl.className = 'q'
    this.bodyEl = document.createElement('div')
    this.feedbackEl = document.createElement('div')
    this.feedbackEl.className = 'feedback'
    this.el.append(this.titleEl, this.qEl, this.bodyEl, this.feedbackEl)
    parent.appendChild(this.el)
  }

  ask(problem: Problem, title: string): Promise<AskResult> {
    this.problem = problem
    this.attempt = 0
    this.titleEl.textContent = title
    this.qEl.textContent = problem.prompt
    this.qEl.className = problem.prompt.length > 42 || problem.prompt.includes('\n') ? 'q small' : 'q'
    this.feedbackEl.textContent =
      problem.kind === 'divrem' ? 'Type the quotient and the remainder (0 if none).' : ''
    this.el.style.display = 'block'
    this.renderInputs()
    this.isOpen = true
    return new Promise((resolve) => {
      this.resolver = resolve
    })
  }

  private renderInputs() {
    const p = this.problem!
    this.bodyEl.innerHTML = ''
    if (p.kind === 'choice') {
      const grid = document.createElement('div')
      grid.className = 'choices'
      p.choices!.forEach((choice, i) => {
        const btn = document.createElement('button')
        btn.textContent = choice
        btn.addEventListener('click', () => this.submitChoice(i))
        grid.appendChild(btn)
      })
      this.bodyEl.appendChild(grid)
      return
    }

    const submit = document.createElement('button')
    submit.textContent = 'Fire!'

    if (p.kind === 'divrem') {
      const q = this.makeInput('quotient')
      const rLabel = document.createElement('span')
      rLabel.className = 'rem-label'
      rLabel.textContent = 'R'
      const r = this.makeInput('remainder')
      r.style.width = '90px'
      submit.addEventListener('click', () => this.submitTyped(q.value, r.value))
      const onEnter = (e: KeyboardEvent) => {
        if (e.key === 'Enter') this.submitTyped(q.value, r.value)
      }
      q.addEventListener('keydown', onEnter)
      r.addEventListener('keydown', onEnter)
      this.bodyEl.append(q, rLabel, r, submit)
      q.focus()
      return
    }

    const input = this.makeInput(p.kind === 'fraction' ? 'like 3/4 or 1 1/2' : 'answer')
    if (p.kind === 'fraction') input.classList.add('wide')
    submit.addEventListener('click', () => this.submitTyped(input.value))
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.submitTyped(input.value)
    })
    this.bodyEl.append(input, submit)
    input.focus()
  }

  private makeInput(placeholder: string): HTMLInputElement {
    const input = document.createElement('input')
    input.type = 'text'
    input.autocomplete = 'off'
    input.spellcheck = false
    input.placeholder = placeholder
    input.inputMode = 'text'
    return input
  }

  private submitChoice(index: number) {
    const p = this.problem!
    this.finishAttempt(index === (p.answer as number))
  }

  private submitTyped(a: string, b = '') {
    const p = this.problem!
    if (a.trim() === '') return
    let ok = false
    if (p.kind === 'numeric') ok = checkNumeric(p, a)
    else if (p.kind === 'fraction') ok = checkFraction(p, a)
    else if (p.kind === 'divrem') ok = checkDivRem(p, a, b)
    this.finishAttempt(ok)
  }

  private finishAttempt(ok: boolean) {
    const p = this.problem!
    if (ok) {
      audio.play('correct')
      this.close({ correct: true, firstTry: this.attempt === 0 })
      return
    }
    this.attempt++
    audio.play('wrong')
    this.el.classList.add('wrong')
    setTimeout(() => this.el.classList.remove('wrong'), 350)
    if (this.attempt === 1) {
      this.feedbackEl.textContent = `Not yet! Hint: ${p.hint}\nTry once more.`
      this.renderInputs()
    } else {
      this.feedbackEl.textContent = `The answer was ${formatAnswer(p)}.\n${p.explain}`
      this.bodyEl.innerHTML = ''
      setTimeout(() => this.close({ correct: false, firstTry: false }), 3200)
    }
  }

  private close(result: AskResult) {
    const resolve = this.resolver
    this.resolver = null
    this.problem = null
    this.isOpen = false
    this.el.style.display = 'none'
    resolve?.(result)
  }
}
