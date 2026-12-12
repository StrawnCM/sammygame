import type { GameSettings } from '../../lib/types/game'
import { Modal } from '../../ui/Modal'

interface SettingsModalProps {
  settings: GameSettings
  onUpdate: (settings: Partial<GameSettings>) => void
  onResetProgress: () => void
  onClose: () => void
}

export function SettingsModal({
  settings,
  onUpdate,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  return (
    <Modal title="Settings" eyebrow="Comfort and Controls" onClose={onClose}>
      <div className="settings-grid">
        <label className="toggle-row">
          <span>Sound</span>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(event) =>
              onUpdate({ soundEnabled: event.target.checked })
            }
          />
        </label>
        <label className="toggle-row">
          <span>Music</span>
          <input
            type="checkbox"
            checked={settings.musicEnabled}
            onChange={(event) =>
              onUpdate({ musicEnabled: event.target.checked })
            }
          />
        </label>
        <label className="field-label" htmlFor="text-size">
          Text size
        </label>
        <select
          id="text-size"
          className="select-input"
          value={settings.textSize}
          onChange={(event) =>
            onUpdate({
              textSize:
                event.target.value === 'large' ? 'large' : 'comfortable',
            })
          }
        >
          <option value="comfortable">Comfortable</option>
          <option value="large">Large</option>
        </select>
        <label className="toggle-row">
          <span>Show controls help</span>
          <input
            type="checkbox"
            checked={settings.showControlsHelp}
            onChange={(event) =>
              onUpdate({ showControlsHelp: event.target.checked })
            }
          />
        </label>
        <div className="controls-card">
          <strong>Controls</strong>
          <p>WASD moves in every world. Space attacks in Medieval End. W jumps in Parkour.</p>
        </div>
        <button
          className="danger-button"
          type="button"
          onClick={onResetProgress}
        >
          Reset Progress
        </button>
      </div>
    </Modal>
  )
}
