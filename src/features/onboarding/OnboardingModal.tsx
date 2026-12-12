import { useState } from 'react'
import { STARTER_AVATARS } from '../../lib/config/game-config'
import type { AvatarId } from '../../lib/types/game'
import { validateUsername } from '../../lib/validation/username'
import { AvatarPortrait } from '../avatar/AvatarPortrait'
import { Modal } from '../../ui/Modal'

interface OnboardingModalProps {
  initialUsername: string
  initialAvatarId: AvatarId
  reason: 'first-visit' | 'shop-gate' | 'profile'
  onComplete: (username: string, avatarId: AvatarId) => void
}

export function OnboardingModal({
  initialUsername,
  initialAvatarId,
  reason,
  onComplete,
}: OnboardingModalProps) {
  const [username, setUsername] = useState(initialUsername)
  const [selectedAvatarId, setSelectedAvatarId] = useState(initialAvatarId)
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextError = validateUsername(username)

    if (nextError) {
      setError(nextError)
      return
    }

    onComplete(username.trim(), selectedAvatarId)
  }

  return (
    <Modal
      title={
        reason === 'profile' ? 'Update Your Hero' : "Welcome to Sammy's Game"
      }
      eyebrow={
        reason === 'shop-gate'
          ? 'Username Required'
          : reason === 'profile'
            ? 'Avatar and Username'
            : 'First Adventure'
      }
      canClose={false}
      width="wide"
    >
      <form className="onboarding-layout" onSubmit={handleSubmit}>
        <div className="onboarding-copy">
          <p className="lead-copy">
            {reason === 'profile'
              ? 'Choose the avatar you want to display in the shell and update your player name.'
              : 'Pick a starter hero, choose a username, and we will save your progress right in this browser.'}
          </p>
          <label className="field-label" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className={`text-input${error ? ' text-input-error' : ''}`}
            value={username}
            onChange={(event) => {
              setUsername(event.target.value)
              if (error) {
                setError(null)
              }
            }}
            placeholder="sammy_star"
            autoFocus
          />
          <p className={`field-help${error ? ' field-help-error' : ''}`}>
            {error ?? 'Letters, numbers, and underscores only.'}
          </p>
        </div>
        <div className="avatar-grid">
          {STARTER_AVATARS.map((avatar) => (
            <button
              key={avatar.id}
              className={`avatar-option${
                avatar.id === selectedAvatarId ? ' avatar-option-selected' : ''
              }`}
              type="button"
              onClick={() => setSelectedAvatarId(avatar.id)}
            >
              <AvatarPortrait avatar={avatar} />
              <strong>{avatar.label}</strong>
              <span>{avatar.role}</span>
              <small>{avatar.description}</small>
            </button>
          ))}
        </div>
        <div className="modal-actions">
          <button className="primary-button" type="submit">
            Start Adventure
          </button>
        </div>
      </form>
    </Modal>
  )
}
