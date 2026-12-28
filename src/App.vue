<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { WorldRuntime, type CompanionPetKind, type NearbyInteractionTarget, type RuntimeMode, type WorldAssetProgress } from './engine/WorldRuntime'
import type { ChunkStreamStats } from './engine/systems/ChunkSystem'
import type { WorldZoneId } from './worlds/zones'
import type { BuildingInteriorDef } from './worlds/interiors'
import type { NpcDialogueChoice } from './worlds/interactions'
import { buildPeternakanWorld } from './worlds/peternakan/PeternakanWorld'
import { PETERNAKAN_ENTITIES } from './worlds/peternakan/manifest'
import { findCatalogAsset, PETERNAKAN_CATALOG } from './worlds/peternakan/catalog'
import { createRosterCharacter, getAllCharacters, type CharacterRosterEntry } from './worlds/characters/roster'
import CharacterEditorModal from './components/CharacterEditorModal.vue'
import MiniMap from './components/MiniMap.vue'
import { WorldAudioSystem } from './engine/systems/AudioSystem'
import { loadProject, saveProject } from './data/database'
import {
  buildChunksFromEntities,
  createEntityId,
  createStarterProject,
  parseWorldProjectJson,
  serializeWorldProject,
  validateWorldProject,
  type WorldEntity,
  type WorldProject,
} from './domain/project'

const viewport = ref<HTMLElement>()
const importInput = ref<HTMLInputElement>()
const project = ref<WorldProject>(createStarterProject(PETERNAKAN_ENTITIES))
const activeLocation = computed(() => project.value.locations.find((item) => item.id === project.value.activeLocationId) ?? project.value.locations[0]!)
const saveState = ref('Lokal di perangkat')
const showLocations = ref(false)
const mode = ref<RuntimeMode>('explore')
const armedAsset = ref<string | null>(null)
const selectedEntityId = ref<string | null>(null)
const catalogFilter = ref<'all' | 'animal' | 'plant' | 'building'>('all')
const newLocationName = ref('')
const buildMessage = ref('')
const chunkStats = ref<ChunkStreamStats | null>(null)
const activeZoneId = ref<WorldZoneId>('farmstead')
const ZONE_IDS = new Set(['farmstead', 'terraces', 'orchard', 'mill', 'market', 'irrigation'])
const worldTime = ref(15)
const characterList = ref<CharacterRosterEntry[]>(getAllCharacters())
const activeCharacter = ref('farmer')
const characterLoading = ref(false)
const activeInterior = ref<BuildingInteriorDef | null>(null)
const nearbyDoor = ref<BuildingInteriorDef | null>(null)
const nearbyInteract = ref<NearbyInteractionTarget | null>(null)
const dialogue = ref<{ name: string; text: string; choices: NpcDialogueChoice[] } | null>(null)
const petToast = ref<{ emoji: string; sound: string; message: string } | null>(null)
const showCharacterEditor = ref(false)
let petToastTimer: number | undefined
let dialogueCloseTimer: number | undefined
const zoomPercent = ref(100)
const joystickTransform = ref('translate(0px, 0px)')
const joystickActive = ref(false)
const touchSprint = ref(false)
const isTouchDevice = ref(
  typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0),
)

const primaryTouchAction = computed(() => {
  if (nearbyInteract.value && !dialogue.value) {
    return nearbyInteract.value.kind === 'npc'
      ? { kind: 'npc' as const, icon: '💬', label: 'Sapa', accent: 'talk' }
      : { kind: 'animal' as const, icon: '🤚', label: 'Elus', accent: 'pet' }
  }
  if (activeInterior.value) {
    return { kind: 'exit' as const, icon: '🚪', label: 'Keluar', accent: 'door' }
  }
  if (nearbyDoor.value) {
    return { kind: 'enter' as const, icon: '🚪', label: 'Masuk', accent: 'door' }
  }
  return { kind: 'emote' as const, icon: '😊', label: 'Emote', accent: 'default' }
})

function onPrimaryTouchAction(): void {
  const act = primaryTouchAction.value.kind
  if (act === 'npc' || act === 'animal') triggerInteract()
  else if (act === 'enter' || act === 'exit') toggleInterior()
  else {
    showEmoteBar.value = !showEmoteBar.value
    if (showEmoteBar.value) showPetBar.value = false
  }
}

function toggleTouchSprint(): void {
  touchSprint.value = !touchSprint.value
  world?.setSprint(touchSprint.value)
}
const loadingVisible = ref(true)
const loadingPercent = ref(0)
const loadingLabel = ref('Menyiapkan dunia')
const loadingFailures = ref(0)
const sidebarOpen = ref(false)
const showTimePopover = ref(false)
const audioEnabled = ref(false)
const playerPos = ref({ x: 0, z: 5, yaw: 0 })
const audio = new WorldAudioSystem()
let minimapTimer: number | undefined
const photoMode = ref(false)
const showEmoteBar = ref(false)
const showPetBar = ref(false)
const companionPet = ref<CompanionPetKind>('none')
const PET_OPTIONS: Array<{ id: CompanionPetKind; emoji: string; label: string }> = [
  { id: 'none', emoji: '✕', label: 'Off' },
  { id: 'dog', emoji: '🐶', label: 'Anjing' },
  { id: 'cat', emoji: '🐱', label: 'Kucing' },
  { id: 'rabbit', emoji: '🐰', label: 'Kelinci' },
]
const dayPeriodLabel = computed(() => {
  const h = ((worldTime.value % 24) + 24) % 24
  if (h >= 5 && h < 11) return 'Pagi'
  if (h >= 11 && h < 15.5) return 'Siang'
  if (h >= 15.5 && h < 18.5) return 'Sore'
  return 'Malam'
})

function selectCompanionPet(kind: CompanionPetKind): void {
  companionPet.value = kind
  world?.setCompanionPet(kind)
  showPetBar.value = false
}
const QUICK_EMOTES: Array<{ id: string; emoji: string; label: string; pose: string; expression: string; talkStyle?: string }> = [
  { id: 'greet', emoji: '👋', label: 'Sapa', pose: 'greet', expression: 'happy' },
  { id: 'laugh', emoji: '😂', label: 'Ketawa', pose: 'laugh', expression: 'laughing' },
  { id: 'talk', emoji: '💬', label: 'Ngomong', pose: 'explain', expression: 'explaining', talkStyle: 'happy' },
  { id: 'work', emoji: '💪', label: 'Kerja', pose: 'working', expression: 'working' },
  { id: 'shy', emoji: '😊', label: 'Malu', pose: 'idle', expression: 'shy' },
  { id: 'love', emoji: '😍', label: 'Cinta', pose: 'greet', expression: 'love' },
  { id: 'wink', emoji: '😉', label: 'Kedip', pose: 'greet', expression: 'wink' },
  { id: 'surprised', emoji: '😮', label: 'Kaget', pose: 'idle', expression: 'surprised' },
]

function toggleAudio(): void {
  audioEnabled.value = audio.toggle()
  audio.setEnvironment(worldTime.value < 6 || worldTime.value >= 18.5, Boolean(activeInterior.value))
}

function triggerEmote(emote: { pose: string; expression: string; talkStyle?: string }): void {
  world?.triggerPlayerEmote(emote)
  audio.playEmoteChime()
}

function togglePhotoMode(): void {
  photoMode.value = !photoMode.value
  if (photoMode.value) {
    sidebarOpen.value = false
    showTimePopover.value = false
    showEmoteBar.value = false
    closeDialogue()
  }
}

function takeScreenshot(): void {
  if (!world) return
  const dataUrl = world.captureScreenshot()
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `dunia3d-${Date.now()}.png`
  link.click()
}
const uiMode = ref<'compact' | 'classic'>(
  typeof window !== 'undefined' && window.localStorage?.getItem('dunia3d.uiMode') === 'classic'
    ? 'classic'
    : 'compact',
)
const formattedTime = computed(() =>
  `${String(Math.floor(worldTime.value) % 24).padStart(2, '0')}:${String(Math.round((worldTime.value % 1) * 60)).padStart(2, '0')}`,
)
let world: WorldRuntime | undefined

function toggleUiMode(): void {
  uiMode.value = uiMode.value === 'compact' ? 'classic' : 'compact'
  try {
    window.localStorage?.setItem('dunia3d.uiMode', uiMode.value)
  } catch { /* ignore */ }
}

function openLocationsDrawer(): void {
  mode.value = 'explore'
  world?.setMode('explore')
  showLocations.value = true
  sidebarOpen.value = true
}

const selectedEntity = computed(() =>
  selectedEntityId.value ? project.value.entities.find((item) => item.id === selectedEntityId.value) ?? null : null,
)
const filteredCatalog = computed(() =>
  catalogFilter.value === 'all'
    ? PETERNAKAN_CATALOG
    : PETERNAKAN_CATALOG.filter((item) => item.category === catalogFilter.value),
)
const armedAssetLabel = computed(() =>
  armedAsset.value ? findCatalogAsset(armedAsset.value)?.label ?? armedAsset.value : '',
)

function mountWorld(): void {
  if (!viewport.value) return
  world?.dispose()
  world = new WorldRuntime(viewport.value, buildPeternakanWorld, updateAssetProgress, project.value)
  world.setBuildCallbacks({
    onSelect: (id) => {
      selectedEntityId.value = id
      buildMessage.value = id ? `Terpilih: ${id}` : ''
    },
    onPlace: (point) => placeEntityAt(point),
    onMove: (id, point) => moveEntityTo(id, point),
  })
  world.setMode(mode.value)
  world.setPlaceAsset(armedAsset.value)
  world.setChunkStatsCallback((stats) => { chunkStats.value = stats })
  world.setZoneChangeCallback((zoneId) => {
    activeZoneId.value = zoneId
    if (project.value.locations.some((l) => l.id === zoneId)) {
      project.value.activeLocationId = zoneId
    }
  })
  world.setInteriorChangeCallback((state) => {
    const changed = Boolean(activeInterior.value) !== Boolean(state.active)
    activeInterior.value = state.active
    nearbyDoor.value = state.nearby
    if (changed) audio.playDoorSound()
    audio.setEnvironment(worldTime.value < 6 || worldTime.value >= 18.5, Boolean(state.active))
    if (state.active) closeDialogue()
  })
  world.setInteractionTargetCallback((target) => {
    nearbyInteract.value = target
    if (!target && dialogue.value) {
      closeDialogue()
    }
  })
  world.setTime(worldTime.value)
  world.teleport(activeLocation.value)
  chunkStats.value = world.getChunkStats()
}

onMounted(async () => {
  window.addEventListener('keydown', onDoorKeyDown)
  minimapTimer = window.setInterval(() => {
    if (!world || activeInterior.value) return
    playerPos.value = world.getPlayerTransform()
  }, 140)
  if (!viewport.value) return
  try {
    const saved = await loadProject(project.value.id, PETERNAKAN_ENTITIES)
    if (saved && validateWorldProject(saved).length === 0) project.value = saved
  } catch { saveState.value = 'Penyimpanan belum tersedia' }
  mountWorld()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onDoorKeyDown)
  if (minimapTimer !== undefined) window.clearInterval(minimapTimer)
  audio.dispose()
  world?.dispose()
})

function onDoorKeyDown(event: KeyboardEvent): void {
  const key = event.key.toLowerCase()
  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
  if (key === 'escape' && dialogue.value) {
    closeDialogue()
    return
  }
  if (key === 'f' && nearbyInteract.value) {
    triggerInteract()
    return
  }
  if (key === 'e') {
    if (activeInterior.value || nearbyDoor.value) {
      world?.toggleNearestInterior()
    } else if (nearbyInteract.value) {
      triggerInteract()
    }
  }
}

function triggerInteract(): void {
  if (!world) return
  const result = world.interactWithNearby()
  if (!result) return
  if (result.kind === 'npc' && result.dialogue) {
    audio.playDialoguePop()
    if (dialogueCloseTimer) window.clearTimeout(dialogueCloseTimer)
    dialogue.value = {
      name: result.name,
      text: result.dialogue.greeting,
      choices: result.dialogue.choices,
    }
  } else if (result.kind === 'animal' && result.pet) {
    audio.playPetSound(nearbyInteract.value?.speciesKey)
    petToast.value = {
      emoji: result.pet.emoji,
      sound: result.pet.sound,
      message: result.pet.message,
    }
    if (petToastTimer) window.clearTimeout(petToastTimer)
    petToastTimer = window.setTimeout(() => { petToast.value = null }, 2400)
  }
}

function chooseDialogueReply(choice: NpcDialogueChoice): void {
  if (!world || !dialogue.value) return
  world.replyToNpc(choice)
  dialogue.value = {
    ...dialogue.value,
    text: choice.reply,
    choices: choice.close ? [] : dialogue.value.choices,
  }
  if (choice.close) {
    if (dialogueCloseTimer) window.clearTimeout(dialogueCloseTimer)
    dialogueCloseTimer = window.setTimeout(() => {
      dialogue.value = null
    }, 1500)
  }
}

function closeDialogue(): void {
  if (dialogueCloseTimer) window.clearTimeout(dialogueCloseTimer)
  dialogue.value = null
  world?.endDialogue()
}

function toggleInterior(): void {
  world?.toggleNearestInterior()
}

function markDirty(): void {
  project.value.chunks = buildChunksFromEntities(project.value.entities, undefined, project.value.chunks)
  saveState.value = 'Belum disimpan'
  if (world) chunkStats.value = world.getChunkStats()
}

function setMode(next: RuntimeMode): void {
  mode.value = next
  if (next === 'explore') {
    armedAsset.value = null
    selectedEntityId.value = null
    buildMessage.value = ''
  }
  world?.setMode(next)
}

function togglePlaceAsset(assetId: string): void {
  const next = armedAsset.value === assetId ? null : assetId
  armedAsset.value = next
  selectedEntityId.value = null
  world?.setPlaceAsset(next)
  buildMessage.value = next ? `Klik tanah untuk menaruh ${findCatalogAsset(next)?.label ?? next}` : ''
}

function placeEntityAt(point: [number, number, number]): void {
  if (!armedAsset.value || !world) return
  const def = findCatalogAsset(armedAsset.value)
  if (!def) return
  const seed = Math.floor(Math.random() * 10_000)
  const entity: WorldEntity = {
    id: createEntityId(def.asset),
    type: def.type,
    asset: def.asset,
    position: point,
    scale: def.defaultScale,
    variant: seed % 6,
    seed,
    data: def.defaultData
      ? {
          ...structuredClone(def.defaultData),
          ...(def.type === 'animal' ? { region: [point[0] - 6, point[0] + 6, point[2] - 6, point[2] + 6] as [number, number, number, number] } : {}),
        }
      : undefined,
  }
  project.value.entities.push(entity)
  markDirty()
  world.spawnEntity(entity)
  world.selectEntity(entity.id)
  selectedEntityId.value = entity.id
  armedAsset.value = null
  world.setPlaceAsset(null)
  buildMessage.value = `${def.label} ditambahkan (${entity.id})`
}

function moveEntityTo(id: string, point: [number, number, number]): void {
  const entity = project.value.entities.find((item) => item.id === id)
  if (!entity || !world) return
  const baseY = entity.data?.baseY ?? 0
  entity.position = [point[0], baseY, point[2]]
  if (entity.type === 'animal') {
    entity.data = {
      ...entity.data,
      region: [point[0] - 6, point[0] + 6, point[2] - 6, point[2] + 6],
    }
    if (entity.data.waterArea) {
      const { x, z, radius } = entity.data.waterArea
      if (Math.hypot(point[0] - x, point[2] - z) > radius) delete entity.data.waterArea
    }
  }
  markDirty()
  world.updateEntityTransform(entity)
  buildMessage.value = `Dipindah ke ${point[0]}, ${point[2]}`
}

function rotateSelected(deltaDeg: number): void {
  const entity = selectedEntity.value
  if (!entity || !world) return
  entity.rotationY = Number(((entity.rotationY ?? 0) + (deltaDeg * Math.PI) / 180).toFixed(4))
  markDirty()
  world.updateEntityTransform(entity)
}

function deleteSelected(): void {
  const entity = selectedEntity.value
  if (!entity || !world) return
  const idx = project.value.entities.findIndex((item) => item.id === entity.id)
  if (idx >= 0) project.value.entities.splice(idx, 1)
  world.removeEntity(entity.id)
  selectedEntityId.value = null
  markDirty()
  buildMessage.value = `Dihapus: ${entity.id}`
}

function clearSelection(): void {
  selectedEntityId.value = null
  armedAsset.value = null
  world?.setPlaceAsset(null)
  world?.selectEntity(null)
  buildMessage.value = ''
}

function addLocationAtPlayer(): void {
  if (!world) return
  const name = newLocationName.value.trim() || `Lokasi ${project.value.locations.length + 1}`
  const pos = world.getPlayerPosition()
  const id = createEntityId('loc')
  project.value.locations.push({
    id,
    name,
    description: `Titik tersimpan (${pos[0]}, ${pos[2]})`,
    position: pos,
  })
  project.value.activeLocationId = id
  newLocationName.value = ''
  saveState.value = 'Belum disimpan'
  buildMessage.value = `Lokasi '${name}' ditambahkan`
}

function removeLocation(id: string): void {
  if (project.value.locations.length <= 1) return
  const idx = project.value.locations.findIndex((item) => item.id === id)
  if (idx < 0) return
  project.value.locations.splice(idx, 1)
  if (project.value.activeLocationId === id) {
    project.value.activeLocationId = project.value.locations[0]!.id
  }
  saveState.value = 'Belum disimpan'
}

function exportJson(): void {
  const json = serializeWorldProject(project.value)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${project.value.id}.dunia3d.json`
  link.click()
  URL.revokeObjectURL(url)
  buildMessage.value = 'Proyek diekspor ke JSON'
}

function triggerImport(): void {
  importInput.value?.click()
}

async function onImportFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const text = await file.text()
  const { project: parsed, errors } = parseWorldProjectJson(text, PETERNAKAN_ENTITIES)
  if (!parsed) {
    buildMessage.value = `Impor gagal: ${errors[0] ?? 'Format tidak valid'}`
    return
  }
  project.value = parsed
  selectedEntityId.value = null
  armedAsset.value = null
  loadingVisible.value = true
  mountWorld()
  await save()
  buildMessage.value = `Impor OK: ${parsed.entities.length} entitas`
}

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
  audio.setEnvironment(hour < 6 || hour >= 18.5, Boolean(activeInterior.value))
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
  if (document.fullscreenElement) {
    try { (screen.orientation as { unlock?: () => void }).unlock?.() } catch { /* ignore */ }
    await document.exitFullscreen()
  } else {
    await viewport.value.requestFullscreen?.()
    try {
      await (screen.orientation as { lock?: (o: string) => Promise<void> }).lock?.('landscape')
    } catch { /* ignore when unsupported */ }
  }
}

async function switchCharacter(id: string): Promise<void> {
  if (!world || id === activeCharacter.value) return
  characterLoading.value = true
  world.registerCharacterFactory(id, () => createRosterCharacter(id))
  const changed = await world.setPlayerCharacter(id)
  if (changed) activeCharacter.value = id
  characterLoading.value = false
}

async function onCharacterSaved(entry: CharacterRosterEntry): Promise<void> {
  characterList.value = getAllCharacters()
  if (world) {
    world.registerCharacterFactory(entry.id, () => createRosterCharacter(entry.id))
    characterLoading.value = true
    const changed = await world.setPlayerCharacter(entry.id)
    if (changed) activeCharacter.value = entry.id
    characterLoading.value = false
  }
  showCharacterEditor.value = false
}

async function onCharacterDeleted(deletedId: string): Promise<void> {
  characterList.value = getAllCharacters()
  if (activeCharacter.value === deletedId) {
    const fallback = characterList.value[0]?.id ?? 'farmer'
    await switchCharacter(fallback)
  }
}

function moveJoystick(event: PointerEvent): void {
  joystickActive.value = true
  const ring = event.currentTarget as HTMLElement
  const rect = ring.getBoundingClientRect(), dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2)
  const distance = Math.hypot(dx, dy), scale = distance > 42 ? 42 / distance : 1
  const x = dx * scale, y = dy * scale
  joystickTransform.value = `translate(${x}px, ${y}px)`
  world?.setMoveInput(x / 42, -y / 42)
}

function releaseJoystick(): void { joystickActive.value = false; joystickTransform.value = 'translate(0px, 0px)'; world?.setMoveInput(0, 0) }

async function save(): Promise<void> {
  saveState.value = 'Menyimpan…'
  try {
    project.value.chunks = buildChunksFromEntities(project.value.entities, undefined, project.value.chunks)
    await saveProject(project.value)
    saveState.value = 'Tersimpan di perangkat'
  } catch { saveState.value = 'Gagal menyimpan' }
}
</script>

<template>
  <main class="app-shell" :data-ui="uiMode" :class="{ 'photo-mode': photoMode }">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Dunia 3D beranda"><span class="brand-mark">D</span><span>Dunia<span class="brand-light">3D</span></span></a>
      <span class="topbar-divider" aria-hidden="true"></span>
      <div class="world-meta"><span class="eyebrow">DUNIA AKTIF</span><strong>{{ project.name }}</strong></div>
      <div class="top-actions">
        <span class="save-status" :class="{ dirty: saveState === 'Belum disimpan' }"><i></i>{{ saveState }}</span>
        <button class="save-button" @click="save">
          <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          <span>Simpan dunia</span>
        </button>
        <button class="avatar" aria-label="Profil">A</button>
      </div>
    </header>

    <section class="workspace">
      <aside id="world-sidebar" class="sidebar" :class="{ 'is-open': sidebarOpen }">
        <div class="sidebar-head"><div><span class="eyebrow accent">{{ mode === 'build' ? 'BANGUN DUNIA' : 'JELAJAHI' }}</span><h1>{{ mode === 'build' ? 'Builder Mode' : 'Dunia terbuka' }}</h1></div></div>

        <template v-if="mode === 'explore'">
          <div class="location-card"><div class="location-preview"><span>✦</span><span>WORLD / 01</span></div><div class="location-info"><span class="eyebrow">LOKASI SEKARANG</span><h2>{{ activeLocation.name }}</h2><p>{{ activeLocation.description }}</p></div></div>
          <button class="travel-trigger" @click="showLocations = !showLocations"><span class="pin-icon">⌖</span><span><strong>Pindah lokasi</strong><small>Pilih tempat di dunia</small></span><span class="chevron">{{ showLocations ? '⌃' : '⌄' }}</span></button>
          <div v-if="showLocations" class="location-list">
            <div v-for="location in project.locations" :key="location.id" class="location-row">
              <button class="location-option" :class="{ selected: activeLocation.id === location.id }" @click="travel(location.id)"><span class="location-dot" :class="{ active: activeZoneId === location.id }"></span><span><strong>{{ location.name }} <em v-if="ZONE_IDS.has(location.id)" class="zone-pill" :class="{ live: activeZoneId === location.id }">{{ activeZoneId === location.id ? 'Aktif' : 'Siluet' }}</em></strong><small>{{ location.description }}</small></span><span v-if="activeLocation.id === location.id" class="check">✓</span></button>
              <button v-if="project.locations.length > 1" class="location-remove" title="Hapus lokasi" @click="removeLocation(location.id)">×</button>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="builder-panel">
            <div class="builder-tabs">
              <button :class="{ active: catalogFilter === 'all' }" @click="catalogFilter = 'all'">Semua</button>
              <button :class="{ active: catalogFilter === 'animal' }" @click="catalogFilter = 'animal'">Hewan</button>
              <button :class="{ active: catalogFilter === 'plant' }" @click="catalogFilter = 'plant'">Pohon</button>
              <button :class="{ active: catalogFilter === 'building' }" @click="catalogFilter = 'building'">Bangun</button>
            </div>
            <div class="catalog-grid">
              <button
                v-for="item in filteredCatalog"
                :key="item.asset"
                class="catalog-item"
                :class="{ armed: armedAsset === item.asset }"
                @click="togglePlaceAsset(item.asset)"
              >{{ item.label }}</button>
            </div>

            <div v-if="selectedEntity" class="inspector-card">
              <div class="inspector-head"><span class="eyebrow">TERPILIH</span><strong>{{ selectedEntity.id }}</strong></div>
              <small>{{ selectedEntity.asset }} · ({{ selectedEntity.position[0] }}, {{ selectedEntity.position[2] }})</small>
              <div class="inspector-actions">
                <button title="Putar kiri" @click="rotateSelected(-45)">↺ 45°</button>
                <button title="Putar kanan" @click="rotateSelected(45)">↻ 45°</button>
                <button @click="clearSelection">Batal</button>
                <button class="danger" @click="deleteSelected">Hapus</button>
              </div>
            </div>

            <div class="builder-section">
              <span class="eyebrow">TITIK LOKASI</span>
              <div class="inline-form">
                <input v-model="newLocationName" type="text" placeholder="Nama lokasi baru" @keyup.enter="addLocationAtPlayer" />
                <button @click="addLocationAtPlayer">＋</button>
              </div>
            </div>

            <div class="builder-section">
              <span class="eyebrow">PROYEK JSON</span>
              <div class="io-actions">
                <button @click="exportJson">
                  <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  <span>Ekspor JSON</span>
                </button>
                <button @click="triggerImport">
                  <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  <span>Impor JSON</span>
                </button>
                <input ref="importInput" type="file" accept=".json,application/json" hidden @change="onImportFile" />
              </div>
            </div>
            <p v-if="buildMessage" class="build-msg">{{ buildMessage }}</p>
          </div>
        </template>

        <div class="sidebar-divider"></div>
        <div class="sidebar-head section-title"><div><span class="eyebrow">RUANG KERJA</span><h2>Mode</h2></div></div>
        <button class="mode-item" :class="{ active: mode === 'explore' }" @click="setMode('explore')"><span class="mode-icon">◉</span><span><strong>Jelajahi</strong><small>Berjalan di dunia</small></span><span class="mode-arrow">↗</span></button>
        <button class="mode-item" :class="{ active: mode === 'build' }" @click="setMode('build')"><span class="mode-icon">＋</span><span><strong>Bangun</strong><small>Tambah, geser, hapus</small></span><span class="mode-arrow">↗</span></button>
        <button class="mode-item" disabled><span class="mode-icon">◷</span><span><strong>Kreator</strong><small>Segera hadir</small></span></button>
        <div class="ui-switch-row">
          <span>Tampilan: <strong>{{ uiMode === 'compact' ? 'Ringkas' : 'Klasik' }}</strong></span>
          <button @click="toggleUiMode">{{ uiMode === 'compact' ? 'Pakai Klasik' : 'Pakai Ringkas' }}</button>
        </div>
        <div class="sidebar-footer"><span class="status-pulse"></span><span>Semesta lokal</span><span class="version">ALPHA 0.2</span></div>
      </aside>
      <div v-if="sidebarOpen" class="compact-drawer-backdrop" @click="sidebarOpen = false"></div>

      <section class="world-panel">
        <div ref="viewport" class="viewport" :class="{ 'build-cursor': mode === 'build' && armedAsset }" aria-label="Viewport dunia 3D">
          <div class="compact-hud-top">
            <div class="compact-cluster">
              <button class="compact-icon-btn" :aria-expanded="sidebarOpen" aria-controls="world-sidebar" :title="sidebarOpen ? 'Tutup menu' : 'Buka menu'" @click="sidebarOpen = !sidebarOpen">☰</button>
              <button class="compact-btn compact-location-btn" :title="activeLocation.description" @click="openLocationsDrawer">
                <span class="compact-brand-mark">D</span>
                <span class="compact-location-text">{{ mode === 'build' ? (armedAsset ? `Taruh: ${armedAssetLabel}` : 'Mode Bangun') : activeLocation.name }}</span>
              </button>
            </div>
            <div class="compact-cluster">
              <div v-if="mode === 'explore'" class="compact-pill compact-char-pill">
                <select :value="activeCharacter" :disabled="characterLoading" aria-label="Pilih karakter" @change="switchCharacter(($event.target as HTMLSelectElement).value)">
                  <option v-for="char in characterList" :key="char.id" :value="char.id">{{ char.label }}</option>
                </select>
                <button class="compact-char-edit" title="Kustomisasi & tambah karakter" @click="showCharacterEditor = true">✎</button>
              </div>
              <button class="compact-btn accent" :class="{ dirty: saveState === 'Belum disimpan' }" :title="saveState" @click="save">
                <i class="compact-dot"></i>
                <span class="compact-save-text">Simpan</span>
              </button>
              <button class="compact-icon-btn compact-reset-btn" title="Atur ulang tampilan" @click="travel(activeLocation.id)">
                <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
              </button>
              <button class="compact-icon-btn" :title="audioEnabled ? 'Matikan suara alam & efek' : 'Aktifkan suara alam & efek'" @click="toggleAudio">{{ audioEnabled ? '🔊' : '🔇' }}</button>
              <button class="compact-icon-btn" title="Mode Foto (sembunyikan UI)" @click="togglePhotoMode">📷</button>
              <button class="compact-icon-btn" title="Tampilan penuh" @click="toggleFullscreen">
                <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
              </button>
            </div>
          </div>
          <div class="viewport-top">
            <button class="sidebar-toggle" :aria-expanded="sidebarOpen" aria-controls="world-sidebar" :aria-label="sidebarOpen ? 'Sembunyikan menu samping' : 'Tampilkan menu samping'" @click="sidebarOpen = !sidebarOpen">{{ sidebarOpen ? '☰ Tutup' : '☰ Menu' }}</button>
            <div class="scene-breadcrumb"><span>Peternakan</span><span>/</span><strong>{{ mode === 'build' ? (armedAsset ? `Taruh: ${armedAssetLabel}` : 'Mode Bangun') : activeLocation.name }}</strong></div>
            <div class="scene-tools">
              <button title="Atur ulang tampilan" @click="travel(activeLocation.id)">
                <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
              </button>
              <button title="Mode Foto (sembunyikan UI)" @click="togglePhotoMode">📷</button>
              <button title="Tampilan penuh" @click="toggleFullscreen">
                <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
              </button>
            </div>
          </div>
          <div v-if="mode === 'explore'" class="character-picker">
            <label class="character-picker-label">
              <span>Karakter</span>
              <select :value="activeCharacter" :disabled="characterLoading" aria-label="Pilih karakter" @change="switchCharacter(($event.target as HTMLSelectElement).value)">
                <option v-for="char in characterList" :key="char.id" :value="char.id">{{ char.label }} · {{ char.role }}</option>
              </select>
            </label>
            <button class="character-edit-btn" title="Kustomisasi & tambah karakter" @click="showCharacterEditor = true">✎ Kustom</button>
          </div>
          <div v-if="mode === 'build'" class="build-hint">{{ armedAsset ? `Klik tanah untuk menaruh ${armedAssetLabel}` : selectedEntity ? `Klik tanah untuk memindahkan ${selectedEntity.id}` : 'Klik objek untuk memilih / pilih aset di panel' }}</div>
          <div v-if="mode === 'explore'" class="location-toast"><span class="toast-icon">⌖</span><span><strong>{{ activeLocation.name }}</strong><small>{{ activeLocation.description }}</small></span></div>
          <div v-if="petToast" class="pet-toast" role="status" aria-live="polite">
            <span class="pet-toast-emoji">{{ petToast.emoji }}</span>
            <span><strong>{{ petToast.sound }}</strong> {{ petToast.message }}</span>
          </div>
          <div v-if="dialogue" class="npc-dialogue" role="dialog" :aria-label="`Dialog dengan ${dialogue.name}`">
            <div class="npc-dialogue-head">
              <strong>{{ dialogue.name }}</strong>
              <button class="npc-dialogue-close" aria-label="Tutup dialog" @click="closeDialogue">×</button>
            </div>
            <p class="npc-dialogue-text">{{ dialogue.text }}</p>
            <div v-if="dialogue.choices.length" class="npc-dialogue-choices">
              <button
                v-for="(choice, idx) in dialogue.choices"
                :key="idx"
                class="npc-choice-btn"
                @click="chooseDialogueReply(choice)"
              >{{ choice.label }}</button>
            </div>
          </div>
          <div v-if="activeInterior || nearbyDoor || (nearbyInteract && !dialogue)" class="door-prompt">
            <button v-if="nearbyInteract && !dialogue" class="door-prompt-btn interact" @click="triggerInteract">
              <span v-if="nearbyInteract.kind === 'npc'">💬 Sapa {{ nearbyInteract.label }} <kbd>{{ nearbyDoor ? 'F' : 'E' }}</kbd></span>
              <span v-else>🤚 Elus {{ nearbyInteract.label }} <kbd>{{ nearbyDoor ? 'F' : 'E' }}</kbd></span>
            </button>
            <button v-if="activeInterior || nearbyDoor" class="door-prompt-btn" @click="toggleInterior">
              <span v-if="activeInterior">← Keluar dari {{ activeInterior.label }} <kbd>E</kbd></span>
              <span v-else>Masuk {{ nearbyDoor?.label }} <kbd>E</kbd></span>
            </button>
          </div>
          <MiniMap
            v-if="mode === 'explore' && !photoMode && !activeInterior"
            :player-x="playerPos.x"
            :player-z="playerPos.z"
            :player-yaw="playerPos.yaw"
            :active-zone-id="activeZoneId"
            @select-zone="travel"
          />
          <div v-if="photoMode" class="photo-mode-bar">
            <button class="photo-bar-btn" title="Simpan tangkapan layar PNG" @click="takeScreenshot">📸 Simpan Foto</button>
            <button class="photo-bar-btn exit" @click="togglePhotoMode">✕ Keluar Mode Foto</button>
          </div>
          <div v-if="mode === 'explore' && !photoMode" class="emote-dock">
            <div v-if="showPetBar" class="emote-popover pet-popover">
              <button
                v-for="p in PET_OPTIONS"
                :key="p.id"
                class="emote-btn"
                :class="{ active: companionPet === p.id }"
                :title="`Ajak ${p.label}`"
                @click="selectCompanionPet(p.id)"
              >
                <span>{{ p.emoji }}</span>
                <small>{{ p.label }}</small>
              </button>
            </div>
            <div v-if="showEmoteBar" class="emote-popover">
              <button
                v-for="em in QUICK_EMOTES"
                :key="em.id"
                class="emote-btn"
                :title="em.label"
                @click="triggerEmote(em)"
              >
                <span>{{ em.emoji }}</span>
                <small>{{ em.label }}</small>
              </button>
            </div>
            <div class="dock-toggle-row">
              <button class="compact-icon-btn emote-toggle" :class="{ active: showPetBar || companionPet !== 'none' }" title="Hewan pengikut (Follow Pet)" @click="showPetBar = !showPetBar; if (showPetBar) showEmoteBar = false">🐾</button>
              <button class="compact-icon-btn emote-toggle" :class="{ active: showEmoteBar }" title="Emote & ekspresi cepat" @click="showEmoteBar = !showEmoteBar; if (showEmoteBar) showPetBar = false">😊</button>
            </div>
          </div>
          <div class="touch-joystick" :class="{ 'is-active': joystickActive, 'is-touch-visible': isTouchDevice && mode === 'explore' && !photoMode }" @pointerdown="(event) => { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); moveJoystick(event) }" @pointermove="(event) => { if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) moveJoystick(event) }" @pointerup="releaseJoystick" @pointercancel="releaseJoystick"><div class="joystick-knob" :style="{ transform: joystickTransform }"></div></div>
          <div v-if="mode === 'explore' && !photoMode" class="touch-action-pad" :class="{ 'is-touch-visible': isTouchDevice }">
            <button
              class="touch-orb mini pet-orb"
              :class="{ active: showPetBar || companionPet !== 'none' }"
              title="Hewan pengikut"
              @click="showPetBar = !showPetBar; if (showPetBar) showEmoteBar = false"
            >🐾</button>
            <button
              v-if="nearbyInteract && (activeInterior || nearbyDoor)"
              class="touch-orb secondary door"
              :title="activeInterior ? 'Keluar' : 'Masuk'"
              @click="toggleInterior"
            >
              <span>🚪</span>
              <small>{{ activeInterior ? 'Keluar' : 'Masuk' }}</small>
            </button>
            <button
              v-else
              class="touch-orb secondary"
              :class="{ active: touchSprint }"
              title="Lari cepat"
              @click="toggleTouchSprint"
            >
              <span>🏃</span>
              <small>{{ touchSprint ? 'Jalan' : 'Lari' }}</small>
            </button>
            <button
              class="touch-orb primary"
              :class="`accent-${primaryTouchAction.accent}`"
              :aria-label="primaryTouchAction.label"
              @click="onPrimaryTouchAction"
            >
              <span>{{ primaryTouchAction.icon }}</span>
              <small>{{ primaryTouchAction.label }}</small>
            </button>
          </div>
          <div class="time-controls"><span class="time-label">{{ String(Math.floor(worldTime) % 24).padStart(2, '0') }}:{{ String(Math.round((worldTime % 1) * 60)).padStart(2, '0') }}</span><input v-model.number="worldTime" aria-label="Waktu dunia" type="range" min="0" max="24" step="0.25" @input="setWorldTime(worldTime)"/><div class="time-presets"><button title="Pagi" @click="setWorldTime(7)">☼</button><button title="Siang" @click="setWorldTime(12)">◉</button><button title="Sore" @click="setWorldTime(17.5)">◷</button><button title="Malam" @click="setWorldTime(21.5)">☾</button></div></div>
          <div class="viewport-bottom">
            <div class="help-chip"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Bergerak</span><em>·</em><span>{{ mode === 'build' ? 'Klik objek / tanah untuk membangun' : 'Geser untuk memutar kamera' }}</span></div>
            <div class="zoom-tools"><button title="Perkecil" @click="zoomView('out')">−</button><span>{{ zoomPercent }}%</span><button title="Perbesar" @click="zoomView('in')">＋</button></div>
            <div class="compact-bottom-right">
              <span class="compact-pill compact-stats-chip">{{ chunkStats ? `${chunkStats.loadedEntities}/${chunkStats.totalEntities}` : project.entities.length }} ent · {{ chunkStats ? `${chunkStats.loadedChunks}/${chunkStats.totalChunks}` : project.chunks.length }} chk</span>
              <button class="compact-btn" :title="'Atur waktu dunia'" @click="showTimePopover = !showTimePopover">◷ {{ formattedTime }} · {{ dayPeriodLabel }}</button>
              <div class="compact-zoom-pill">
                <button title="Perkecil" @click="zoomView('out')">−</button>
                <span>{{ zoomPercent }}%</span>
                <button title="Perbesar" @click="zoomView('in')">＋</button>
              </div>
              <div v-if="showTimePopover" class="compact-time-popover">
                <div class="compact-time-head"><span>Waktu dunia</span><strong>{{ formattedTime }}</strong></div>
                <input v-model.number="worldTime" aria-label="Waktu dunia" type="range" min="0" max="24" step="0.25" @input="setWorldTime(worldTime)" />
                <div class="compact-time-presets">
                  <button title="Pagi" @click="setWorldTime(7)">☼ Pagi</button>
                  <button title="Siang" @click="setWorldTime(12)">◉ Siang</button>
                  <button title="Sore" @click="setWorldTime(17.5)">◷ Sore</button>
                  <button title="Malam" @click="setWorldTime(21.5)">☾ Malam</button>
                </div>
              </div>
            </div>
          </div>
          <div v-if="mode === 'explore'" class="crosshair">＋</div>
        </div>
        <footer class="world-footer"><span class="status-chip"><i class="live-dot"></i> Dunia berjalan</span><span class="coords">{{ activeLocation.position[0] }}, 0, {{ activeLocation.position[2] }}</span><span class="world-footer-right">{{ chunkStats ? `${chunkStats.loadedEntities}/${chunkStats.totalEntities} entitas` : `${project.entities.length} entitas` }} <b>·</b> {{ chunkStats ? `${chunkStats.loadedChunks}/${chunkStats.totalChunks} chunk` : `${project.chunks.length} chunk` }} <b>·</b> World v{{ project.version }}</span></footer>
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
    <CharacterEditorModal
      :open="showCharacterEditor"
      :initial-id="activeCharacter"
      @close="showCharacterEditor = false"
      @saved="onCharacterSaved"
      @deleted="onCharacterDeleted"
    />
  </main>
</template>
