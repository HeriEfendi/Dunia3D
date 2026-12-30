<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import { HUNTING_WEAPONS, type HuntingState, type HuntingWeaponId } from '../worlds/zones/hunting'

export default defineComponent({
  name: 'HuntingHud',
  props: {
    state: {
      type: Object as PropType<HuntingState>,
      required: true,
    },
  },
  emits: ['select-weapon'],
  data() {
    return {
      weapons: HUNTING_WEAPONS,
      toastText: '',
      toastTimer: null as number | null,
    }
  },
  computed: {
    xpPercent(): number {
      const denom = Math.max(1, this.state.xpToNext)
      return Math.min(100, Math.round((this.state.xp / denom) * 100))
    },
    hpPercent(): number {
      const denom = Math.max(1, this.state.maxHp)
      return Math.min(100, Math.round((this.state.hp / denom) * 100))
    },
  },
  watch: {
    'state.lastMessage'(msg: string) {
      if (!msg) return
      this.toastText = msg
      if (this.toastTimer !== null) window.clearTimeout(this.toastTimer)
      this.toastTimer = window.setTimeout(() => {
        this.toastText = ''
        this.toastTimer = null
      }, 2200)
    },
  },
  beforeUnmount() {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer)
  },
  methods: {
    chooseWeapon(id: HuntingWeaponId) {
      this.$emit('select-weapon', id)
    },
  },
})
</script>

<template>
  <div class="hunting-hud" aria-label="HUD Berburu">
    <!-- Red vignette flash when hit by predator -->
    <div v-if="state.hurtFlash > 0" class="hunting-hurt-vignette" aria-hidden="true"></div>

    <!-- Subtle center crosshair -->
    <div class="hunting-crosshair" aria-hidden="true"></div>

    <!-- Top-center compact level/HP/XP pill aligned with top bar -->
    <div class="hunting-stats">
      <div class="hunting-level">Lv.{{ state.level }}</div>
      <div class="hunting-meta">
        <div class="hunting-hp-row">
          <div class="hunting-hp-track" title="HP Pemain">
            <div class="hunting-hp-fill" :style="{ width: hpPercent + '%' }"></div>
          </div>
          <span class="hunting-hp-text">{{ state.hp }}</span>
        </div>
        <div class="hunting-xp-track" title="XP">
          <div class="hunting-xp-fill" :style="{ width: xpPercent + '%' }"></div>
        </div>
      </div>
      <div class="hunting-counters">
        <span class="hunting-xp-text">XP {{ state.xp }}/{{ state.xpToNext }}</span>
        <span>🪙 {{ state.coins }}</span>
        <span>🎯 {{ state.kills }}</span>
      </div>
    </div>

    <!-- Hit / level-up toast -->
    <Transition name="hunting-toast">
      <div v-if="toastText" class="hunting-toast" role="status">{{ toastText }}</div>
    </Transition>

    <!-- Bottom-center weapon bar -->
    <div class="hunting-weapons">
      <button
        v-for="(w, idx) in weapons"
        :key="w.id"
        type="button"
        class="hunting-weapon-btn"
        :class="{
          active: state.equippedWeapon === w.id,
          locked: state.level < w.unlockLevel,
        }"
        @click="chooseWeapon(w.id)"
      >
        <span class="weapon-key">{{ idx + 1 }}</span>
        <span class="weapon-name">{{ w.label }}</span>
        <span v-if="state.level < w.unlockLevel" class="weapon-lock">Lv.{{ w.unlockLevel }}</span>
        <span v-else class="weapon-dmg">{{ w.damage }} DMG</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.hunting-hud {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 35;
  font-family: inherit;
}

.hunting-crosshair {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 8px;
  height: 8px;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.55);
}

.hunting-stats {
  position: absolute;
  top: max(10px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  height: 32px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 9px 0 4px;
  border-radius: 999px;
  background: rgba(16, 26, 20, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #f8fafc;
  pointer-events: auto;
  white-space: nowrap;
}

.hunting-level {
  font-weight: 800;
  font-size: 10.5px;
  padding: 3px 7px;
  border-radius: 999px;
  background: linear-gradient(135deg, #2ecc71, #1e8449);
  color: #ffffff;
  line-height: 1.2;
}

.hunting-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 78px;
}

.hunting-hurt-vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle, transparent 52%, rgba(231, 76, 60, 0.45) 100%);
  pointer-events: none;
}

.hunting-hp-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.hunting-hp-track {
  flex: 1;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  overflow: hidden;
}

.hunting-hp-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #e74c3c, #2ecc71);
  transition: width 0.18s ease;
}

.hunting-hp-text {
  font-size: 9px;
  font-weight: 800;
  color: #fecaca;
  min-width: 18px;
  text-align: right;
  line-height: 1;
}

.hunting-xp-track {
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.hunting-xp-fill {
  height: 100%;
  border-radius: 999px;
  background: #f1c40f;
  transition: width 0.2s ease;
}

.hunting-counters {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  font-weight: 700;
  color: #e2e8f0;
}

.hunting-toast {
  position: absolute;
  top: max(54px, calc(env(safe-area-inset-top) + 46px));
  left: 50%;
  transform: translateX(-50%);
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(18, 28, 22, 0.88);
  border: 1px solid rgba(241, 196, 15, 0.45);
  color: #fef08a;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}

.hunting-toast-enter-active,
.hunting-toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.hunting-toast-enter-from,
.hunting-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -6px);
}

.hunting-weapons {
  position: absolute;
  bottom: max(10px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  pointer-events: auto;
}

.hunting-weapon-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 62px;
  padding: 4px 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(16, 26, 20, 0.72);
  color: #f1f5f9;
  cursor: pointer;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
}

.hunting-weapon-btn.active {
  background: rgba(46, 204, 113, 0.28);
  border-color: #2ecc71;
  transform: translateY(-2px);
}

.hunting-weapon-btn.locked {
  opacity: 0.58;
}

.weapon-key {
  font-size: 8.5px;
  color: #94a3b8;
  font-weight: 700;
  line-height: 1;
}

.weapon-name {
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.25;
}

.weapon-lock {
  font-size: 8.5px;
  color: #fbbf24;
  font-weight: 700;
  line-height: 1.1;
}

.weapon-dmg {
  font-size: 8.5px;
  color: #86efac;
  font-weight: 600;
  line-height: 1.1;
}

@media (max-width: 780px) {
  .hunting-xp-text {
    display: none;
  }

  .hunting-meta {
    width: 62px;
  }

  .hunting-weapon-btn {
    min-width: 54px;
    padding: 3px 6px;
  }
}
</style>
