<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import { Map as MapIcon, X } from '@lucide/vue'
import { WORLD_ZONES, type WorldZoneId } from '../worlds/zones'

export default defineComponent({
  name: 'MiniMap',
  components: { MapIcon, X },
  props: {
    playerX: { type: Number, default: 0 },
    playerZ: { type: Number, default: 0 },
    playerYaw: { type: Number, default: 0 },
    activeZoneId: { type: String as PropType<WorldZoneId>, default: 'farmstead' },
  },
  emits: ['select-zone'],
  data() {
    return {
      zones: WORLD_ZONES,
      collapsed: false,
    }
  },
  computed: {
    playerPoint(): { x: number; y: number } {
      return this.toMap(this.playerX, this.playerZ)
    },
    arrowRotation(): number {
      return (-this.playerYaw * 180) / Math.PI + 180
    },
  },
  methods: {
    toMap(wx: number, wz: number): { x: number; y: number } {
      // World spans x: [-72, 180], z: [-76, 62] (7 zones including Kota Dunia3D at [180, 0])
      const x = 60 + (wx - 54) * 0.3
      const y = 60 + (wz + 7) * 0.3
      return {
        x: Math.max(12, Math.min(108, x)),
        y: Math.max(12, Math.min(108, y)),
      }
    },
  },
})
</script>

<template>
  <div class="minimap-wrap" :class="{ collapsed }">
    <button
      class="minimap-toggle"
      :title="collapsed ? 'Tampilkan peta mini' : 'Sembunyikan peta mini'"
      @click="collapsed = !collapsed"
    >
      <MapIcon v-if="collapsed" :size="16" />
      <X v-else :size="13" />
    </button>
    <div v-if="!collapsed" class="minimap-card">
      <svg viewBox="0 0 120 120" class="minimap-svg" role="img" aria-label="Peta mini 7 zona">
        <!-- subtle compass rings -->
        <circle cx="60" cy="60" r="54" fill="rgba(16,24,34,0.75)" stroke="rgba(255,255,255,0.14)" stroke-width="1" />
        <line x1="60" y1="8" x2="60" y2="112" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <line x1="8" y1="60" x2="112" y2="60" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <text x="60" y="15" text-anchor="middle" fill="#8ea3bd" font-size="7" font-weight="700">U</text>

        <!-- subtle connecting lines to farmstead hub -->
        <line
          v-for="z in zones.filter((item) => item.id !== 'farmstead')"
          :key="`l-${z.id}`"
          :x1="toMap(0, 0).x"
          :y1="toMap(0, 0).y"
          :x2="toMap(z.center[0], z.center[1]).x"
          :y2="toMap(z.center[0], z.center[1]).y"
          stroke="rgba(255,255,255,0.18)"
          stroke-width="1"
          stroke-dasharray="2 2"
        />

        <!-- zone dots (clickable to travel) -->
        <g
          v-for="z in zones"
          :key="z.id"
          class="minimap-zone"
          @click="$emit('select-zone', z.id)"
        >
          <circle
            :cx="toMap(z.center[0], z.center[1]).x"
            :cy="toMap(z.center[0], z.center[1]).y"
            :r="activeZoneId === z.id ? 6.2 : 4.6"
            :fill="z.accentColor"
            :stroke="activeZoneId === z.id ? '#ffffff' : 'rgba(15,23,34,0.85)'"
            :stroke-width="activeZoneId === z.id ? 1.8 : 1.1"
          >
            <title>{{ z.name }}</title>
          </circle>
        </g>

        <!-- player indicator -->
        <g :transform="`translate(${playerPoint.x}, ${playerPoint.y}) rotate(${arrowRotation})`">
          <polygon points="0,-5 3.6,4 0,2 -3.6,4" fill="#ffe28a" stroke="#1b2431" stroke-width="0.9" />
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.minimap-wrap {
  position: absolute;
  z-index: 14;
  top: max(56px, calc(env(safe-area-inset-top) + 46px));
  left: max(12px, env(safe-area-inset-left));
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.minimap-card {
  width: 112px;
  height: 112px;
  border-radius: 50%;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.36);
}

.minimap-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.minimap-zone {
  cursor: pointer;
}

.minimap-toggle {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(18, 25, 36, 0.85);
  color: #e6eef7;
  font-size: 12px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  z-index: 2;
}

.minimap-wrap.collapsed .minimap-toggle {
  position: static;
  width: 34px;
  height: 34px;
  font-size: 15px;
}

@media (max-width: 780px) {
  .minimap-card {
    width: 88px;
    height: 88px;
  }
}
</style>
