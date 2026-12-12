import { SPACE_PLANETS } from '../../../lib/config/game-config'
import type { PlanetId } from '../../../lib/types/game'
import { Modal } from '../../../ui/Modal'

interface PlanetIndexPanelProps {
  discoveredPlanetIds: PlanetId[]
  onClose: () => void
}

export function PlanetIndexPanel({
  discoveredPlanetIds,
  onClose,
}: PlanetIndexPanelProps) {
  return (
    <Modal title="Index" eyebrow="Saved Worlds" onClose={onClose}>
      <div className="planet-index-grid">
        {SPACE_PLANETS.map((planet) => {
          const discovered = discoveredPlanetIds.includes(planet.id)

          return (
            <article key={planet.id} className="planet-index-card">
              <div
                className="planet-index-orb"
                style={{
                  background: discovered
                    ? `radial-gradient(circle at 35% 30%, ${planet.accent}, ${planet.color})`
                    : 'radial-gradient(circle at 35% 30%, #171717, #000000)',
                }}
              >
                <span className="planet-index-ring" />
              </div>
              <strong>{planet.name}</strong>
              <p>{discovered ? planet.description : 'Undiscovered silhouette'}</p>
            </article>
          )
        })}
      </div>
      <p className="planet-index-progress">
        Keys Collected: {discoveredPlanetIds.length} / {SPACE_PLANETS.length}
      </p>
    </Modal>
  )
}
