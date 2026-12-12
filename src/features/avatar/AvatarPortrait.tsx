import type { CSSProperties } from 'react'
import type { Avatar } from '../../lib/types/game'

interface AvatarPortraitProps {
  avatar: Avatar
  equippedItemIds?: string[]
  size?: 'small' | 'large'
}

export function AvatarPortrait({
  avatar,
  equippedItemIds = [],
  size = 'large',
}: AvatarPortraitProps) {
  const hasCape = equippedItemIds.includes('star-cape')
  const hasVisor = equippedItemIds.includes('comet-visor')

  return (
    <div
      className={`avatar-portrait avatar-${size}`}
      style={
        {
          '--avatar-primary': avatar.colors.primary,
          '--avatar-secondary': avatar.colors.secondary,
          '--avatar-accent': avatar.colors.accent,
        } as CSSProperties
      }
    >
      <div className="avatar-portrait-orbit" />
      <div className="avatar-portrait-body">
        <div className="avatar-portrait-eye avatar-portrait-eye-left" />
        <div className="avatar-portrait-eye avatar-portrait-eye-right" />
        <div className="avatar-portrait-smile" />
      </div>
      {hasCape ? <div className="avatar-portrait-cape" /> : null}
      {hasVisor ? <div className="avatar-portrait-visor" /> : null}
    </div>
  )
}
