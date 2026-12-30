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
      renameOpen: false,
      renameDraft: '',
      shopItems: SHOP_CATALOG,
      itemLabels: ITEM_LABELS,
      companionModes: [
        { id: 'follow' as CompanionCommand, label: 'Ikut' },
        { id: 'stay' as CompanionCommand, label: 'Tunggu' },
        { id: 'sit' as CompanionCommand, label: 'Duduk' },
      ],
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
  },
  watch: {
    target() {
      this.renameOpen = false
      if (!this.target || this.target.kind !== 'npc') this.shopOpen = false
    },
  },
  methods: {
    openRename() {
      if (!this.target || this.target.kind !== 'animal') return
      this.renameDraft = this.target.label
      this.renameOpen = true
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
    <!-- Active mission pill -->
    <button
      v-if="social.activeMission"
      type="button"
      class="mission-pill"
      :class="{ done: social.activeMission.done }"
      @click="$emit('mission-action')"
    >
      <span class="mission-emoji">{{ social.activeMission.done ? '🎁' : '📋' }}</span>
      <span class="mission-text">
        {{ social.activeMission.label }}
        <strong>{{ social.activeMission.progress }}/{{ social.activeMission.target }}</strong>
      </span>
      <span v-if="social.activeMission.done" class="mission-claim">Klaim +{{ social.activeMission.rewardCoins }}🪙</span>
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

    <!-- Contextual NPC action strip -->
    <div v-if="target && target.kind === 'npc'" class="interact-strip npc">
      <div class="strip-title">
        <strong>{{ target.label }}</strong>
        <span class="affinity-badge">❤ {{ npcAffinity }}</span>
      </div>
      <div class="strip-buttons">
        <button type="button" class="act-btn" @click="$emit('npc-action', 'highfive')">🙌 Tos</button>
        <button type="button" class="act-btn" @click="$emit('npc-action', 'hug')">🤗 Peluk</button>
        <button type="button" class="act-btn" @click="$emit('npc-action', 'gift')">🎁 Hadiah <small>{{ giftCount }}</small></button>
        <button type="button" class="act-btn" :class="{ active: isFollowingTarget }" @click="$emit('npc-action', 'follow')">
          {{ isFollowingTarget ? '✋ Lepas' : '🚶 Ajak' }}
        </button>
        <button type="button" class="act-btn" @click="$emit('npc-action', 'pose')">📸 Pose</button>
        <button type="button" class="act-btn" @click="$emit('npc-action', 'sit_together')">🪑 Duduk</button>
        <button type="button" class="act-btn" @click="$emit('mission-action')">📋 Misi</button>
        <button type="button" class="act-btn" :class="{ active: shopOpen }" @click="shopOpen = !shopOpen">🪙 Toko</button>
        <button v-if="carriedAnimalLabel || hasCompanion" type="button" class="act-btn primary" @click="$emit('npc-action', 'show_animal')">🐾 Pamer</button>
      </div>
    </div>

    <!-- Contextual Animal action strip -->
    <div v-else-if="target && target.kind === 'animal'" class="interact-strip animal">
      <div class="strip-title">
        <strong>{{ target.label }}</strong>
        <button type="button" class="rename-trigger" title="Beri nama hewan" @click="openRename">✎</button>
      </div>
      <div class="strip-buttons">
        <button type="button" class="act-btn primary" @click="$emit('animal-action', 'pet')">❤ Elus</button>
        <button type="button" class="act-btn" @click="$emit('animal-action', 'feed')">🌾 Makan <small>{{ social.inventory.feed }}</small></button>
        <button type="button" class="act-btn" @click="$emit('animal-action', 'groom')">🫧 Sikat</button>
        <button v-if="harvestLabel" type="button" class="act-btn" @click="$emit('animal-action', 'harvest')">🧺 {{ harvestLabel }}</button>
        <button v-if="canCarry || carriedAnimalLabel" type="button" class="act-btn" @click="$emit('animal-action', 'carry')">
          {{ carriedAnimalLabel ? '⬇ Taruh' : '🤲 Gendong' }}
        </button>
        <button type="button" class="act-btn" @click="$emit('animal-action', 'play_ball')">🎾 Bola</button>
      </div>
    </div>

    <!-- Quick floating action chips when away from a direct target -->
    <div class="quick-chips">
      <button v-if="carriedAnimalLabel" type="button" class="chip-btn warn" @click="$emit('drop-animal')">
        ⬇ Taruh {{ carriedAnimalLabel }}
      </button>
      <button v-if="followingNpcName && (!target || target.kind !== 'npc')" type="button" class="chip-btn" @click="$emit('npc-action', 'follow')">
        ✋ Lepas {{ followingNpcName }}
      </button>
      <button v-if="nearWater" type="button" class="chip-btn" @click="$emit('toss-bread')">
        🍞 Roti <small>{{ social.inventory.bread }}</small>
      </button>
      <button v-if="nearWater" type="button" class="chip-btn" :class="{ active: fishingActive }" @click="$emit('fish')">
        {{ fishingActive ? '🎣 Menarik...' : '🎣 Pancing' }}
      </button>
      <template v-if="hasCompanion">
        <button
          v-for="cmd in companionModes"
          :key="cmd.id"
          type="button"
          class="chip-btn"
          :class="{ active: social.companionCommand === cmd.id }"
          @click="$emit('companion-cmd', cmd.id)"
        >{{ cmd.label }}</button>
        <button type="button" class="chip-btn" @click="$emit('companion-jump')">⬆ Lompat</button>
      </template>
      <button type="button" class="chip-btn" title="Siul & panggil hewan sekitar" @click="$emit('whistle')">
        🎵 Siul
      </button>
      <button v-if="!target" type="button" class="chip-btn" @click="$emit('animal-action', 'feed')">
        🌾 Tabur
      </button>
      <button v-if="!target" type="button" class="chip-btn" @click="$emit('animal-action', 'play_ball')">
        🎾 Bola
      </button>
      <button v-if="!target" type="button" class="chip-btn" :class="{ active: shopOpen }" @click="shopOpen = !shopOpen">
        🪙 {{ social.coins }}
      </button>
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
  max-width: min(94vw, 680px);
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
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 35, 0.84);
  backdrop-filter: blur(12px);
  color: #e2e8f0;
  font-size: 11.5px;
  cursor: pointer;
}

.mission-pill.done {
  border-color: rgba(74, 222, 128, 0.65);
  background: rgba(20, 60, 38, 0.9);
  color: #dcfce7;
}

.mission-claim {
  font-weight: 800;
  color: #fde047;
}

.interact-strip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 35, 0.88);
  backdrop-filter: blur(16px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.36);
}

.strip-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #f8fafc;
  font-size: 12.5px;
}

.affinity-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(244, 63, 94, 0.24);
  color: #fecdd3;
}

.rename-trigger {
  border: 0;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.12);
  color: #e2e8f0;
  padding: 1px 6px;
  font-size: 12px;
  cursor: pointer;
}

.strip-buttons,
.quick-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
}

.act-btn,
.chip-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(30, 41, 59, 0.88);
  color: #f1f5f9;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, background 0.12s ease;
}

.act-btn small,
.chip-btn small {
  opacity: 0.78;
  font-weight: 600;
}

.act-btn:active,
.chip-btn:active {
  transform: scale(0.95);
}

.act-btn.primary {
  background: rgba(46, 204, 113, 0.28);
  border-color: rgba(74, 222, 128, 0.55);
  color: #dcfce7;
}

.act-btn.active,
.chip-btn.active {
  background: rgba(241, 196, 15, 0.26);
  border-color: rgba(253, 224, 71, 0.6);
  color: #fef08a;
}

.chip-btn {
  padding: 5px 9px;
  font-size: 11px;
  border-radius: 999px;
  background: rgba(15, 23, 35, 0.8);
}

.chip-btn.warn {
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
  .act-btn,
  .chip-btn {
    padding: 5px 8px;
    font-size: 10.5px;
  }
}
</style>
