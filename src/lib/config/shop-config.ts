import type { InventoryItem } from '../types/game'

export const SHOP_ITEMS: InventoryItem[] = [
  {
    id: 'bronze-sword',
    name: 'Bronze Sword',
    category: 'sword',
    price: 0,
    description: 'Starter sword for Medieval End. Deals 1 damage.',
    ownedByDefault: true,
    equippable: true,
    effectValue: 1,
  },
  {
    id: 'diamond-sword',
    name: 'Diamond Sword',
    category: 'sword',
    price: 150,
    description: 'Sparkly upgrade that cuts through enemies faster.',
    equippable: true,
    effectValue: 3,
  },
  {
    id: 'springy-shoes',
    name: 'Springy Shoes',
    category: 'shoes',
    price: 90,
    description: 'Adds extra jump height in Parkour Ice Cream.',
    equippable: true,
    effectValue: 48,
  },
  {
    id: 'star-cape',
    name: 'Star Cape',
    category: 'avatar',
    price: 60,
    description: 'A twinkly cape cosmetic for your avatar card.',
    equippable: true,
  },
  {
    id: 'comet-visor',
    name: 'Comet Visor',
    category: 'avatar',
    price: 75,
    description: 'A bright visor cosmetic with a pixel-arcade shine.',
    equippable: true,
  },
  {
    id: 'glow-trail',
    name: 'Glow Trail',
    category: 'rocket',
    price: 80,
    description: 'Adds extra sparkle to your space launch moments.',
    equippable: true,
  },
]

export const DEFAULT_PURCHASED_ITEM_IDS = SHOP_ITEMS.filter(
  (item) => item.ownedByDefault,
).map((item) => item.id)

export const DEFAULT_EQUIPPED_ITEM_IDS = ['bronze-sword']
