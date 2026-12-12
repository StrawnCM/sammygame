import { SHOP_ITEMS } from '../../lib/config/shop-config'
import type { InventoryItem } from '../../lib/types/game'
import { Modal } from '../../ui/Modal'

interface ShopModalProps {
  coinBalance: number
  purchasedItemIds: string[]
  equippedItemIds: string[]
  onPurchase: (itemId: string) => boolean
  onEquip: (itemId: string) => void
  onClose: () => void
}

const categoryLabels: Record<InventoryItem['category'], string> = {
  avatar: 'Avatar Items',
  sword: 'Swords',
  shoes: 'Shoes',
  rocket: 'Rocket Styles',
}

export function ShopModal({
  coinBalance,
  purchasedItemIds,
  equippedItemIds,
  onPurchase,
  onEquip,
  onClose,
}: ShopModalProps) {
  const groupedItems = SHOP_ITEMS.reduce<Record<string, InventoryItem[]>>(
    (groups, item) => {
      groups[item.category] = groups[item.category] ?? []
      groups[item.category].push(item)
      return groups
    },
    {},
  )

  return (
    <Modal title="Shop" eyebrow="Progression Basics" onClose={onClose} width="wide">
      <div className="shop-balance">Coins available: {coinBalance}</div>
      <div className="shop-sections">
        {Object.entries(groupedItems).map(([category, items]) => (
          <section key={category} className="shop-section">
            <h3>{categoryLabels[category as InventoryItem['category']]}</h3>
            <div className="shop-grid">
              {items.map((item) => {
                const isOwned = purchasedItemIds.includes(item.id)
                const isEquipped = equippedItemIds.includes(item.id)

                return (
                  <article key={item.id} className="shop-card">
                    <div>
                      <div className="shop-item-header">
                        <strong>{item.name}</strong>
                        <span>{item.price} coins</span>
                      </div>
                      <p>{item.description}</p>
                    </div>
                    <div className="shop-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={isOwned || coinBalance < item.price}
                        onClick={() => onPurchase(item.id)}
                      >
                        {isOwned ? 'Owned' : `Buy ${item.price}`}
                      </button>
                      {item.equippable ? (
                        <button
                          className="ghost-button"
                          type="button"
                          disabled={!isOwned || isEquipped}
                          onClick={() => onEquip(item.id)}
                        >
                          {isEquipped ? 'Equipped' : 'Equip'}
                        </button>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  )
}
