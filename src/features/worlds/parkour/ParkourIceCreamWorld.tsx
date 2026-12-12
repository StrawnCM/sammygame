import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import type { Difficulty } from '../../../lib/types/game'
import { MathChallengePanel } from '../../math/MathChallengePanel'
import { ParkourScene } from './parkour-scene'

interface ParkourIceCreamWorldProps {
  difficulty: Difficulty
  mathTopicInput: string
  jumpBoost: number
  onCollectCoin: () => void
  onCorrectAnswer: () => void
  onCompleteRun: () => void
}

export function ParkourIceCreamWorld({
  difficulty,
  mathTopicInput,
  jumpBoost,
  onCollectCoin,
  onCorrectAnswer,
  onCompleteRun,
}: ParkourIceCreamWorldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<ParkourScene | null>(null)
  const initialJumpBoostRef = useRef(jumpBoost)
  const callbacksRef = useRef({
    onCollectCoin,
    onCompleteRun,
  })
  const [mathOpen, setMathOpen] = useState(false)
  const [finishMessageOpen, setFinishMessageOpen] = useState(false)

  useEffect(() => {
    callbacksRef.current.onCollectCoin = onCollectCoin
    callbacksRef.current.onCompleteRun = onCompleteRun
  }, [onCollectCoin, onCompleteRun])

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const scene = new ParkourScene({
      jumpBoost: initialJumpBoostRef.current,
      onCoinCollect: () => callbacksRef.current.onCollectCoin(),
      onFall: () => setMathOpen(true),
      onFinish: () => {
        setFinishMessageOpen(true)
        callbacksRef.current.onCompleteRun()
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
    sceneRef.current?.updateJumpBoost(jumpBoost)
  }, [jumpBoost])

  useEffect(() => {
    sceneRef.current?.setInteractionPaused(mathOpen || finishMessageOpen)
  }, [finishMessageOpen, mathOpen])

  function closeFinishMessage() {
    sceneRef.current?.resetRun()
    setFinishMessageOpen(false)
  }

  return (
    <section className="world-panel">
      <div className="world-hud">
        <div className="world-hud-copy">
          <strong>Parkour Ice Cream</strong>
          <span>
            Starter scaffold: sprinkle rain, checkpoint respawns, and shoe upgrades are
            active in this first pass.
          </span>
        </div>
      </div>
      <div ref={containerRef} className="phaser-host" />
      <aside className="world-note world-note-wip">
        WIP: more platform variety, sweeter scenery, and a longer obstacle course can
        come next.
      </aside>
      <div className="world-status-row">
        <span>Jump boost from equipped shoes: {jumpBoost}</span>
        <span>Difficulty: {difficulty}</span>
      </div>

      {mathOpen ? (
        <MathChallengePanel
          title="Checkpoint Challenge"
          intro="You fell off the dessert path. Solve one problem to hop back to your checkpoint."
          topicInput={mathTopicInput}
          difficulty={difficulty}
          requiredCorrectAnswers={1}
          onCorrectAnswer={onCorrectAnswer}
          onComplete={() => {
            sceneRef.current?.respawnAtCheckpoint()
            setMathOpen(false)
          }}
          onCancel={() => {
            sceneRef.current?.respawnAtCheckpoint()
            setMathOpen(false)
          }}
        />
      ) : null}

      {finishMessageOpen ? (
        <div className="landing-overlay">
          <article className="completion-card">
            <div className="completion-portal" />
            <h2>Sweet finish!</h2>
            <p>You reached the dessert portal and earned a parkour reward.</p>
            <button className="primary-button" type="button" onClick={closeFinishMessage}>
              Run Again
            </button>
          </article>
        </div>
      ) : null}
    </section>
  )
}
