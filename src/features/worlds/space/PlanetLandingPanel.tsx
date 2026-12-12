import type { Planet } from '../../../lib/types/game'

interface PlanetLandingPanelProps {
  planet: Planet
  alreadyDiscovered: boolean
  hasRocketTrail: boolean
  onBeginChallenge: () => void
  onReturnToSpace: () => void
}

export function PlanetLandingPanel({
  planet,
  alreadyDiscovered,
  hasRocketTrail,
  onBeginChallenge,
  onReturnToSpace,
}: PlanetLandingPanelProps) {
  return (
    <div className="landing-overlay">
      <article className="landing-card" style={{ background: planet.backdrop }}>
        <div className="landing-copy">
          <p className="landing-eyebrow">Planet Landing</p>
          <h2>{planet.name}</h2>
          <p>{planet.description}</p>
          <p>
            {alreadyDiscovered
              ? 'This planet is already in your index, but you can replay the math challenge for practice.'
              : 'Answer enough questions to earn this planet key and save it to your index.'}
          </p>
          <div className="landing-actions">
            <button className="primary-button" type="button" onClick={onBeginChallenge}>
              {alreadyDiscovered ? 'Practice Questions' : 'Begin Challenge'}
            </button>
            <button className="ghost-button" type="button" onClick={onReturnToSpace}>
              Return to Space
            </button>
          </div>
        </div>
        <div className="rocket-scene">
          <div className={`rocket-art${hasRocketTrail ? ' rocket-art-trail' : ''}`}>
            <span className="rocket-fin rocket-fin-left" />
            <span className="rocket-fin rocket-fin-right" />
            <span className="rocket-window" />
            <span className="rocket-flame" />
          </div>
        </div>
      </article>
    </div>
  )
}
