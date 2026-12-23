<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { WorldRuntime, type WorldAssetProgress } from './engine/WorldRuntime'
import { buildPeternakanWorld } from './worlds/peternakan/PeternakanWorld'
import { PETERNAKAN_ENTITIES } from './worlds/peternakan/manifest'
import { loadProject, saveProject } from './data/database'
import { createStarterProject, validateWorldProject, type WorldProject } from './domain/project'

const viewport = ref<HTMLElement>()
const project = ref<WorldProject>(createStarterProject(PETERNAKAN_ENTITIES))
const activeLocation = computed(() => project.value.locations.find((item) => item.id === project.value.activeLocationId) ?? project.value.locations[0]!)
const saveState = ref('Lokal di perangkat')
const showLocations = ref(false)
const worldTime = ref(15)
const activeCharacter = ref('farmer')
const characterLoading = ref(false)
const zoomPercent = ref(100)
const joystickTransform = ref('translate(0px, 0px)')
const loadingVisible = ref(true)
const loadingPercent = ref(0)
const loadingLabel = ref('Menyiapkan dunia')
const loadingFailures = ref(0)
let world: WorldRuntime | undefined

onMounted(async () => {
  if (!viewport.value) return
  try {
    const saved = await loadProject(project.value.id, PETERNAKAN_ENTITIES)
    if (saved && validateWorldProject(saved).length === 0) project.value = saved
  } catch { saveState.value = 'Penyimpanan belum tersedia' }
  world = new WorldRuntime(viewport.value, buildPeternakanWorld, updateAssetProgress, project.value)
  world.teleport(activeLocation.value)
})
onBeforeUnmount(() => world?.dispose())

function travel(id: string): void {
  const location = project.value.locations.find((item) => item.id === id)
  if (!location) return
  project.value.activeLocationId = id
  world?.teleport(location)
  showLocations.value = false
}

function updateAssetProgress(progress: WorldAssetProgress): void {
  loadingPercent.value = progress.total > 0
    ? Math.min(100, Math.floor((progress.loaded / progress.total) * 100))
    : 100
  loadingLabel.value = progress.label
  loadingFailures.value = progress.failed ?? 0
  if (progress.loaded >= progress.total) {
    loadingPercent.value = 100
    loadingLabel.value = loadingFailures.value > 0
      ? `${loadingFailures.value} aset gagal; dunia siap`
      : 'Semua aset siap'
    window.setTimeout(() => { loadingVisible.value = false }, 350)
  }
}

function setWorldTime(hour: number): void {
  worldTime.value = hour
  world?.setTime(hour)
}

function zoomView(direction: 'in' | 'out'): void {
  if (!world) return
  const next = direction === 'in' ? Math.min(180, zoomPercent.value + 20) : Math.max(60, zoomPercent.value - 20)
  if (next === zoomPercent.value) return
  zoomPercent.value = next
  world.zoom(direction === 'in' ? 0.85 : 1.18)
}

async function toggleFullscreen(): Promise<void> {
  if (!viewport.value) return
  if (document.fullscreenElement) await document.exitFullscreen()
  else await viewport.value.requestFullscreen?.()
}

async function switchCharacter(id: string): Promise<void> {
  if (!world || id === activeCharacter.value) return
  characterLoading.value = true
  const changed = await world.setPlayerCharacter(id)
  if (changed) activeCharacter.value = id
  characterLoading.value = false
}

function moveJoystick(event: PointerEvent): void {
  const ring = event.currentTarget as HTMLElement
  const rect = ring.getBoundingClientRect(), dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2)
  const distance = Math.hypot(dx, dy), scale = distance > 42 ? 42 / distance : 1
  const x = dx * scale, y = dy * scale
  joystickTransform.value = `translate(${x}px, ${y}px)`
  world?.setMoveInput(x / 42, -y / 42)
}

function releaseJoystick(): void { joystickTransform.value = 'translate(0px, 0px)'; world?.setMoveInput(0, 0) }

async function save(): Promise<void> {
  saveState.value = 'Menyimpan…'
  try { await saveProject(project.value); saveState.value = 'Tersimpan di perangkat' }
  catch { saveState.value = 'Gagal menyimpan' }
}
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Dunia 3D beranda"><span class="brand-mark">D</span><span>Dunia<span class="brand-light">3D</span></span></a>
      <div class="world-meta"><span class="eyebrow">DUNIA AKTIF</span><strong>{{ project.name }}</strong></div>
      <div class="top-actions"><span class="save-status"><i></i>{{ saveState }}</span><button class="save-button" @click="save">Simpan dunia</button><button class="avatar" aria-label="Profil">A</button></div>
    </header>

    <section class="workspace">
      <aside class="sidebar">
        <div class="sidebar-head"><div><span class="eyebrow">JELAJAHI</span><h1>Dunia terbuka</h1></div><button class="icon-button" aria-label="Opsi dunia">···</button></div>
        <div class="location-card"><div class="location-preview"><span>✦</span><span>WORLD / 01</span></div><div class="location-info"><span class="eyebrow">LOKASI SEKARANG</span><h2>{{ activeLocation.name }}</h2><p>{{ activeLocation.description }}</p></div></div>
        <button class="travel-trigger" @click="showLocations = !showLocations"><span class="pin-icon">⌖</span><span><strong>Pindah lokasi</strong><small>Pilih tempat di dunia</small></span><span class="chevron">{{ showLocations ? '⌃' : '⌄' }}</span></button>
        <div v-if="showLocations" class="location-list"><button v-for="location in project.locations" :key="location.id" class="location-option" :class="{ selected: activeLocation.id === location.id }" @click="travel(location.id)"><span class="location-dot"></span><span><strong>{{ location.name }}</strong><small>{{ location.description }}</small></span><span v-if="activeLocation.id === location.id" class="check">✓</span></button></div>
        <div class="sidebar-divider"></div>
        <div class="sidebar-head section-title"><div><span class="eyebrow">RUANG KERJA</span><h2>Mode</h2></div></div>
        <button class="mode-item active"><span class="mode-icon">◉</span><span><strong>Jelajahi</strong><small>Berjalan di dunia</small></span><span class="mode-arrow">↗</span></button>
        <button class="mode-item" disabled><span class="mode-icon">＋</span><span><strong>Bangun</strong><small>Segera hadir</small></span></button>
        <button class="mode-item" disabled><span class="mode-icon">◷</span><span><strong>Kreator</strong><small>Segera hadir</small></span></button>
        <div class="sidebar-footer"><span class="status-pulse"></span><span>Semesta lokal</span><span class="version">ALPHA 0.1</span></div>
      </aside>

      <section class="world-panel">
        <div ref="viewport" class="viewport" aria-label="Viewport dunia 3D">
          <div class="viewport-top"><div class="scene-breadcrumb"><span>Peternakan</span><span>/</span><strong>{{ activeLocation.name }}</strong></div><div class="scene-tools"><button title="Atur ulang tampilan" @click="travel(activeLocation.id)">⌖</button><button title="Tampilan penuh" @click="toggleFullscreen">⛶</button></div></div>
          <label class="character-picker"><span>Karakter</span><select :value="activeCharacter" :disabled="characterLoading" aria-label="Pilih karakter" @change="switchCharacter(($event.target as HTMLSelectElement).value)"><option value="farmer">Petani</option><option value="villager">Warga perempuan</option></select></label>
          <div class="location-toast"><span class="toast-icon">⌖</span><span><strong>{{ activeLocation.name }}</strong><small>{{ activeLocation.description }}</small></span></div>
          <div class="touch-joystick" @pointerdown="(event) => { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); moveJoystick(event) }" @pointermove="(event) => { if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) moveJoystick(event) }" @pointerup="releaseJoystick" @pointercancel="releaseJoystick"><div class="joystick-knob" :style="{ transform: joystickTransform }"></div></div>
          <div class="time-controls"><span class="time-label">{{ String(Math.floor(worldTime) % 24).padStart(2, '0') }}:{{ String(Math.round((worldTime % 1) * 60)).padStart(2, '0') }}</span><input v-model.number="worldTime" aria-label="Waktu dunia" type="range" min="0" max="24" step="0.25" @input="setWorldTime(worldTime)"/><div class="time-presets"><button title="Pagi" @click="setWorldTime(7)">☼</button><button title="Siang" @click="setWorldTime(12)">◉</button><button title="Sore" @click="setWorldTime(17.5)">◷</button><button title="Malam" @click="setWorldTime(21.5)">☾</button></div></div>
          <div class="viewport-bottom"><div class="help-chip"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Bergerak</span><em>·</em><span>Geser untuk memutar kamera</span></div><div class="zoom-tools"><button title="Perkecil" @click="zoomView('out')">−</button><span>{{ zoomPercent }}%</span><button title="Perbesar" @click="zoomView('in')">＋</button></div></div>
          <div class="crosshair">＋</div>
        </div>
        <footer class="world-footer"><span><i class="live-dot"></i> Dunia berjalan</span><span class="coords">{{ activeLocation.position[0] }}, 0, {{ activeLocation.position[2] }}</span><span class="world-footer-right">{{ project.entities.length }} entitas <b>·</b> {{ project.chunks.length }} chunk <b>·</b> World v{{ project.version }}</span></footer>
      </section>
    </section>
    <div v-if="loadingVisible" class="loading-screen" role="status" aria-live="polite">
      <div class="loading-card">
        <span class="loading-kicker">DUNIA3D · PETERNAKAN</span>
        <strong class="loading-title">Menyiapkan dunia</strong>
        <span class="loading-detail">{{ loadingLabel }}</span>
        <div class="loading-track" role="progressbar" :aria-valuenow="loadingPercent" aria-valuemin="0" aria-valuemax="100">
          <span :style="{ width: `${loadingPercent}%` }"></span>
        </div>
        <div class="loading-meta"><span>Aset procedural</span><strong>{{ loadingPercent }}%</strong></div>
      </div>
    </div>
  </main>
</template>
