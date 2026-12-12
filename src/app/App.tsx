import { useState } from 'react'
import { AvatarPortrait } from '../features/avatar/AvatarPortrait'
import { OnboardingModal } from '../features/onboarding/OnboardingModal'
import { QuestsModal } from '../features/quests/QuestsModal'
import { ShopModal } from '../features/shop/ShopModal'
import { MedievalEndWorld } from '../features/worlds/medieval/MedievalEndWorld'
import { ParkourIceCreamWorld } from '../features/worlds/parkour/ParkourIceCreamWorld'
import { SpaceMissionWorld } from '../features/worlds/space/SpaceMissionWorld'
import { STARTER_AVATARS, WORLD_OPTIONS } from '../lib/config/game-config'
import { SHOP_ITEMS } from '../lib/config/shop-config'
import type { Difficulty, WorldId } from '../lib/types/game'
import { PanelButton } from '../ui/PanelButton'
import { SectionCard } from '../ui/SectionCard'
import { SettingsModal } from './layout/SettingsModal'
import { MainMenuBackground } from './layout/MainMenuBackground'
import { useGameStore } from './store/game-store'

type OverlayName = 'settings' | 'quests' | 'shop' | null
type OnboardingReason = 'first-visit' | 'shop-gate' | 'profile' | null

const nextDifficultyMap: Record<Difficulty, Difficulty> = {
  easy: 'medium',
  medium: 'hard',
  hard: 'easy',
}

export function App() {
  const { state, actions } = useGameStore()
  const hasUsername = state.playerProfile.username.trim().length > 0
  const [overlay, setOverlay] = useState<OverlayName>(null)
  const [onboardingReason, setOnboardingReason] = useState<OnboardingReason>(
    hasUsername ? null : 'first-visit',
  )
  const activeOnboardingReason =
    onboardingReason ?? (!hasUsername ? 'first-visit' : null)

  const selectedAvatar =
    STARTER_AVATARS.find(
      (avatar) => avatar.id === state.playerProfile.selectedAvatarId,
    ) ?? STARTER_AVATARS[0]
  const selectedWorld = state.playerProfile.lastSelectedWorld
  const equippedItemIds = state.playerProfile.equippedItemIds
  const weaponDamage =
    SHOP_ITEMS.find(
      (item) => item.category === 'sword' && equippedItemIds.includes(item.id),
    )?.effectValue ?? 1
  const jumpBoost =
    SHOP_ITEMS.find(
      (item) => item.category === 'shoes' && equippedItemIds.includes(item.id),
    )?.effectValue ?? 0
  const hasRocketTrail = equippedItemIds.includes('glow-trail')

  function openPanel(panel: Exclude<OverlayName, null>) {
    if (panel === 'shop' && !hasUsername) {
      setOnboardingReason('shop-gate')
      return
    }

    setOverlay(panel)
  }

  function renderWorld() {
    if (selectedWorld === 'medieval') {
      return (
        <MedievalEndWorld
          difficulty={state.playerProfile.difficulty}
          mathTopicInput={state.playerProfile.mathTopicInput}
          weaponDamage={weaponDamage}
          onCorrectAnswer={() => actions.recordCorrectAnswer(5)}
          onEnemyDefeated={() => actions.recordEnemyDefeat(0)}
          onTenEnemyRunComplete={() => actions.addCoins(100)}
        />
      )
    }

    if (selectedWorld === 'parkour') {
      return (
        <ParkourIceCreamWorld
          difficulty={state.playerProfile.difficulty}
          mathTopicInput={state.playerProfile.mathTopicInput}
          jumpBoost={jumpBoost}
          onCollectCoin={() => actions.addCoins(1)}
          onCorrectAnswer={() => actions.recordCorrectAnswer(5)}
          onCompleteRun={() => actions.recordParkourRun(60)}
        />
      )
    }

    return (
      <SpaceMissionWorld
        difficulty={state.playerProfile.difficulty}
        mathTopicInput={state.playerProfile.mathTopicInput}
        discoveredPlanetIds={state.progress.discoveredPlanetIds}
        hasRocketTrail={hasRocketTrail}
        onCollectCoin={() => actions.addCoins(1)}
        onCorrectAnswer={() => actions.recordCorrectAnswer(5)}
        onDiscoverPlanet={(planetId) => actions.discoverPlanet(planetId)}
      />
    )
  }

  return (
    <div className={`app-shell text-size-${state.settings.textSize}`}>
      <MainMenuBackground />
      <div className="app-layout">
        <aside className="side-panel">
          <SectionCard title="Avatar" className="avatar-card">
            <button
              className="avatar-summary-button"
              type="button"
              onClick={() => setOnboardingReason('profile')}
            >
              <AvatarPortrait
                avatar={selectedAvatar}
                equippedItemIds={state.playerProfile.equippedItemIds}
              />
              <div className="avatar-summary-copy">
                <strong>{selectedAvatar.label}</strong>
                <span>{state.playerProfile.username || 'Pick your username'}</span>
              </div>
            </button>
          </SectionCard>
          <div className="panel-stack">
            <PanelButton
              label="Avatar"
              detail={selectedAvatar.label}
              onClick={() => setOnboardingReason('profile')}
            />
            <PanelButton
              label="Settings"
              detail="Sound, music, text"
              active={overlay === 'settings'}
              onClick={() => openPanel('settings')}
            />
            <PanelButton
              label="Dif."
              detail={state.playerProfile.difficulty}
              onClick={() =>
                actions.setDifficulty(nextDifficultyMap[state.playerProfile.difficulty])
              }
            />
            <PanelButton
              label="Quests"
              detail={`${state.quests.filter((quest) => quest.completed).length} ready`}
              active={overlay === 'quests'}
              onClick={() => openPanel('quests')}
            />
            <PanelButton
              label="Shop"
              detail="Cosmetics and gear"
              active={overlay === 'shop'}
              onClick={() => openPanel('shop')}
            />
          </div>
        </aside>

        <main className="main-column">
          <header className="app-header">
            <div className="title-block">
              <p className="title-kicker">Retro pixel-art math adventure</p>
              <h1>Sammy&apos;s Game</h1>
            </div>
            <div className="coin-counter" aria-label="Coin counter">
              <span className="coin-icon" />
              <strong>{state.playerProfile.coinBalance}</strong>
            </div>
          </header>

          <section className="top-controls">
            <label className="field-stack">
              <span>World</span>
              <select
                className="select-input"
                value={selectedWorld}
                onChange={(event) =>
                  actions.setWorld(event.target.value as WorldId)
                }
              >
                {WORLD_OPTIONS.map((world) => (
                  <option key={world.id} value={world.id}>
                    {world.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-stack field-stack-wide">
              <span>Math topic</span>
              <input
                className="text-input"
                value={state.playerProfile.mathTopicInput}
                onChange={(event) => actions.setMathTopic(event.target.value)}
                placeholder="decimals, adding tenths and hundredths together"
              />
            </label>
          </section>

          <section className="dashboard-row">
            <SectionCard className="dashboard-card">
              <strong>Player</strong>
              <span>{state.playerProfile.username || 'No username yet'}</span>
            </SectionCard>
            <SectionCard className="dashboard-card">
              <strong>Difficulty</strong>
              <span>{state.playerProfile.difficulty}</span>
            </SectionCard>
            <SectionCard className="dashboard-card">
              <strong>Planet Keys</strong>
              <span>{state.progress.discoveredPlanetIds.length} / 5</span>
            </SectionCard>
          </section>

          {renderWorld()}
        </main>
      </div>

      {overlay === 'settings' ? (
        <SettingsModal
          settings={state.settings}
          onUpdate={actions.updateSettings}
          onResetProgress={() => actions.resetProgress()}
          onClose={() => setOverlay(null)}
        />
      ) : null}

      {overlay === 'quests' ? (
        <QuestsModal
          quests={state.quests}
          onClaimReward={(questId) => actions.claimQuestReward(questId)}
          onClose={() => setOverlay(null)}
        />
      ) : null}

      {overlay === 'shop' ? (
        <ShopModal
          coinBalance={state.playerProfile.coinBalance}
          purchasedItemIds={state.playerProfile.purchasedItemIds}
          equippedItemIds={state.playerProfile.equippedItemIds}
          onPurchase={actions.purchaseItem}
          onEquip={actions.equipItem}
          onClose={() => setOverlay(null)}
        />
      ) : null}

      {activeOnboardingReason ? (
        <OnboardingModal
          initialUsername={state.playerProfile.username}
          initialAvatarId={state.playerProfile.selectedAvatarId}
          reason={activeOnboardingReason}
          onComplete={(username, avatarId) => {
            actions.completeOnboarding(username, avatarId)
            setOnboardingReason(null)
          }}
        />
      ) : null}
    </div>
  )
}
