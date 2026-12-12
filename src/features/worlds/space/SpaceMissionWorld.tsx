import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import { DIFFICULTY_CONFIG, SPACE_PLANETS } from '../../../lib/config/game-config'
import type { Difficulty, PlanetId } from '../../../lib/types/game'
import { MathChallengePanel } from '../../math/MathChallengePanel'
import { PlanetIndexPanel } from './PlanetIndexPanel'
import { PlanetLandingPanel } from './PlanetLandingPanel'
import { SpaceMissionScene } from './space-mission-scene'

interface SpaceMissionWorldProps {
  difficulty: Difficulty
  mathTopicInput: string
  discoveredPlanetIds: PlanetId[]
  hasRocketTrail: boolean
  onCollectCoin: () => void
  onCorrectAnswer: () => void
  onDiscoverPlanet: (planetId: PlanetId) => void
}

type LandingPhase = 'intro' | 'challenge' | 'complete'

export function SpaceMissionWorld({
  difficulty,
  mathTopicInput,
  discoveredPlanetIds,
  hasRocketTrail,
  onCollectCoin,
  onCorrectAnswer,
  onDiscoverPlanet,
}: SpaceMissionWorldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<SpaceMissionScene | null>(null)
  const initialDiscoveredPlanetsRef = useRef(discoveredPlanetIds)
  const callbacksRef = useRef({ onCollectCoin })
  const [indexOpen, setIndexOpen] = useState(false)
  const [activePlanetId, setActivePlanetId] = useState<PlanetId | null>(null)
  const [landingPhase, setLandingPhase] = useState<LandingPhase>('intro')
  const [completionMessage, setCompletionMessage] = useState('')

  useEffect(() => {
    callbacksRef.current.onCollectCoin = onCollectCoin
  }, [onCollectCoin])

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const scene = new SpaceMissionScene({
      onCoinCollect: () => callbacksRef.current.onCollectCoin(),
      onPlanetReach: (planetId) => {
        setActivePlanetId(planetId)
        setLandingPhase('intro')
      },
      discoveredPlanetIds: initialDiscoveredPlanetsRef.current,
    })
    sceneRef.current = scene

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: 960,
      height: 620,
      pixelArt: true,
      backgroundColor: '#08122d',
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
    sceneRef.current?.updateDiscoveredPlanets(discoveredPlanetIds)
  }, [discoveredPlanetIds])

  useEffect(() => {
    sceneRef.current?.setInteractionPaused(indexOpen || Boolean(activePlanetId))
  }, [activePlanetId, indexOpen])

  const activePlanet = SPACE_PLANETS.find((planet) => planet.id === activePlanetId) ?? null
  const alreadyDiscovered = activePlanet
    ? discoveredPlanetIds.includes(activePlanet.id)
    : false

  function closeLanding() {
    setActivePlanetId(null)
    setLandingPhase('intro')
    setCompletionMessage('')
  }

  function handleChallengeComplete() {
    if (!activePlanet) {
      return
    }

    if (!alreadyDiscovered) {
      onDiscoverPlanet(activePlanet.id)
      setCompletionMessage('Planet saved to index.')
    } else {
      setCompletionMessage('Planet already saved to index.')
    }

    setLandingPhase('complete')
  }

  return (
    <section className="world-panel">
      <div className="world-hud">
        <button className="secondary-button" type="button" onClick={() => setIndexOpen(true)}>
          Index
        </button>
        <div className="world-hud-copy">
          <strong>Space Mission</strong>
          <span>
            Topic: {mathTopicInput.trim() || 'friendly arithmetic practice'} | Keys
            collected: {discoveredPlanetIds.length} / {SPACE_PLANETS.length}
          </span>
        </div>
      </div>
      <div ref={containerRef} className="phaser-host" />
      <aside className="world-note">
        Collect coins for the shop, fly with WASD, and land on the glowing planets.
      </aside>

      {indexOpen ? (
        <PlanetIndexPanel
          discoveredPlanetIds={discoveredPlanetIds}
          onClose={() => setIndexOpen(false)}
        />
      ) : null}

      {activePlanet && landingPhase === 'intro' ? (
        <PlanetLandingPanel
          planet={activePlanet}
          alreadyDiscovered={alreadyDiscovered}
          hasRocketTrail={hasRocketTrail}
          onBeginChallenge={() => setLandingPhase('challenge')}
          onReturnToSpace={closeLanding}
        />
      ) : null}

      {activePlanet && landingPhase === 'challenge' ? (
        <MathChallengePanel
          title={`Save ${activePlanet.name}`}
          intro="Solve enough questions to earn this planet key."
          topicInput={mathTopicInput}
          difficulty={difficulty}
          requiredCorrectAnswers={
            DIFFICULTY_CONFIG[difficulty].correctAnswersToSavePlanet
          }
          onCorrectAnswer={onCorrectAnswer}
          onComplete={handleChallengeComplete}
          onCancel={closeLanding}
        />
      ) : null}

      {activePlanet && landingPhase === 'complete' ? (
        <div className="landing-overlay">
          <article className="completion-card">
            <div className="completion-key" />
            <h2>{completionMessage}</h2>
            <p>Return to space and keep exploring the star map.</p>
            <button className="primary-button" type="button" onClick={closeLanding}>
              Return to Space
            </button>
          </article>
        </div>
      ) : null}
    </section>
  )
}
