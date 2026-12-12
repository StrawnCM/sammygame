import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import { DIFFICULTY_CONFIG } from '../../../lib/config/game-config'
import type { Difficulty } from '../../../lib/types/game'
import { MathChallengePanel } from '../../math/MathChallengePanel'
import { MedievalScene } from './medieval-scene'

interface MedievalEndWorldProps {
  difficulty: Difficulty
  mathTopicInput: string
  weaponDamage: number
  onCorrectAnswer: () => void
  onEnemyDefeated: () => void
  onTenEnemyRunComplete: () => void
}

export function MedievalEndWorld({
  difficulty,
  mathTopicInput,
  weaponDamage,
  onCorrectAnswer,
  onEnemyDefeated,
  onTenEnemyRunComplete,
}: MedievalEndWorldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<MedievalScene | null>(null)
  const initialDifficultyRef = useRef(difficulty)
  const initialWeaponDamageRef = useRef(weaponDamage)
  const callbacksRef = useRef({
    onEnemyDefeated,
    onTenEnemyRunComplete,
  })
  const [mathOpen, setMathOpen] = useState(false)
  const [sessionDefeats, setSessionDefeats] = useState(0)

  useEffect(() => {
    callbacksRef.current.onEnemyDefeated = onEnemyDefeated
    callbacksRef.current.onTenEnemyRunComplete = onTenEnemyRunComplete
  }, [onEnemyDefeated, onTenEnemyRunComplete])

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const scene = new MedievalScene({
      enemySpeed: DIFFICULTY_CONFIG[initialDifficultyRef.current].enemySpeed,
      weaponDamage: initialWeaponDamageRef.current,
      onPlayerHit: () => setMathOpen(true),
      onEnemyDefeated: () => {
        callbacksRef.current.onEnemyDefeated()
        setSessionDefeats((current) => {
          const next = current + 1

          if (next >= 10) {
            callbacksRef.current.onTenEnemyRunComplete()
            return 0
          }

          return next
        })
      },
    })
    sceneRef.current = scene

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: 960,
      height: 620,
      pixelArt: true,
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [scene],
    })

    return () => {
      game.destroy(true)
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.updateCombatStats(
      DIFFICULTY_CONFIG[difficulty].enemySpeed,
      weaponDamage,
    )
  }, [difficulty, weaponDamage])

  useEffect(() => {
    sceneRef.current?.setInteractionPaused(mathOpen)
  }, [mathOpen])

  return (
    <section className="world-panel">
      <div className="world-hud">
        <div className="world-hud-copy">
          <strong>Medieval End</strong>
          <span>
            Starter scaffold: Bronze Sword is owned by default. Diamond Sword raises
            damage in this prototype.
          </span>
        </div>
      </div>
      <div ref={containerRef} className="phaser-host" />
      <aside className="world-note world-note-wip">
        WIP: more map detail, enemy variety, and longer runs still need to be added.
      </aside>
      <div className="world-status-row">
        <span>Enemy hits needed with current sword: {Math.ceil(10 / weaponDamage)}</span>
        <span>Run defeats: {sessionDefeats} / 10</span>
      </div>

      {mathOpen ? (
        <MathChallengePanel
          title="Shield Yourself"
          intro="An enemy landed a hit. Solve one question to recover and keep fighting."
          topicInput={mathTopicInput}
          difficulty={difficulty}
          requiredCorrectAnswers={1}
          onCorrectAnswer={onCorrectAnswer}
          onComplete={() => setMathOpen(false)}
          onCancel={() => setMathOpen(false)}
        />
      ) : null}
    </section>
  )
}
