<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import {
  Hammer,
  HelpCircle,
  Home,
  Lock,
  Play,
  Settings,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from '@lucide/vue'
import type { GraphicsQuality } from '../engine/WorldRuntime'

interface SparkleParticle {
  id: number
  left: string
  top: string
  size: string
  delay: string
  duration: string
}

const SPARKLES: SparkleParticle[] = Array.from({ length: 8 }, (_, i) => ({
  id: i,
  left: `${((i * 37 + 9) % 94) + 3}%`,
  top: `${((i * 53 + 17) % 86) + 8}%`,
  size: `${4 + (i % 3) * 2}px`,
  delay: `${(i * 0.9) % 8}s`,
  duration: `${8 + (i % 4) * 2.4}s`,
}))

export default defineComponent({
  name: 'HomeScreen',
  components: {
    Play,
    Hammer,
    Home,
    User,
    Users,
    Trophy,
    Settings,
    HelpCircle,
    Lock,
    Volume2,
    VolumeX,
    X,
  },
  props: {
    wallpaperUrl: {
      type: String,
      default: '/images/home-wallpaper.jpg',
    },
    graphicsQuality: {
      type: String as PropType<GraphicsQuality>,
      required: true,
    },
    audioEnabled: {
      type: Boolean,
      default: false,
    },
    showPerfStats: {
      type: Boolean,
      default: true,
    },
    uiMode: {
      type: String as PropType<'compact' | 'classic'>,
      default: 'compact',
    },
    hasSavedProject: {
      type: Boolean,
      default: false,
    },
  },
  emits: [
    'play',
    'build',
    'house-builder',
    'open-characters',
    'set-quality',
    'toggle-audio',
    'toggle-perf',
    'toggle-ui',
  ],
  data() {
    return {
      settingsOpen: false,
      helpOpen: false,
      sparkles: SPARKLES,
      qualityOptions: [
        { id: 'low' as GraphicsQuality, label: 'Rendah' },
        { id: 'medium' as GraphicsQuality, label: 'Sedang' },
        { id: 'high' as GraphicsQuality, label: 'Tinggi' },
      ],
    }
  },
})
</script>

<template>
  <section class="home-screen" aria-label="Halaman Utama Dunia3D">
    <!-- Animated Ken Burns Wallpaper -->
    <div class="home-bg">
      <img
        class="home-wallpaper"
        :src="wallpaperUrl"
        alt="Panorama dunia kartun 3D peternakan, kincir angin, kolam bebek, dan kota mini"
      />
      <div class="home-sun-glow"></div>
      <div class="home-vignette"></div>
    </div>

    <!-- Floating Golden Sparkles -->
    <div class="home-sparkles" aria-hidden="true">
      <span
        v-for="p in sparkles"
        :key="p.id"
        class="home-sparkle"
        :style="{
          left: p.left,
          top: p.top,
          width: p.size,
          height: p.size,
          animationDelay: p.delay,
          animationDuration: p.duration,
        }"
      ></span>
    </div>

    <!-- Top-Right Quick Utility Icons (common in Minecraft / Stardew / Genshin) -->
    <div class="home-top-utils">
      <button
        class="util-icon-btn"
        :title="audioEnabled ? 'Matikan audio' : 'Nyalakan audio'"
        :aria-label="audioEnabled ? 'Matikan audio' : 'Nyalakan audio'"
        @click="$emit('toggle-audio')"
      >
        <Volume2 v-if="audioEnabled" :size="18" />
        <VolumeX v-else :size="18" />
      </button>
      <button
        class="util-icon-btn"
        title="Panduan kontrol"
        aria-label="Panduan kontrol"
        @click="helpOpen = true"
      >
        <HelpCircle :size="18" />
      </button>
    </div>

    <!-- Main Left Vertical Stack (clean classic cozy-sandbox pattern) -->
    <div class="home-panel">
      <h1 class="home-title">
        Dunia<span class="home-title-accent">3D</span>
      </h1>

      <nav class="home-menu-stack" aria-label="Menu utama">
        <button class="menu-btn primary" autofocus @click="$emit('play')">
          <span class="home-btn-sheen" aria-hidden="true"></span>
          <Play :size="18" fill="currentColor" />
          <span>{{ hasSavedProject ? 'Lanjutkan' : 'Mulai Bermain' }}</span>
        </button>

        <button class="menu-btn" @click="$emit('house-builder')">
          <Home :size="16" />
          <span>Bangun Rumah</span>
        </button>

        <button class="menu-btn" @click="$emit('build')">
          <Hammer :size="16" />
          <span>Mode Bangun</span>
        </button>

        <button class="menu-btn" @click="$emit('open-characters')">
          <User :size="16" />
          <span>Karakter</span>
        </button>

        <button class="menu-btn" @click="settingsOpen = true">
          <Settings :size="16" />
          <span>Pengaturan</span>
        </button>

        <button class="menu-btn locked" disabled title="Fitur dalam pengembangan">
          <Users :size="16" />
          <span>Multiplayer</span>
          <span class="soon-tag"><Lock :size="10" /> Segera</span>
        </button>

        <button class="menu-btn locked" disabled title="Fitur dalam pengembangan">
          <Trophy :size="16" />
          <span>Pencapaian</span>
          <span class="soon-tag"><Lock :size="10" /> Segera</span>
        </button>
      </nav>
    </div>

    <!-- Settings Modal -->
    <Transition name="modal-fade">
      <div v-if="settingsOpen" class="home-modal-backdrop" @click.self="settingsOpen = false">
        <div class="home-modal-card" role="dialog" aria-modal="true" aria-label="Pengaturan Game">
          <div class="home-modal-head">
            <h3>Pengaturan</h3>
            <button class="home-modal-close" aria-label="Tutup pengaturan" @click="settingsOpen = false">
              <X :size="16" />
            </button>
          </div>

          <div class="home-setting-row">
            <span>Grafik</span>
            <div class="home-quality-pills">
              <button
                v-for="opt in qualityOptions"
                :key="opt.id"
                :class="{ active: graphicsQuality === opt.id }"
                @click="$emit('set-quality', opt.id)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="home-setting-row">
            <span>Audio</span>
            <button class="home-toggle-btn" :class="{ active: audioEnabled }" @click="$emit('toggle-audio')">
              <Volume2 v-if="audioEnabled" :size="14" />
              <VolumeX v-else :size="14" />
              <span>{{ audioEnabled ? 'Nyala' : 'Mati' }}</span>
            </button>
          </div>

          <div class="home-setting-row">
            <span>Indikator FPS</span>
            <button class="home-toggle-btn" :class="{ active: showPerfStats }" @click="$emit('toggle-perf')">
              <span>{{ showPerfStats ? 'Aktif' : 'Mati' }}</span>
            </button>
          </div>

          <div class="home-setting-row">
            <span>Tampilan UI</span>
            <button class="home-toggle-btn active" @click="$emit('toggle-ui')">
              <span>{{ uiMode === 'compact' ? 'Ringkas' : 'Klasik' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Controls Help Modal -->
    <Transition name="modal-fade">
      <div v-if="helpOpen" class="home-modal-backdrop" @click.self="helpOpen = false">
        <div class="home-modal-card" role="dialog" aria-modal="true" aria-label="Panduan Kontrol">
          <div class="home-modal-head">
            <h3>Panduan Kontrol</h3>
            <button class="home-modal-close" aria-label="Tutup panduan" @click="helpOpen = false">
              <X :size="16" />
            </button>
          </div>

          <div class="help-list">
            <div><kbd>W A S D</kbd><span>Berjalan / arahkan karakter</span></div>
            <div><kbd>Shift</kbd><span>Berlari lebih cepat</span></div>
            <div><kbd>Geser</kbd><span>Putar &amp; arahkan kamera</span></div>
            <div><kbd>V</kbd><span>Ganti sudut kamera</span></div>
            <div><kbd>E</kbd><span>Masuk pintu / interaksi</span></div>
            <div><kbd>Space</kbd><span>Bangun dari kursi / tempat tidur</span></div>
            <div><kbd>Ctrl + Z</kbd><span>Undo di Mode Bangun</span></div>
          </div>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.home-screen {
  position: fixed;
  inset: 0;
  z-index: 60;
  overflow: hidden;
  display: flex;
  align-items: center;
  padding: clamp(20px, 5vw, 68px);
  color: #ffffff;
  font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
  background: #132238;
}

/* ---- Background & Ken Burns Motion ---- */
.home-bg {
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 0;
}

.home-wallpaper {
  position: absolute;
  inset: -4%;
  width: 108%;
  height: 108%;
  object-fit: cover;
  object-position: center;
  animation: homeKenBurns 24s ease-in-out infinite alternate;
  will-change: transform;
}

@keyframes homeKenBurns {
  0% { transform: scale(1) translate3d(0, 0, 0); }
  50% { transform: scale(1.06) translate3d(-1.5%, -1%, 0); }
  100% { transform: scale(1.1) translate3d(1.2%, -1.6%, 0); }
}

.home-sun-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at 76% 18%,
    rgba(255, 232, 148, 0.28) 0%,
    rgba(255, 214, 102, 0.08) 28%,
    transparent 56%
  );
  pointer-events: none;
}

.home-vignette {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(100deg, rgba(13, 22, 36, 0.78) 0%, rgba(13, 22, 36, 0.42) 38%, rgba(13, 22, 36, 0.04) 72%),
    linear-gradient(180deg, rgba(13, 22, 36, 0.16) 0%, transparent 32%, rgba(11, 18, 30, 0.45) 100%);
  pointer-events: none;
}

/* ---- Floating Sparkles ---- */
.home-sparkles {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
}

.home-sparkle {
  position: absolute;
  border-radius: 999px;
  background: radial-gradient(circle, #fff8d6 0%, #f1c40f 55%, rgba(241, 196, 15, 0) 100%);
  opacity: 0;
  will-change: transform, opacity;
  animation-name: homeFloat;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}

@keyframes homeFloat {
  0% { opacity: 0; transform: translate3d(0, 18px, 0) scale(0.7); }
  20% { opacity: 0.85; }
  65% { opacity: 0.55; transform: translate3d(14px, -28px, 0) scale(1.15); }
  100% { opacity: 0; transform: translate3d(-8px, -64px, 0) scale(0.6); }
}

/* ---- Top-Right Quick Icons ---- */
.home-top-utils {
  position: absolute;
  top: max(16px, env(safe-area-inset-top));
  right: max(16px, env(safe-area-inset-right));
  z-index: 3;
  display: inline-flex;
  gap: 8px;
}

.util-icon-btn {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(16, 26, 40, 0.86);
  color: #f8fafc;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(9, 17, 29, 0.28);
  transition: transform 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}

.util-icon-btn:hover {
  transform: translateY(-2px);
  background: rgba(26, 41, 61, 0.86);
  border-color: rgba(241, 196, 15, 0.55);
}

/* ---- Left Vertical Menu Stack ---- */
.home-panel {
  position: relative;
  z-index: 2;
  width: min(286px, 100%);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: clamp(14px, 2.6vh, 24px);
}

.home-title {
  margin: 0;
  font-size: clamp(44px, 6.8vw, 76px);
  line-height: 0.94;
  font-weight: 900;
  letter-spacing: -0.04em;
  color: #ffffff;
  text-shadow: 0 8px 26px rgba(9, 17, 29, 0.58), 0 2px 0 rgba(14, 24, 38, 0.45);
  animation: homeSlideUp 0.62s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.home-title-accent {
  color: #f1c40f;
  display: inline-block;
  margin-left: 2px;
  text-shadow: 0 6px 24px rgba(241, 196, 15, 0.48), 0 3px 0 rgba(183, 121, 0, 0.78);
  animation: homeBounceBadge 4.2s ease-in-out infinite;
}

@keyframes homeBounceBadge {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-4px) rotate(1.6deg); }
}

.home-menu-stack {
  display: flex;
  flex-direction: column;
  gap: clamp(7px, 1.3vh, 10px);
  animation: homeSlideUp 0.72s 0.08s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.menu-btn {
  position: relative;
  overflow: hidden;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: clamp(10px, 1.5vh, 12px) 16px;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(18, 28, 43, 0.88);
  color: #f8fafc;
  font: 700 clamp(13px, 1.6vw, 14px) 'DM Sans', system-ui, sans-serif;
  text-align: left;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(9, 17, 29, 0.28);
  transition: transform 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}

.menu-btn:not(.locked):hover {
  transform: translateX(4px);
  background: rgba(29, 44, 65, 0.9);
  border-color: rgba(241, 196, 15, 0.55);
}

.menu-btn:not(.locked):active {
  transform: translateX(2px) scale(0.99);
}

.menu-btn.primary {
  border: none;
  padding: clamp(12px, 1.8vh, 14px) 18px;
  font-size: clamp(14.5px, 1.8vw, 15.5px);
  font-weight: 800;
  color: #0b2416;
  background: linear-gradient(180deg, #3be081 0%, #27ae60 100%);
  box-shadow: 0 4px 0 #1b7e45, 0 12px 26px rgba(46, 204, 113, 0.42);
}

.menu-btn.primary:hover {
  transform: translateX(4px) translateY(-1px);
  background: linear-gradient(180deg, #49e68b 0%, #2bb866 100%);
  box-shadow: 0 5px 0 #1b7e45, 0 16px 30px rgba(46, 204, 113, 0.5);
}

.menu-btn.primary:active {
  transform: translateX(2px) translateY(2px);
  box-shadow: 0 2px 0 #1b7e45, 0 8px 16px rgba(46, 204, 113, 0.34);
}

.menu-btn.locked {
  opacity: 0.62;
  cursor: not-allowed;
  background: rgba(16, 24, 36, 0.52);
  border-color: rgba(255, 255, 255, 0.12);
}

.soon-tag {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: rgba(235, 242, 250, 0.78);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.home-btn-sheen {
  position: absolute;
  top: 0;
  left: -75%;
  width: 50%;
  height: 100%;
  background: linear-gradient(120deg, transparent 0%, rgba(255, 255, 255, 0.45) 50%, transparent 100%);
  transform: skewX(-22deg);
  animation: homeSheen 4.5s ease-in-out infinite;
  pointer-events: none;
}

@keyframes homeSheen {
  0%, 62% { left: -75%; }
  100% { left: 145%; }
}

/* ---- Modals (Settings & Help) ---- */
.home-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 18px;
  background: rgba(9, 15, 24, 0.62);
  backdrop-filter: blur(6px);
}

.home-modal-card {
  width: min(360px, 100%);
  padding: 18px;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(20, 30, 44, 0.95);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.52);
  display: grid;
  gap: 11px;
}

.home-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2px;
}

.home-modal-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #f8fafc;
}

.home-modal-close {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.home-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 11px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.04);
  font-size: 12.5px;
  font-weight: 700;
  color: rgba(235, 242, 250, 0.9);
}

.home-quality-pills {
  display: inline-flex;
  gap: 4px;
}

.home-quality-pills button {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(235, 242, 250, 0.8);
  font: 700 11px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.home-quality-pills button.active {
  background: rgba(241, 196, 15, 0.22);
  border-color: rgba(241, 196, 15, 0.55);
  color: #fde68a;
}

.home-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(226, 232, 240, 0.78);
  font: 700 11px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.home-toggle-btn.active {
  background: rgba(46, 204, 113, 0.22);
  border-color: rgba(46, 204, 113, 0.55);
  color: #9bf3bf;
}

.help-list {
  display: grid;
  gap: 8px;
}

.help-list > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: rgba(226, 232, 240, 0.86);
}

.help-list kbd {
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.09);
  color: #fde68a;
  font: 700 11px 'DM Sans', system-ui, sans-serif;
  white-space: nowrap;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

@keyframes homeSlideUp {
  0% { opacity: 0; transform: translateY(16px); }
  100% { opacity: 1; transform: translateY(0); }
}

@media (max-width: 600px) {
  .home-screen {
    align-items: flex-end;
    padding: 18px 16px max(24px, env(safe-area-inset-bottom));
  }
  .home-panel {
    width: 100%;
  }
  .home-vignette {
    background: linear-gradient(180deg, rgba(13, 22, 36, 0.06) 0%, rgba(13, 22, 36, 0.42) 48%, rgba(11, 18, 30, 0.88) 100%);
  }
}
</style>
