import type { Quest } from '../../lib/types/game'
import { Modal } from '../../ui/Modal'

interface QuestsModalProps {
  quests: Quest[]
  onClaimReward: (questId: string) => void
  onClose: () => void
}

export function QuestsModal({
  quests,
  onClaimReward,
  onClose,
}: QuestsModalProps) {
  return (
    <Modal
      title="Quest Board"
      eyebrow="Side Challenges"
      onClose={onClose}
      width="wide"
    >
      <div className="quest-grid">
        {quests.map((quest) => (
          <article key={quest.id} className="quest-card">
            <div>
              <h3>{quest.title}</h3>
              <p>{quest.description}</p>
            </div>
            <div className="quest-footer">
              <span className="quest-progress">
                {quest.progress} / {quest.target}
              </span>
              <span className="quest-reward">{quest.reward} coins</span>
            </div>
            <button
              className="secondary-button"
              type="button"
              disabled={!quest.completed || quest.rewardClaimed}
              onClick={() => onClaimReward(quest.id)}
            >
              {quest.rewardClaimed
                ? 'Reward Claimed'
                : quest.completed
                  ? 'Claim Reward'
                  : 'In Progress'}
            </button>
          </article>
        ))}
      </div>
    </Modal>
  )
}
