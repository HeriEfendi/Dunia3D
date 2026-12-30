<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import {
  ChevronLeft,
  ChevronRight,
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

type ModeCardId = 'explore' | 'house-builder' | 'build' | 'characters' | 'multiplayer' | 'achievements'

interface ModeCardDef {
  id: ModeCardId
  title: string
  desc: string
  image: string
  cta: string
  accent: 'green' | 'amber' | 'sky' | 'pink' | 'slate'
  locked?: boolean
}

export default defineComponent({
  name: 'HomeScreen',
  components: {
    ChevronLeft,
    ChevronRight,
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
      activeIndex: 0,
      dragActive: false,
      dragStartX: 0,
      dragStartScroll: 0,
      dragMoved: false,
      qualityOptions: [
        { id: 'low' as GraphicsQuality, label: 'Rendah' },
        { id: 'medium' as GraphicsQuality, label: 'Sedang' },
        { id: 'high' as GraphicsQuality, label: 'Tinggi' },
      ],
    }
  },
  computed: {
    modeCards(): ModeCardDef[] {
      return [
        {
          id: 'explore',
          title: this.hasSavedProject ? 'Lanjutkan' : 'Jelajahi Dunia',
          desc: 'Rawat ternak, jelajah desa & berburu di hutan.',
          image: '/images/modes/explore.jpg',
          cta: this.hasSavedProject ? 'Lanjut Main' : 'Mulai Main',
          accent: 'green',
        },
        {
          id: 'house-builder',
          title: 'Bangun Rumah',
          desc: 'Rancang rumah impian & dekorasi tiap ruangan.',
          image: '/images/modes/house-builder.jpg',
          cta: 'Buka Studio',
          accent: 'amber',
        },
        {
          id: 'build',
          title: 'Mode Bangun',
          desc: 'Susun desa, pohon, hewan & kendaraan sesukamu.',
          image: '/images/modes/build.jpg',
          cta: 'Mulai Bangun',
          accent: 'sky',
        },
        {
          id: 'characters',
          title: 'Karakter',
          desc: 'Ubah gaya rambut, topi, baju & ekspresi.',
          image: '/images/modes/characters.jpg',
          cta: 'Kustomisasi',
          accent: 'pink',
        },
        {
          id: 'multiplayer',
          title: 'Multiplayer',
          desc: 'Main bareng teman di desa yang sama.',
          image: '/images/modes/multiplayer.jpg',
          cta: 'Segera',
          accent: 'slate',
          locked: true,
        },
        {
          id: 'achievements',
          title: 'Pencapaian',
          desc: 'Kumpulkan piala, bintang & misi harian.',
          image: '/images/modes/achievements.jpg',
          cta: 'Segera',
          accent: 'slate',
          locked: true,
        },
      ]
    },
  },
  mounted() {
    window.addEventListener('keydown', this.onKeyDown)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeyDown)
  },
  methods: {
    getTrack(): HTMLElement | null {
      return this.$refs.track as HTMLElement | undefined ?? null
    },
    onTrackScroll() {
      const track = this.getTrack()
      if (!track) return
      const cards = track.querySelectorAll<HTMLElement>('.mode-card')
      if (!cards.length) return
      const center = track.scrollLeft + track.clientWidth * 0.5
      let best = 0
      let bestDist = Infinity
      cards.forEach((el, i) => {
        const elCenter = el.offsetLeft + el.offsetWidth * 0.5
        const d = Math.abs(elCenter - center)
        if (d < bestDist) {
          bestDist = d
          best = i
        }
      })
      this.activeIndex = best
    },
    scrollToCard(index: number) {
      const track = this.getTrack()
      if (!track) return
      const clamped = Math.max(0, Math.min(this.modeCards.length - 1, index))
      const cards = track.querySelectorAll<HTMLElement>('.mode-card')
      const el = cards[clamped]
      if (!el) return
      const left = el.offsetLeft - (track.clientWidth - el.offsetWidth) * 0.5
      track.scrollTo({ left, behavior: 'smooth' })
      this.activeIndex = clamped
    },
    onCardClick(card: ModeCardDef, idx: number) {
      if (this.dragMoved) {
        this.dragMoved = false
        return
      }
      if (card.locked) {
        this.scrollToCard(idx)
        return
      }
      this.activeIndex = idx
      if (card.id === 'explore') this.$emit('play')
      else if (card.id === 'house-builder') this.$emit('house-builder')
      else if (card.id === 'build') this.$emit('build')
      else if (card.id === 'characters') this.$emit('open-characters')
    },
    onPointerDown(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      const track = this.getTrack()
      if (!track) return
      this.dragActive = true
      this.dragMoved = false
      this.dragStartX = e.clientX
      this.dragStartScroll = track.scrollLeft
    },
    onPointerMove(e: PointerEvent) {
      if (!this.dragActive) return
      const track = this.getTrack()
      if (!track) return
      const dx = e.clientX - this.dragStartX
      if (!this.dragMoved && Math.abs(dx) > 6) {
        this.dragMoved = true
        track.setPointerCapture?.(e.pointerId)
      }
      if (this.dragMoved) {
        track.scrollLeft = this.dragStartScroll - dx
      }
    },
    onPointerUp(e: PointerEvent) {
      if (!this.dragActive) return
      const track = this.getTrack()
      const wasDragged = this.dragMoved
      this.dragActive = false
      if (track && track.hasPointerCapture?.(e.pointerId)) {
        track.releasePointerCapture(e.pointerId)
      }
      if (wasDragged) {
        this.onTrackScroll()
        this.scrollToCard(this.activeIndex)
        window.setTimeout(() => { this.dragMoved = false }, 0)
      }
    },
    onWheel(e: WheelEvent) {
      const track = this.getTrack()
      if (!track) return
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault()
        track.scrollLeft += e.deltaY
      }
    },
    onKeyDown(e: KeyboardEvent) {
      if (this.settingsOpen || this.helpOpen) return
      if (e.key === 'ArrowRight') this.scrollToCard(this.activeIndex + 1)
      else if (e.key === 'ArrowLeft') this.scrollToCard(this.activeIndex - 1)
      else if (e.key === 'Enter') {
        const card = this.modeCards[this.activeIndex]
        if (card && !card.locked) this.onCardClick(card, this.activeIndex)
      }
    },
  },
})
</script>

<template>
  <section class="home-screen" aria-label="Halaman Utama Dunia3D">
    <!-- Soft Atmospheric Background Wallpaper -->
    <div class="home-bg" aria-hidden="true">
      <img class="home-wallpaper" :src="wallpaperUrl" alt="" />
      <div class="home-scrim"></div>
    </div>

    <!-- Top Header: Compact Brand Left + Utility Icons Right -->
    <header class="home-header">
      <div class="home-brand">
        <h1 class="home-title">Dunia<span class="home-title-accent">3D</span></h1>
      </div>

      <div class="home-top-utils">
        <button
          class="util-icon-btn"
          :class="{ active: audioEnabled }"
          :title="audioEnabled ? 'Matikan audio' : 'Nyalakan audio'"
          :aria-label="audioEnabled ? 'Matikan audio' : 'Nyalakan audio'"
          @click="$emit('toggle-audio')"
        >
          <Volume2 v-if="audioEnabled" :size="18" />
          <VolumeX v-else :size="18" />
        </button>
        <button
          class="util-icon-btn"
          title="Pengaturan"
          aria-label="Pengaturan"
          @click="settingsOpen = true"
        >
          <Settings :size="18" />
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
    </header>

    <!-- Swipeable Mode Card Carousel -->
    <div class="carousel-wrap">
      <button
        class="carousel-arrow left"
        :disabled="activeIndex === 0"
        aria-label="Mode sebelumnya"
        @click="scrollToCard(activeIndex - 1)"
      >
        <ChevronLeft :size="22" />
      </button>

      <div
        ref="track"
        class="carousel-track"
        :class="{ dragging: dragActive }"
        role="region"
        aria-label="Pilih mode permainan"
        @scroll.passive="onTrackScroll"
        @wheel="onWheel"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @pointerleave="onPointerUp"
      >
        <button
          v-for="(card, idx) in modeCards"
          :key="card.id"
          type="button"
          class="mode-card"
          draggable="false"
          :class="[`accent-${card.accent}`, { active: activeIndex === idx, locked: card.locked }]"
          @dragstart.prevent
          @click="onCardClick(card, idx)"
        >
          <img class="mode-card-img" :src="card.image" :alt="card.title" draggable="false" />
          <div class="mode-card-shade" aria-hidden="true"></div>

          <span v-if="card.locked" class="card-lock-badge">
            <Lock :size="11" /> Segera
          </span>

          <div class="mode-card-body">
            <h2 class="mode-card-title">{{ card.title }}</h2>
            <p class="mode-card-desc">{{ card.desc }}</p>
            <span class="mode-card-cta">
              <Play v-if="card.id === 'explore'" :size="13" fill="currentColor" />
              <Home v-else-if="card.id === 'house-builder'" :size="13" />
              <Hammer v-else-if="card.id === 'build'" :size="13" />
              <User v-else-if="card.id === 'characters'" :size="13" />
              <Users v-else-if="card.id === 'multiplayer'" :size="13" />
              <Trophy v-else :size="13" />
              <span>{{ card.cta }}</span>
            </span>
          </div>
        </button>
      </div>

      <button
        class="carousel-arrow right"
        :disabled="activeIndex === modeCards.length - 1"
        aria-label="Mode berikutnya"
        @click="scrollToCard(activeIndex + 1)"
      >
        <ChevronRight :size="22" />
      </button>
    </div>

    <!-- Bottom Dots -->
    <div class="carousel-dots" role="tablist" aria-label="Navigasi kartu mode">
      <button
        v-for="(card, idx) in modeCards"
        :key="card.id"
        class="dot-btn"
        :class="{ active: activeIndex === idx }"
        :aria-label="`Pilih ${card.title}`"
        :aria-selected="activeIndex === idx"
        role="tab"
        @click="scrollToCard(idx)"
      ></button>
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
            <div><kbd>G</kbd><span>Naik / turun hewan &amp; kendaraan</span></div>
            <div><kbd>F</kbd><span>Tembak di Hutan Berburu</span></div>
            <div><kbd>Space</kbd><span>Bangun dari kursi / tempat tidur</span></div>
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
  width: 100vw;
  max-width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  padding: max(14px, env(safe-area-inset-top)) 0 max(14px, env(safe-area-inset-bottom));
  gap: clamp(8px, 1.8vh, 16px);
  color: #ffffff;
  font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
  background: #132238;
}

/* ---- Background ---- */
.home-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.home-wallpaper {
  position: absolute;
  inset: -4%;
  width: 108%;
  height: 108%;
  object-fit: cover;
  object-position: center;
  filter: saturate(1.04) brightness(0.86);
  transform: scale(1.02);
}

.home-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 48%, rgba(12, 22, 34, 0.14) 0%, rgba(10, 18, 30, 0.62) 100%),
    linear-gradient(180deg, rgba(10, 18, 30, 0.56) 0%, rgba(10, 18, 30, 0.08) 28%, rgba(10, 18, 30, 0.14) 70%, rgba(10, 18, 30, 0.68) 100%);
}

/* ---- Header ---- */
.home-header {
  position: relative;
  z-index: 3;
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left));
}

.home-title {
  margin: 0;
  font-size: clamp(26px, 4.2vw, 38px);
  line-height: 1;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: #ffffff;
  text-shadow: 0 4px 16px rgba(8, 16, 28, 0.65);
}

.home-title-accent {
  color: #facc15;
  margin-left: 2px;
}

.home-top-utils {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.util-icon-btn {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(15, 25, 38, 0.72);
  color: #f4f8fc;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(8, 16, 28, 0.3);
  transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.util-icon-btn:hover {
  transform: translateY(-2px);
  background: rgba(25, 40, 58, 0.92);
  border-color: rgba(250, 204, 21, 0.6);
  color: #fef08a;
}

.util-icon-btn.active {
  border-color: rgba(74, 222, 128, 0.65);
  color: #86efac;
}

/* ---- Swipeable Carousel ---- */
.carousel-wrap {
  position: relative;
  z-index: 2;
  width: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
}

.carousel-track {
  width: 100%;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  gap: clamp(14px, 2.2vw, 22px);
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  padding: 12px max(28px, calc(50% - 129px));
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x;
  cursor: grab;
}

.carousel-track.dragging {
  cursor: grabbing;
  scroll-snap-type: none;
  scroll-behavior: auto;
}

.carousel-track::-webkit-scrollbar {
  display: none;
}

.mode-card {
  position: relative;
  flex: 0 0 auto;
  width: clamp(188px, min(26vw, 48vh), 258px);
  aspect-ratio: 3 / 4;
  max-height: 100%;
  border-radius: 20px;
  overflow: hidden;
  padding: 0;
  border: 2px solid rgba(255, 255, 255, 0.22);
  background: #142235;
  color: #ffffff;
  text-align: left;
  cursor: pointer;
  scroll-snap-align: center;
  box-shadow: 0 14px 32px rgba(6, 12, 22, 0.45);
  transform: scale(0.92);
  opacity: 0.82;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, border-color 0.22s ease, box-shadow 0.24s ease;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.mode-card.active {
  transform: scale(1);
  opacity: 1;
  border-color: rgba(255, 255, 255, 0.72);
  box-shadow: 0 20px 44px rgba(6, 12, 22, 0.62);
}

.mode-card.active.accent-green {
  border-color: #4ade80;
}

.mode-card.active.accent-amber {
  border-color: #fbbf24;
}

.mode-card.active.accent-sky {
  border-color: #38bdf8;
}

.mode-card.active.accent-pink {
  border-color: #f472b6;
}

.mode-card:not(.locked):hover {
  opacity: 1;
  transform: scale(1.02);
}

.mode-card.locked {
  filter: grayscale(0.28);
}

.mode-card-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
  transition: transform 0.36s ease;
}

.mode-card:hover .mode-card-img,
.mode-card.active .mode-card-img {
  transform: scale(1.04);
}

.mode-card-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(8, 15, 26, 0.04) 0%, rgba(8, 15, 26, 0.1) 44%, rgba(8, 15, 26, 0.88) 100%);
  pointer-events: none;
}

.card-lock-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(12, 20, 32, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: #e2e8f0;
  font-size: 10px;
  font-weight: 700;
}

.mode-card-body {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: clamp(10px, 1.8vh, 14px);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mode-card-title {
  margin: 0;
  font-size: clamp(15px, 1.9vw, 18px);
  font-weight: 800;
  line-height: 1.15;
  color: #ffffff;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.65);
}

.mode-card-desc {
  margin: 0;
  font-size: clamp(10.5px, 1.25vw, 11.5px);
  line-height: 1.3;
  color: rgba(235, 243, 252, 0.9);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mode-card-cta {
  align-self: flex-start;
  margin-top: 5px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #0b1c12;
  background: #4ade80;
}

.mode-card.accent-amber .mode-card-cta {
  background: #fbbf24;
  color: #241604;
}

.mode-card.accent-sky .mode-card-cta {
  background: #38bdf8;
  color: #062133;
}

.mode-card.accent-pink .mode-card-cta {
  background: #f472b6;
  color: #2c091a;
}

.mode-card.accent-slate .mode-card-cta {
  background: rgba(255, 255, 255, 0.18);
  color: #f1f5f9;
}

/* ---- Arrow Controls ---- */
.carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 4;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(14, 24, 36, 0.72);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  transition: transform 0.15s ease, opacity 0.15s ease, background 0.15s ease;
}

.carousel-arrow.left {
  left: max(12px, env(safe-area-inset-left));
}

.carousel-arrow.right {
  right: max(12px, env(safe-area-inset-right));
}

.carousel-arrow:hover:not(:disabled) {
  background: rgba(24, 38, 56, 0.92);
  transform: translateY(-50%) scale(1.06);
}

.carousel-arrow:disabled {
  opacity: 0.25;
  cursor: default;
}

/* ---- Pagination Dots ---- */
.carousel-dots {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.dot-btn {
  width: 8px;
  height: 8px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.38);
  cursor: pointer;
  transition: width 0.22s ease, background 0.22s ease;
}

.dot-btn.active {
  width: 24px;
  background: #facc15;
}

.mode-card:focus-visible,
.util-icon-btn:focus-visible,
.carousel-arrow:focus-visible,
.dot-btn:focus-visible {
  outline: 2px solid #facc15;
  outline-offset: 2px;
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
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(18, 28, 42, 0.96);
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
  background: rgba(250, 204, 21, 0.2);
  border-color: rgba(250, 204, 21, 0.56);
  color: #fef08a;
}

.home-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(226, 232, 240, 0.8);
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
  color: #fef08a;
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

@media (hover: none) and (pointer: coarse) {
  .carousel-arrow {
    display: none;
  }
}

@media (max-height: 460px) and (orientation: landscape) {
  .home-screen {
    padding: max(10px, env(safe-area-inset-top)) 0 max(10px, env(safe-area-inset-bottom));
    gap: 6px;
  }
  .mode-card {
    width: clamp(148px, 42vh, 210px);
    border-radius: 16px;
  }
  .mode-card-desc {
    display: none;
  }
  .util-icon-btn {
    width: 34px;
    height: 34px;
  }
}
</style>
