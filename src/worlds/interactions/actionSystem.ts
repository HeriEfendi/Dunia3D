export type InventoryItemId =
  | 'feed'
  | 'bread'
  | 'milk'
  | 'egg'
  | 'wool'
  | 'fish'
  | 'flower'
  | 'crate'
  | 'rice'
  | 'corn'

export type CompanionCommand = 'follow' | 'stay' | 'sit'

export type MissionKind =
  | 'feed_animals'
  | 'harvest_goods'
  | 'greet_npc'
  | 'photo_npc'
  | 'groom_animals'
  | 'show_pet'
  | 'catch_fish'
  | 'deliver_crate'

export interface SocialMission {
  id: string
  kind: MissionKind
  label: string
  giver: string
  target: number
  progress: number
  rewardCoins: number
  rewardXp: number
  done: boolean
}

export interface SocialState {
  coins: number
  xp: number
  level: number
  inventory: Record<InventoryItemId, number>
  ownedItems: string[]
  npcAffinity: Record<string, number>
  animalNames: Record<string, string>
  activeMission: SocialMission | null
  completedMissions: number
  companionCommand: CompanionCommand
}

export interface ShopItemDef {
  id: string
  label: string
  emoji: string
  mode: 'buy' | 'sell'
  itemId?: InventoryItemId
  unlockId?: string
  qty: number
  price: number
}

export const ITEM_LABELS: Record<InventoryItemId, { label: string; emoji: string }> = {
  feed: { label: 'Pakan', emoji: '🌾' },
  bread: { label: 'Roti', emoji: '🍞' },
  milk: { label: 'Susu', emoji: '🥛' },
  egg: { label: 'Telur', emoji: '🥚' },
  wool: { label: 'Wol', emoji: '🧶' },
  fish: { label: 'Ikan', emoji: '🐟' },
  flower: { label: 'Bunga', emoji: '🌼' },
  crate: { label: 'Peti Sayur', emoji: '🧺' },
  rice: { label: 'Padi', emoji: '🌾' },
  corn: { label: 'Jagung', emoji: '🌽' },
}

export const SHOP_CATALOG: ShopItemDef[] = [
  { id: 'buy_feed', label: 'Pakan ×5', emoji: '🌾', mode: 'buy', itemId: 'feed', qty: 5, price: 15 },
  { id: 'buy_bread', label: 'Roti ×5', emoji: '🍞', mode: 'buy', itemId: 'bread', qty: 5, price: 12 },
  { id: 'buy_flower', label: 'Bunga ×3', emoji: '🌼', mode: 'buy', itemId: 'flower', qty: 3, price: 18 },
  { id: 'buy_crate', label: 'Peti Sayur', emoji: '🧺', mode: 'buy', itemId: 'crate', qty: 1, price: 10 },
  { id: 'unlock_gold_feed', label: 'Pakan Emas', emoji: '✨', mode: 'buy', unlockId: 'golden_feed', qty: 1, price: 65 },
  { id: 'sell_milk', label: 'Susu', emoji: '🥛', mode: 'sell', itemId: 'milk', qty: 1, price: 18 },
  { id: 'sell_egg', label: 'Telur', emoji: '🥚', mode: 'sell', itemId: 'egg', qty: 1, price: 10 },
  { id: 'sell_wool', label: 'Wol', emoji: '🧶', mode: 'sell', itemId: 'wool', qty: 1, price: 22 },
  { id: 'sell_fish', label: 'Ikan', emoji: '🐟', mode: 'sell', itemId: 'fish', qty: 1, price: 20 },
  { id: 'sell_rice', label: 'Padi', emoji: '🌾', mode: 'sell', itemId: 'rice', qty: 1, price: 14 },
  { id: 'sell_corn', label: 'Jagung', emoji: '🌽', mode: 'sell', itemId: 'corn', qty: 1, price: 16 },
  { id: 'sell_crate', label: 'Peti (Pasar)', emoji: '🧺', mode: 'sell', itemId: 'crate', qty: 1, price: 28 },
]

const MISSION_TEMPLATES: Array<Omit<SocialMission, 'id' | 'giver' | 'progress' | 'done'>> = [
  { kind: 'feed_animals', label: 'Beri makan 3 hewan', target: 3, rewardCoins: 35, rewardXp: 25 },
  { kind: 'harvest_goods', label: 'Panen 2 hasil ternak', target: 2, rewardCoins: 40, rewardXp: 30 },
  { kind: 'greet_npc', label: 'Tos/sapa 2 warga', target: 2, rewardCoins: 28, rewardXp: 20 },
  { kind: 'groom_animals', label: 'Sikat 2 hewan', target: 2, rewardCoins: 32, rewardXp: 24 },
  { kind: 'photo_npc', label: 'Minta pose 1 warga', target: 1, rewardCoins: 25, rewardXp: 20 },
  { kind: 'show_pet', label: 'Pamer hewan ke warga', target: 1, rewardCoins: 30, rewardXp: 24 },
  { kind: 'catch_fish', label: 'Pancing 1 ikan di kolam', target: 1, rewardCoins: 36, rewardXp: 28 },
  { kind: 'deliver_crate', label: 'Antar peti sayur ke Pasar', target: 1, rewardCoins: 48, rewardXp: 35 },
]

const STORAGE_KEY = 'dunia3d.social.v1'

export function createDefaultSocialState(): SocialState {
  return {
    coins: 40,
    xp: 0,
    level: 1,
    inventory: {
      feed: 10,
      bread: 8,
      milk: 1,
      egg: 2,
      wool: 0,
      fish: 0,
      flower: 5,
      crate: 1,
      rice: 0,
      corn: 0,
    },
    ownedItems: [],
    npcAffinity: {},
    animalNames: {},
    activeMission: null,
    completedMissions: 0,
    companionCommand: 'follow',
  }
}

export function loadSocialState(): SocialState {
  const base = createDefaultSocialState()
  if (typeof window === 'undefined' || !window.localStorage) return base
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<SocialState>
    if (typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)) base.coins = Math.max(0, Math.floor(parsed.coins))
    if (typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)) base.xp = Math.max(0, Math.floor(parsed.xp))
    if (typeof parsed.level === 'number' && Number.isFinite(parsed.level)) base.level = Math.max(1, Math.floor(parsed.level))
    if (parsed.inventory && typeof parsed.inventory === 'object') {
      for (const k of Object.keys(base.inventory) as InventoryItemId[]) {
        const v = Number((parsed.inventory as Record<string, unknown>)[k])
        if (Number.isFinite(v) && v >= 0) base.inventory[k] = Math.floor(v)
      }
    }
    if (Array.isArray(parsed.ownedItems)) base.ownedItems = parsed.ownedItems.filter((x): x is string => typeof x === 'string')
    if (parsed.npcAffinity && typeof parsed.npcAffinity === 'object') base.npcAffinity = { ...parsed.npcAffinity }
    if (parsed.animalNames && typeof parsed.animalNames === 'object') base.animalNames = { ...parsed.animalNames }
    if (parsed.activeMission && typeof parsed.activeMission === 'object') base.activeMission = parsed.activeMission
    if (typeof parsed.completedMissions === 'number') base.completedMissions = Math.max(0, Math.floor(parsed.completedMissions))
    if (parsed.companionCommand === 'follow' || parsed.companionCommand === 'stay' || parsed.companionCommand === 'sit') {
      base.companionCommand = parsed.companionCommand
    }
  } catch { /* ignore corrupted storage */ }
  return base
}

export function saveSocialState(state: SocialState): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch { /* ignore storage quota errors */ }
}

export function xpNeededForLevel(level: number): number {
  return 60 + (level - 1) * 35
}

export function addSocialXp(state: SocialState, amount: number): boolean {
  state.xp += Math.max(0, Math.floor(amount))
  let leveledUp = false
  while (state.xp >= xpNeededForLevel(state.level)) {
    state.xp -= xpNeededForLevel(state.level)
    state.level++
    leveledUp = true
  }
  return leveledUp
}

export function pickNextMission(state: SocialState, giver: string): SocialMission {
  const tpl = MISSION_TEMPLATES[state.completedMissions % MISSION_TEMPLATES.length]!
  return {
    ...tpl,
    id: `m-${state.completedMissions + 1}-${tpl.kind}`,
    giver,
    progress: 0,
    done: false,
  }
}

export function progressMission(state: SocialState, kind: MissionKind, amount = 1): boolean {
  const m = state.activeMission
  if (!m || m.done || m.kind !== kind) return false
  m.progress = Math.min(m.target, m.progress + amount)
  if (m.progress >= m.target) {
    m.done = true
    return true
  }
  return false
}

export function pickGiftFromInventory(state: SocialState): InventoryItemId | null {
  const order: InventoryItemId[] = ['flower', 'milk', 'egg', 'wool', 'fish', 'corn', 'rice', 'bread']
  for (const id of order) {
    if (state.inventory[id] > 0) return id
  }
  return null
}

export function getNpcFavoriteBonus(npcName: string, item: InventoryItemId): number {
  const lower = npcName.toLowerCase()
  if (item === 'flower' && (lower.includes('ani') || lower.includes('sari') || lower.includes('rina') || lower.includes('maya'))) return 20
  if ((item === 'milk' || item === 'egg') && (lower.includes('budi') || lower.includes('tani') || lower.includes('eko'))) return 18
  if (item === 'fish' && (lower.includes('dani') || lower.includes('riko'))) return 20
  return 12
}
