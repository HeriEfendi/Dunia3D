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
  },
  emits: [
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
          { key: 'sit', label: '🪑 Duduk', run: () => this.$emit('npc-action', 'sit_together') },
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
          { key: 'feed', label: `🌾 Makan ${this.social.inventory.feed}`, run: () => this.$emit('animal-action', 'feed') },
          { key: 'groom', label: '🫧 Sikat', run: () => this.$emit('animal-action', 'groom') },
          { key: 'ball', label: '🎾 Bola', run: () => this.$emit('animal-action', 'play_ball') },
        )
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
    target() {
      this.renameOpen = false
      this.moreOpen = false
      if (!this.target || this.target.kind !== 'npc') this.shopOpen = false
    },
  },
  methods: {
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
    <!-- Show mission pill only when ready to claim (keeps HUD clean) -->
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
    <div v-if="shopOpen" class="shop-popover" role="dialog" aria-label="Toko dan Barter">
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
    <form v-if="renameOpen" class="rename-row" @submit.prevent="submitRename">
      <input
        v-model="renameDraft"
        type="text"
        maxlength="18"
        placeholder="Nama hewan..."
        aria-label="Nama hewan"
      />
      <button type="submit" class="act-btn primary">Simpan</button>
      <button type="button" class="act-btn" @click="renameOpen = false">Batal</button>
    </form>

    <!-- Overflow popover (keeps main bar strictly <= 4 buttons) -->
    <div v-if="moreOpen && hasOverflow" class="more-popover" role="menu">
      <button
        v-for="act in overflowActions"
        :key="act.key"
        type="button"
        class="act-btn"
        :class="{ active: act.active, primary: act.primary, warn: act.warn }"
        @click="runOverflow(act)"
      >
        {{ act.label }}
      </button>
      <button
        v-if="target?.kind === 'animal'"
        type="button"
        class="act-btn"
        @click="openRename"
      >
        ✎ Nama
      </button>
    </div>

    <!-- Unified compact bar: max 1 primary + 5 small buttons (prioritizes nearby object) -->
    <div class="interact-strip" :class="{ npc: target?.kind === 'npc', animal: target?.kind === 'animal', minimal: !target }">
      <div v-if="target" class="strip-title">
        <strong>{{ target.label }}</strong>
        <span v-if="target.kind === 'npc'" class="affinity-badge">❤ {{ npcAffinity }}</span>
      </div>
      <div class="strip-buttons">
        <button
          v-for="(act, idx) in primaryActions"
          :key="act.key"
          type="button"
          class="act-btn"
          :class="{
            active: act.active,
            primary: act.primary,
            warn: act.warn,
            'is-primary-slot': idx === 0,
            'is-small-slot': idx > 0,
          }"
          @click="act.run()"
        >
          {{ act.label }}
        </button>
        <button
          v-if="hasOverflow"
          type="button"
          class="act-btn more-btn is-small-slot"
          :class="{ active: moreOpen }"
          aria-label="Aksi lainnya"
          @click="moreOpen = !moreOpen; shopOpen = false"
        >
          {{ moreOpen ? '✕' : '⋯' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.interact-hud {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  z-index: 28;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: min(96vw, 620px);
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
  background: rgba(20, 60, 38, 0.92);
  color: #dcfce7;
  font-size: 11.5px;
  cursor: pointer;
}

.mission-claim {
  font-weight: 800;
  color: #fde047;
}

.interact-strip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 7px 10px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 35, 0.88);
  backdrop-filter: blur(16px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.36);
}

.interact-strip.minimal {
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 35, 0.78);
}

.strip-title {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #f8fafc;
  font-size: 12px;
}

.affinity-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(244, 63, 94, 0.24);
  color: #fecdd3;
}

.strip-buttons,
.more-popover {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 5px;
}

.more-popover {
  flex-wrap: wrap;
  max-width: min(92vw, 380px);
  padding: 7px 8px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(15, 23, 35, 0.94);
  backdrop-filter: blur(16px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.44);
}

.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 11px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(30, 41, 59, 0.9);
  color: #f1f5f9;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, background 0.12s ease;
}

.act-btn.is-primary-slot {
  padding: 7px 13px;
  font-size: 12.5px;
  font-weight: 800;
}

.act-btn.is-small-slot {
  padding: 5px 9px;
  font-size: 11px;
  font-weight: 600;
  opacity: 0.94;
}

.minimal .act-btn {
  border-radius: 999px;
}

.more-btn {
  padding: 5px 9px;
  min-width: 30px;
  justify-content: center;
}

.act-btn:active {
  transform: scale(0.95);
}

.act-btn.primary {
  background: rgba(46, 204, 113, 0.28);
  border-color: rgba(74, 222, 128, 0.55);
  color: #dcfce7;
}

.act-btn.active {
  background: rgba(241, 196, 15, 0.26);
  border-color: rgba(253, 224, 71, 0.6);
  color: #fef08a;
}

.act-btn.warn {
  background: rgba(249, 115, 22, 0.28);
  border-color: rgba(251, 146, 60, 0.6);
  color: #ffedd5;
}

.shop-popover {
  width: min(92vw, 360px);
  padding: 10px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 35, 0.94);
  backdrop-filter: blur(18px);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.48);
}

.shop-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  color: #fde68a;
  font-size: 12.5px;
  font-weight: 800;
}

.shop-close {
  border: 0;
  background: rgba(255, 255, 255, 0.1);
  color: #e2e8f0;
  border-radius: 6px;
  padding: 2px 7px;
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
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(30, 41, 59, 0.85);
  color: #f1f5f9;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.shop-btn.sell {
  border-color: rgba(74, 222, 128, 0.35);
}

.shop-btn.buy {
  border-color: rgba(56, 189, 248, 0.35);
}

.shop-btn.disabled,
.shop-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.shop-btn small {
  font-size: 10.5px;
  opacity: 0.8;
}

.rename-row {
  display: flex;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 35, 0.92);
}

.rename-row input {
  width: 140px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(30, 41, 59, 0.9);
  color: #f8fafc;
  font-size: 12px;
}

@media (max-width: 680px) {
  .interact-hud {
    bottom: 8px;
    max-width: 96vw;
  }
  .act-btn.is-primary-slot {
    padding: 6px 11px;
    font-size: 11.5px;
  }
  .act-btn.is-small-slot {
    padding: 4px 8px;
    font-size: 10.5px;
  }
}
</style>
