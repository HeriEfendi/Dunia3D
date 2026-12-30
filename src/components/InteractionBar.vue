<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import {
  ITEM_LABELS,
  SHOP_CATALOG,
  type CompanionCommand,
  type InventoryItemId,
  type ShopItemDef,
  type SocialState,
} from '../worlds/interactions'
import type { NearbyInteractionTarget } from '../engine/WorldRuntime'

interface ActionBtn {
  key: string
  label: string
  active?: boolean
  primary?: boolean
  warn?: boolean
  run: () => void
}

const MAX_VISIBLE = 6

export default defineComponent({
  name: 'InteractionBar',
  props: {
    target: {
      type: Object as PropType<NearbyInteractionTarget | null>,
      default: null,
    },
    social: {
      type: Object as PropType<SocialState>,
      required: true,
    },
    followingNpcName: {
      type: String as PropType<string | null>,
      default: null,
    },
    carriedAnimalLabel: {
      type: String as PropType<string | null>,
      default: null,
    },
    nearWater: {
      type: Boolean,
      default: false,
    },
    hasCompanion: {
      type: Boolean,
      default: false,
    },
    fishingActive: {
      type: Boolean,
      default: false,
    },
    visible: {
      type: Boolean,
      default: true,
    },
    open: {
      type: Boolean,
      default: false,
    },
    isMountedVehicle: {
      type: Boolean,
      default: false,
    },
  },
  emits: [
    'close',
    'npc-action',
    'animal-action',
    'whistle',
    'toss-bread',
    'fish',
    'companion-cmd',
    'companion-jump',
    'shop-trade',
    'mission-action',
    'rename-animal',
    'drop-animal',
    'honk',
    'wash-vehicle',
    'campfire',
    'shake-tree',
    'harvest-crop',
  ],
  data() {
    return {
      shopOpen: false,
      moreOpen: false,
      renameOpen: false,
      renameDraft: '',
      shopItems: SHOP_CATALOG,
      itemLabels: ITEM_LABELS,
    }
  },
  computed: {
    npcAffinity(): number {
      if (!this.target || this.target.kind !== 'npc') return 0
      return this.social.npcAffinity[this.target.label] ?? 0
    },
    isFollowingTarget(): boolean {
      return Boolean(this.target && this.target.kind === 'npc' && this.followingNpcName === this.target.label)
    },
    canCarry(): boolean {
      const sp = this.target?.speciesKey ?? ''
      return ['chicken', 'rooster', 'chick', 'rabbit', 'cat', 'duck', 'goose'].includes(sp)
    },
    harvestLabel(): string | null {
      const sp = this.target?.speciesKey ?? ''
      if (sp === 'cow') return 'Perah'
      if (sp === 'chicken' || sp === 'rooster') return 'Telur'
      if (sp === 'sheep') return 'Wol'
      return null
    },
    giftCount(): number {
      const order: InventoryItemId[] = ['flower', 'milk', 'egg', 'wool', 'fish', 'bread']
      return order.reduce((sum, id) => sum + (this.social.inventory[id] ?? 0), 0)
    },
    allActions(): ActionBtn[] {
      if (this.target?.kind === 'npc') {
        const list: ActionBtn[] = [
          { key: 'highfive', label: '🙌 Tos', primary: true, run: () => this.$emit('npc-action', 'highfive') },
          { key: 'hug', label: '🤗 Peluk', run: () => this.$emit('npc-action', 'hug') },
        ]
        if (this.carriedAnimalLabel || this.hasCompanion) {
          list.push({ key: 'show', label: '🐾 Pamer', run: () => this.$emit('npc-action', 'show_animal') })
        }
        list.push(
          { key: 'gift', label: `🎁 Hadiah ${this.giftCount}`, run: () => this.$emit('npc-action', 'gift') },
          {
            key: 'follow',
            label: this.isFollowingTarget ? '✋ Lepas' : '🚶 Ajak',
            active: this.isFollowingTarget,
            run: () => this.$emit('npc-action', 'follow'),
          },
          { key: 'pose', label: '📸 Pose', run: () => this.$emit('npc-action', 'pose') },
          { key: 'rps', label: '✊ Suit', run: () => this.$emit('npc-action', 'rps') },
          { key: 'sit', label: '🍵 Teh', run: () => this.$emit('npc-action', 'sit_together') },
          { key: 'help_feed', label: '🤝 Bantu', run: () => this.$emit('npc-action', 'help_feed') },
          { key: 'mission', label: this.social.activeMission?.done ? '🎁 Klaim Misi' : '📋 Misi', active: Boolean(this.social.activeMission?.done), run: () => this.$emit('mission-action') },
          {
            key: 'shop',
            label: `🪙 Toko`,
            active: this.shopOpen,
            run: () => {
              this.shopOpen = !this.shopOpen
              this.moreOpen = false
            },
          },
        )
        return list
      }

      if (this.target?.kind === 'animal') {
        const list: ActionBtn[] = [
          { key: 'pet', label: '❤ Elus', primary: true, run: () => this.$emit('animal-action', 'pet') },
        ]
        if (this.harvestLabel) {
          list.push({ key: 'harvest', label: `🧺 ${this.harvestLabel}`, run: () => this.$emit('animal-action', 'harvest') })
        }
        if (this.canCarry || this.carriedAnimalLabel) {
          list.push({
            key: 'carry',
            label: this.carriedAnimalLabel ? '⬇ Taruh' : '🤲 Gendong',
            warn: Boolean(this.carriedAnimalLabel),
            run: () => this.$emit('animal-action', 'carry'),
          })
        }
        list.push(
          { key: 'feed', label: `🌾 Makan ${(this.social.inventory.feed ?? 0) + (this.social.inventory.rice ?? 0) + (this.social.inventory.corn ?? 0)}`, run: () => this.$emit('animal-action', 'feed') },
          { key: 'groom', label: '🫧 Sikat', run: () => this.$emit('animal-action', 'groom') },
        )
        const sp = this.target?.speciesKey ?? ''
        if (['cow', 'buffalo', 'horse', 'sheep', 'goat', 'alpaca'].includes(sp)) {
          list.push({ key: 'water', label: '💧 Minum', run: () => this.$emit('animal-action', 'water') })
        }
        if (sp === 'dog' || sp === 'cat') {
          list.push(
            { key: 'ball', label: '🎾 Bola', run: () => this.$emit('animal-action', 'play_ball') },
            { key: 'tug', label: '🪢 Tali', run: () => this.$emit('animal-action', 'play_tug') },
          )
        }
        return list
      }

      // Default buttons when away from any direct NPC/animal target (minimal & prioritized)
      const list: ActionBtn[] = []
      if (this.carriedAnimalLabel) {
        list.push({ key: 'drop', label: `⬇ Taruh`, warn: true, run: () => this.$emit('drop-animal') })
      }
      if (this.followingNpcName) {
        list.push({ key: 'release', label: `✋ Lepas`, warn: true, run: () => this.$emit('npc-action', 'follow') })
      }
      if (this.nearWater) {
        list.push(
          { key: 'fish', label: this.fishingActive ? '🎣 Tarik...' : '🎣 Pancing', active: this.fishingActive, primary: true, run: () => this.$emit('fish') },
          { key: 'bread', label: `🍞 Roti ${this.social.inventory.bread}`, run: () => this.$emit('toss-bread') },
        )
      }
      list.push({ key: 'whistle', label: '🎵 Siul', run: () => this.$emit('whistle') })
      if (this.isMountedVehicle) {
        list.push({ key: 'honk', label: '📢 Klakson', primary: true, run: () => this.$emit('honk') })
      } else {
        list.push(
          { key: 'harvest_crop', label: '🌾 Panen', run: () => this.$emit('harvest-crop') },
          { key: 'wash', label: '🫧 Cuci', run: () => this.$emit('wash-vehicle') },
          { key: 'shake', label: '🌳 Guncang', run: () => this.$emit('shake-tree') },
          { key: 'campfire', label: '🔥 Api', run: () => this.$emit('campfire') },
        )
      }
      if (this.hasCompanion) {
        list.push(
          { key: 'ball', label: '🎾 Bola', run: () => this.$emit('animal-action', 'play_ball') },
          {
            key: 'pet_follow',
            label: 'Ikut',
            active: this.social.companionCommand === 'follow',
            run: () => this.$emit('companion-cmd', 'follow' as CompanionCommand),
          },
          {
            key: 'pet_stay',
            label: 'Tunggu',
            active: this.social.companionCommand === 'stay',
            run: () => this.$emit('companion-cmd', 'stay' as CompanionCommand),
          },
          {
            key: 'pet_sit',
            label: 'Duduk',
            active: this.social.companionCommand === 'sit',
            run: () => this.$emit('companion-cmd', 'sit' as CompanionCommand),
          },
          { key: 'pet_jump', label: '⬆ Lompat', run: () => this.$emit('companion-jump') },
        )
      }
      return list
    },
    hasOverflow(): boolean {
      return this.allActions.length > MAX_VISIBLE
    },
    primaryActions(): ActionBtn[] {
      return this.hasOverflow ? this.allActions.slice(0, MAX_VISIBLE - 1) : this.allActions
    },
    overflowActions(): ActionBtn[] {
      return this.hasOverflow ? this.allActions.slice(MAX_VISIBLE - 1) : []
    },
  },
  watch: {
    open(val: boolean) {
      if (!val) {
        this.shopOpen = false
        this.renameOpen = false
        this.moreOpen = false
      }
    },
    target() {
      this.renameOpen = false
      this.moreOpen = false
      if (!this.target || this.target.kind !== 'npc') this.shopOpen = false
    },
  },
  methods: {
    splitActionLabel(raw: string): { icon: string; text: string } {
      const idx = raw.indexOf(' ')
      if (idx > 0 && idx <= 4) {
        return { icon: raw.slice(0, idx), text: raw.slice(idx + 1) }
      }
      return { icon: '•', text: raw }
    },
    runAction(act: ActionBtn) {
      act.run()
    },
    runOverflow(act: ActionBtn) {
      act.run()
      if (act.key !== 'shop') this.moreOpen = false
    },
    openRename() {
      if (!this.target || this.target.kind !== 'animal') return
      this.renameDraft = this.target.label
      this.renameOpen = true
      this.moreOpen = false
    },
    submitRename() {
      const name = this.renameDraft.trim().slice(0, 18)
      if (!name || !this.target?.entityKey) {
        this.renameOpen = false
        return
      }
      this.$emit('rename-animal', this.target.entityKey, name)
      this.renameOpen = false
    },
    canTrade(item: ShopItemDef): boolean {
      if (item.mode === 'buy') {
        if (item.unlockId && this.social.ownedItems.includes(item.unlockId)) return false
        return this.social.coins >= item.price
      }
      if (!item.itemId) return false
      return (this.social.inventory[item.itemId] ?? 0) >= item.qty
    },
    isOwned(item: ShopItemDef): boolean {
      return Boolean(item.unlockId && this.social.ownedItems.includes(item.unlockId))
    },
  },
})
</script>

<template>
  <div v-if="visible" class="interact-hud" aria-label="Aksi Interaksi">
    <!-- Show mission pill only when ready to claim (tucked cleanly above corner orbs) -->
    <button
      v-if="social.activeMission?.done"
      type="button"
      class="mission-pill done"
      @click="$emit('mission-action')"
    >
      <span>🎁 {{ social.activeMission.label }}</span>
      <span class="mission-claim">Klaim +{{ social.activeMission.rewardCoins }}🪙</span>
    </button>

    <!-- Compact Shop / Barter popover -->
    <div v-if="open && shopOpen" class="shop-popover" role="dialog" aria-label="Toko dan Barter">
      <div class="shop-head">
        <span>🪙 {{ social.coins }} · Lv.{{ social.level }}</span>
        <button type="button" class="shop-close" @click="shopOpen = false">✕</button>
      </div>
      <div class="shop-grid">
        <button
          v-for="item in shopItems"
          :key="item.id"
          type="button"
          class="shop-btn"
          :class="[item.mode, { disabled: !canTrade(item) }]"
          :disabled="!canTrade(item)"
          @click="$emit('shop-trade', item)"
        >
          <span class="shop-item-label">{{ item.emoji }} {{ item.label }}</span>
          <small v-if="isOwned(item)">Dimiliki</small>
          <small v-else>{{ item.mode === 'buy' ? `Beli ${item.price}🪙` : `Jual +${item.price}🪙` }}</small>
        </button>
      </div>
    </div>

    <!-- Rename inline input -->
    <form v-if="open && renameOpen" class="rename-row" @submit.prevent="submitRename">
      <input
        v-model="renameDraft"
        type="text"
        maxlength="18"
        placeholder="Nama hewan..."
        aria-label="Nama hewan"
      />
      <button type="submit" class="rename-btn primary">Simpan</button>
      <button type="button" class="rename-btn" @click="renameOpen = false">Batal</button>
    </form>

    <!-- Corner translucent circular orb menu matching .touch-action-pad -->
    <div v-if="open" class="interact-strip" :class="{ npc: target?.kind === 'npc', animal: target?.kind === 'animal', minimal: !target }">
      <div class="strip-head">
        <div class="strip-title">
          <strong>{{ target ? target.label : 'Aksi Cepat' }}</strong>
          <span v-if="target?.kind === 'npc'" class="affinity-badge">❤ {{ npcAffinity }}</span>
        </div>
        <button type="button" class="strip-close" aria-label="Tutup menu aksi" @click="$emit('close')">✕</button>
      </div>
      <div class="orb-grid">
        <button
          v-for="act in allActions"
          :key="act.key"
          type="button"
          class="corner-orb"
          :class="{ active: act.active, primary: act.primary, warn: act.warn }"
          :title="act.label"
          @click="runAction(act)"
        >
          <span class="corner-orb-icon">{{ splitActionLabel(act.label).icon }}</span>
          <small>{{ splitActionLabel(act.label).text }}</small>
        </button>
        <button
          v-if="target?.kind === 'animal'"
          type="button"
          class="corner-orb"
          title="Ubah nama hewan"
          @click="openRename"
        >
          <span class="corner-orb-icon">✎</span>
          <small>Nama</small>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.interact-hud {
  position: absolute;
  right: max(14px, env(safe-area-inset-right));
  bottom: max(160px, calc(env(safe-area-inset-bottom) + 150px));
  z-index: 19;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  max-width: min(92vw, 290px);
  pointer-events: none;
}

.interact-hud > * {
  pointer-events: auto;
}

.mission-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(74, 222, 128, 0.65);
  background: rgba(20, 60, 38, 0.78);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #dcfce7;
  font-size: 11px;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
}

.mission-claim {
  font-weight: 800;
  color: #fde047;
}

.interact-strip {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 10px 10px;
  border-radius: 16px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  background: rgba(16, 24, 34, 0.42);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.36);
}

.strip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 2px;
}

.strip-title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #f4f8fc;
  font-size: 11.5px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}

.strip-close {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  font-size: 10px;
  cursor: pointer;
}

.affinity-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(244, 63, 94, 0.28);
  color: #fecdd3;
}

.orb-grid {
  display: grid;
  grid-template-columns: repeat(4, 54px);
  gap: 7px;
  justify-items: center;
}

.corner-orb {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.28);
  background: rgba(16, 24, 34, 0.28);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: #f4f8fc;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 2px;
  cursor: pointer;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.18);
  transition: transform 0.12s ease, border-color 0.16s ease, background 0.16s ease;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.corner-orb:hover {
  border-color: rgba(255, 255, 255, 0.55);
  background: rgba(255, 255, 255, 0.12);
}

.corner-orb:active {
  transform: scale(0.92);
}

.corner-orb-icon {
  font-size: 16px;
  line-height: 1.1;
}

.corner-orb small {
  font: 700 8.5px/1 'DM Sans', sans-serif;
  max-width: 48px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.corner-orb.primary {
  border-color: rgba(46, 204, 113, 0.68);
  background: rgba(24, 78, 50, 0.42);
  color: #dcffe9;
}

.corner-orb.active {
  border-color: rgba(241, 196, 15, 0.68);
  background: rgba(74, 56, 18, 0.42);
  color: #fde68a;
}

.corner-orb.warn {
  border-color: rgba(253, 186, 116, 0.68);
  background: rgba(124, 45, 18, 0.42);
  color: #fff2e0;
}

.shop-popover {
  width: min(92vw, 290px);
  padding: 10px;
  border-radius: 14px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  background: rgba(16, 24, 34, 0.72);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.44);
}

.shop-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  color: #fde68a;
  font-size: 12px;
  font-weight: 800;
}

.shop-close {
  border: 0;
  background: rgba(255, 255, 255, 0.12);
  color: #e2e8f0;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  cursor: pointer;
}

.shop-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.shop-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 6px 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(30, 41, 59, 0.65);
  color: #f1f5f9;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.shop-btn.sell {
  border-color: rgba(74, 222, 128, 0.4);
}

.shop-btn.buy {
  border-color: rgba(56, 189, 248, 0.4);
}

.shop-btn.disabled,
.shop-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.shop-btn small {
  font-size: 10px;
  opacity: 0.8;
}

.rename-row {
  display: flex;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  background: rgba(16, 24, 34, 0.72);
  backdrop-filter: blur(14px);
}

.rename-row input {
  width: 130px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(30, 41, 59, 0.75);
  color: #f8fafc;
  font-size: 11.5px;
}

.rename-btn {
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(30, 41, 59, 0.8);
  color: #f1f5f9;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.rename-btn.primary {
  border-color: rgba(74, 222, 128, 0.55);
  background: rgba(24, 78, 50, 0.65);
  color: #dcfce7;
}

@media (max-width: 680px) {
  .interact-hud {
    right: max(10px, env(safe-area-inset-right));
    bottom: max(154px, calc(env(safe-area-inset-bottom) + 146px));
  }
  .orb-grid {
    grid-template-columns: repeat(4, 48px);
    gap: 6px;
  }
  .corner-orb {
    width: 48px;
    height: 48px;
  }
}
</style>
