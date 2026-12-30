<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { WorldRuntime, type CameraPreset, type CompanionPetKind, type GraphicsQuality, type MountTarget, type NearbyFurnitureTarget, type NearbyInteractionTarget, type PlayerPosture, type RenderStats, type RuntimeMode, type WorldAssetProgress } from './engine/WorldRuntime'
import type { ChunkStreamStats } from './engine/systems/ChunkSystem'
import type { WorldZoneId } from './worlds/zones'
import type { HuntingState, HuntingWeaponId } from './worlds/zones/hunting'
import HuntingHud from './components/HuntingHud.vue'
import type { BuildingInteriorDef } from './worlds/interiors'
import type { NpcDialogueChoice } from './worlds/interactions'
import { buildPeternakanWorld } from './worlds/peternakan/PeternakanWorld'
import { PETERNAKAN_ENTITIES } from './worlds/peternakan/manifest'
import { findCatalogAsset, PETERNAKAN_CATALOG } from './worlds/peternakan/catalog'
import { createRosterCharacter, exportCharacterState, getAllCharacters, importCharacterState, type CharacterRosterEntry } from './worlds/characters/roster'
import {
  Armchair,
  ArrowUpFromLine,
  BedDouble,
  Camera,
  Cat,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Compass,
  Dog,
  DoorOpen,
  Dumbbell,
  Focus,
  Footprints,
  Hand,
  Heart,
  Laugh,
  LayoutGrid,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Music,
  Navigation,
  PawPrint,
  Pencil,
  Rabbit,
  Save,
  Smile,
  Sparkles,
  Sun,
  Sunrise,
  Unlock,
  User,
  Video,
  Volume2,
  VolumeX,
  Eye,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from '@lucide/vue'
import CharacterEditorModal from './components/CharacterEditorModal.vue'
import HomeScreen from './components/HomeScreen.vue'
import HouseBuilderView from './components/HouseBuilderView.vue'
import MiniMap from './components/MiniMap.vue'
import InteractionBar from './components/InteractionBar.vue'
import {
  ITEM_LABELS,
  addSocialXp,
  getNpcFavoriteBonus,
  loadSocialState,
  pickGiftFromInventory,
  pickNextMission,
  progressMission,
  saveSocialState,
  type CompanionCommand,
  type MissionKind,
  type ShopItemDef,
  type SocialState,
} from './worlds/interactions'
import { WorldAudioSystem } from './engine/systems/AudioSystem'
import type { WeatherKind, WeatherPhase } from './engine/systems/AtmosphereSystem'
import {
  buildActivityItems,
  loadActivityProgress,
  saveActivityProgress,
  type ActivityId,
} from './worlds/activities/ActivitySystem'
import {
  CanvasVideoRecorder,
  downloadBlob,
  type CameraKeyframe,
  type VideoAspectPreset,
} from './engine/systems/CreatorSystem'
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
const catalogFilter = ref<'all' | 'animal' | 'plant' | 'building' | 'vehicle'>('all')
const snapGrid = ref<0 | 0.5 | 1 | 2>(0)
const newLocationName = ref('')
const buildMessage = ref('')

type BuildAction =
  | { kind: 'add'; entity: WorldEntity }
  | { kind: 'remove'; entity: WorldEntity }
  | { kind: 'update'; before: WorldEntity; after: WorldEntity }

const undoStack = ref<BuildAction[]>([])
const redoStack = ref<BuildAction[]>([])
const canUndo = computed(() => undoStack.value.length > 0)
const canRedo = computed(() => redoStack.value.length > 0)
const MAX_BUILD_HISTORY = 50

function pushBuildAction(action: BuildAction): void {
  undoStack.value.push(action)
  if (undoStack.value.length > MAX_BUILD_HISTORY) undoStack.value.shift()
  redoStack.value = []
}

function snapCoord(value: number): number {
  const step = snapGrid.value
  if (!step) return Number(value.toFixed(2))
  return Number((Math.round(value / step) * step).toFixed(2))
}

function snapPoint(point: [number, number, number]): [number, number, number] {
  return [snapCoord(point[0]), point[1], snapCoord(point[2])]
}

function applyBuildEntity(entity: WorldEntity): void {
  const cloned = structuredClone(entity)
  const idx = project.value.entities.findIndex((item) => item.id === cloned.id)
  if (idx >= 0) project.value.entities[idx] = cloned
  else project.value.entities.push(cloned)
  if (world) {
    if (!world.updateEntityTransform(cloned)) world.spawnEntity(cloned)
    world.selectEntity(cloned.id)
  }
  selectedEntityId.value = cloned.id
}

function undoBuild(): void {
  const action = undoStack.value.pop()
  if (!action) return
  redoStack.value.push(action)
  if (action.kind === 'add') {
    const idx = project.value.entities.findIndex((item) => item.id === action.entity.id)
    if (idx >= 0) project.value.entities.splice(idx, 1)
    world?.removeEntity(action.entity.id)
    if (selectedEntityId.value === action.entity.id) {
      selectedEntityId.value = null
      world?.selectEntity(null)
    }
    buildMessage.value = `Undo tambah: ${action.entity.id}`
  } else if (action.kind === 'remove') {
    applyBuildEntity(action.entity)
    buildMessage.value = `Undo hapus: ${action.entity.id}`
  } else {
    applyBuildEntity(action.before)
    buildMessage.value = `Undo ubah: ${action.before.id}`
  }
  markDirty()
}

function redoBuild(): void {
  const action = redoStack.value.pop()
  if (!action) return
  undoStack.value.push(action)
  if (action.kind === 'add') {
    applyBuildEntity(action.entity)
    buildMessage.value = `Redo tambah: ${action.entity.id}`
  } else if (action.kind === 'remove') {
    const idx = project.value.entities.findIndex((item) => item.id === action.entity.id)
    if (idx >= 0) project.value.entities.splice(idx, 1)
    world?.removeEntity(action.entity.id)
    if (selectedEntityId.value === action.entity.id) {
      selectedEntityId.value = null
      world?.selectEntity(null)
    }
    buildMessage.value = `Redo hapus: ${action.entity.id}`
  } else {
    applyBuildEntity(action.after)
    buildMessage.value = `Redo ubah: ${action.after.id}`
  }
  markDirty()
}
const chunkStats = ref<ChunkStreamStats | null>(null)
const activeZoneId = ref<WorldZoneId>('farmstead')
const ZONE_IDS = new Set(['farmstead', 'terraces', 'orchard', 'mill', 'market', 'irrigation', 'city', 'forest'])
const huntingState = ref<HuntingState>({
  level: 1,
  xp: 0,
  coins: 0,
  kills: 0,
  equippedWeapon: 'slingshot',
  xpToNext: 50,
  cooldownRemaining: 0,
  lastMessage: '',
  hp: 100,
  maxHp: 100,
  hurtFlash: 0,
})
function selectHuntingWeapon(id: HuntingWeaponId): void {
  world?.selectHuntingWeapon(id)
}
function fireHuntingWeapon(): void {
  world?.fireHuntingWeapon()
}
const worldTime = ref(15)
const weather = ref<WeatherKind>('clear')
const weatherPhase = ref<WeatherPhase>('clear')
const timeMenuOpen = ref(false)
const timeControlsRef = ref<HTMLElement | null>(null)

function onOutsideTimePointerDown(event: PointerEvent): void {
  if (!timeMenuOpen.value) return
  const target = event.target as Node | null
  if (timeControlsRef.value && target && !timeControlsRef.value.contains(target)) {
    timeMenuOpen.value = false
  }
}
const showActivities = ref(false)
const activityProgress = ref<Record<ActivityId, number>>(loadActivityProgress())
const activityItems = computed(() => buildActivityItems(activityProgress.value))
const activityDoneCount = computed(() => activityItems.value.filter((item) => item.done).length)
const activityToast = ref<string | null>(null)
let activityToastTimer: number | undefined

const weatherLabel = computed(() => {
  if (weatherPhase.value === 'overcast') return 'Mendung'
  if (weatherPhase.value === 'rain') return 'Hujan'
  return weather.value === 'auto' ? 'Auto' : 'Cerah'
})

function bumpActivity(id: ActivityId): void {
  const item = activityItems.value.find((a) => a.id === id)
  if (!item || item.done) return
  const next = Math.min(item.target, (activityProgress.value[id] ?? 0) + 1)
  activityProgress.value = { ...activityProgress.value, [id]: next }
  saveActivityProgress(activityProgress.value)
  if (next >= item.target) {
    activityToast.value = `Selesai: ${item.label}!`
    if (activityToastTimer) window.clearTimeout(activityToastTimer)
    activityToastTimer = window.setTimeout(() => { activityToast.value = null }, 2800)
  }
}

function toggleWeather(): void {
  const next: WeatherKind = weather.value === 'auto' ? 'rain' : weather.value === 'rain' ? 'clear' : 'auto'
  weather.value = next
  world?.setWeather(next)
}
const characterList = ref<CharacterRosterEntry[]>(getAllCharacters())
const activeCharacter = ref('farmer')
const characterLoading = ref(false)
const activeInterior = ref<BuildingInteriorDef | null>(null)
const nearbyDoor = ref<BuildingInteriorDef | null>(null)
const nearbyInteract = ref<NearbyInteractionTarget | null>(null)
const dialogue = ref<{ name: string; text: string; choices: NpcDialogueChoice[] } | null>(null)
const petToast = ref<{ emoji: string; sound: string; message: string } | null>(null)
const social = ref<SocialState>(loadSocialState())
const followingNpcName = ref<string | null>(null)
const carriedAnimalLabel = ref<string | null>(null)
const nearWater = ref(false)
const hasCompanion = ref(false)
const fishingActive = ref(false)
let fishingTimer: number | undefined
const showCharacterEditor = ref(false)
const cameraPreset = ref<CameraPreset>('medium')
const cameraLocked = ref(false)
const showCameraMenu = ref(false)
const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string; desc: string; locked: boolean; icon: typeof Eye }> = [
  { id: 'first_person', label: 'Karakter', desc: 'POV terkunci (jalan lurus)', locked: true, icon: Eye },
  { id: 'follow', label: 'Belakang', desc: 'Terkunci di belakang', locked: true, icon: Navigation },
  { id: 'selfie', label: 'Selfie', desc: 'Hadap wajah terkunci', locked: true, icon: User },
  { id: 'near', label: 'Dekat', desc: 'Bebas putar · ikut karakter', locked: false, icon: ZoomIn },
  { id: 'medium', label: 'Sedang', desc: 'Bebas putar · ikut karakter', locked: false, icon: Focus },
  { id: 'far', label: 'Jauh', desc: 'Bebas putar · ikut karakter', locked: false, icon: ZoomOut },
  { id: 'top', label: 'Atas', desc: 'Sudut atas · ikut karakter', locked: false, icon: Compass },
]
const activeCameraLabel = computed(() => CAMERA_PRESETS.find((p) => p.id === cameraPreset.value)?.label ?? 'Sedang')
const isPresetLocked = computed(() => CAMERA_PRESETS.find((p) => p.id === cameraPreset.value)?.locked ?? false)
const effectiveCameraLocked = computed(() => cameraLocked.value || isPresetLocked.value)

function toggleCameraLock(): void {
  if (isPresetLocked.value) return
  cameraLocked.value = !cameraLocked.value
  world?.setCameraLocked(cameraLocked.value)
}
const playerPosture = ref<PlayerPosture>('standing')
const nearbyFurniture = ref<NearbyFurnitureTarget | null>(null)
const postureSpotLabel = ref<string | null>(null)
const nearbyMount = ref<MountTarget | null>(null)
const mountedAnimal = ref<MountTarget | null>(null)

function mountAnimal(): void {
  world?.mountNearbyAnimal()
}

function dismountAnimal(): void {
  world?.dismountAnimal()
}

function useFurniture(): void {
  world?.useNearbyFurniture()
}

function standUpPlayer(): void {
  world?.standUp()
}

function selectCameraPreset(preset: CameraPreset): void {
  cameraPreset.value = preset
  world?.setCameraPreset(preset)
  showCameraMenu.value = false
}

function cycleCameraPreset(): void {
  const idx = CAMERA_PRESETS.findIndex((p) => p.id === cameraPreset.value)
  const next = CAMERA_PRESETS[(idx + 1) % CAMERA_PRESETS.length]!
  selectCameraPreset(next.id)
}
let petToastTimer: number | undefined
let dialogueCloseTimer: number | undefined
const joystickTransform = ref('translate(0px, 0px)')
const joystickActive = ref(false)
const touchSprint = ref(false)
const isTouchDevice = ref(
  typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0),
)

const inForestHunting = computed(
  () => activeZoneId.value === 'forest' && !activeInterior.value && mode.value === 'explore' && !photoMode.value,
)

const primaryTouchAction = computed(() => {
  if (mountedAnimal.value) {
    return { kind: 'dismount' as const, icon: ArrowUpFromLine, label: 'Turun', hint: `Turun dari ${mountedAnimal.value.label} (G)`, accent: 'mount' }
  }
  if (playerPosture.value === 'sitting') {
    return { kind: 'stand' as const, icon: ArrowUpFromLine, label: 'Bangun', hint: `Bangun dari ${postureSpotLabel.value ?? 'Kursi'} (R)`, accent: 'furniture' }
  }
  if (playerPosture.value === 'sleeping') {
    return { kind: 'stand' as const, icon: Sunrise, label: 'Bangun', hint: 'Bangun Tidur (R)', accent: 'furniture' }
  }
  if (inForestHunting.value) {
    return { kind: 'shoot' as const, icon: Focus, label: 'Tembak', hint: 'Tembak (F)', accent: 'shoot' }
  }
  if (nearbyMount.value) {
    return { kind: 'mount' as const, icon: Zap, label: 'Naik', hint: `Naik ${nearbyMount.value.label} (G)`, accent: 'mount' }
  }
  if (nearbyFurniture.value) {
    return nearbyFurniture.value.kind === 'bed'
      ? { kind: 'furniture' as const, icon: BedDouble, label: 'Tidur', hint: `Tidur di ${nearbyFurniture.value.label} (R)`, accent: 'furniture' }
      : { kind: 'furniture' as const, icon: Armchair, label: 'Duduk', hint: `Duduk di ${nearbyFurniture.value.label} (R)`, accent: 'furniture' }
  }
  if (nearbyInteract.value && !dialogue.value) {
    const keyHint = nearbyDoor.value ? 'F' : 'E'
    return nearbyInteract.value.kind === 'npc'
      ? { kind: 'npc' as const, icon: MessageCircle, label: 'Sapa', hint: `Sapa ${nearbyInteract.value.label} (${keyHint})`, accent: 'talk' }
      : { kind: 'animal' as const, icon: Hand, label: 'Elus', hint: `Elus ${nearbyInteract.value.label} (${keyHint})`, accent: 'pet' }
  }
  if (activeInterior.value) {
    return { kind: 'exit' as const, icon: DoorOpen, label: 'Keluar', hint: `Keluar dari ${activeInterior.value.label} (E)`, accent: 'door' }
  }
  if (nearbyDoor.value) {
    return { kind: 'enter' as const, icon: DoorOpen, label: 'Masuk', hint: `Masuk ${nearbyDoor.value.label} (E)`, accent: 'door' }
  }
  return { kind: 'emote' as const, icon: Smile, label: 'Emote', hint: 'Emote & ekspresi cepat', accent: 'default' }
})

const secondaryTouchActions = computed(() => {
  const primary = primaryTouchAction.value.kind
  const actions: Array<{ id: string; label: string; hint: string; icon: typeof Zap; accent: string; active?: boolean; run: () => void }> = []
  // Contextual actions first so they sit closest to thumb reach
  if (nearbyMount.value && !mountedAnimal.value && playerPosture.value === 'standing' && primary !== 'mount') {
    actions.push({ id: 'mount', label: 'Naik', hint: `Naik ${nearbyMount.value.label} (G)`, icon: Zap, accent: 'mount', run: mountAnimal })
  }
  if (nearbyInteract.value && !dialogue.value && playerPosture.value === 'standing' && primary !== 'npc' && primary !== 'animal') {
    const keyHint = nearbyDoor.value ? 'F' : 'E'
    actions.push({
      id: 'interact',
      label: nearbyInteract.value.kind === 'npc' ? 'Sapa' : 'Elus',
      hint: nearbyInteract.value.kind === 'npc'
        ? `Sapa ${nearbyInteract.value.label} (${keyHint})`
        : `Elus ${nearbyInteract.value.label} (${keyHint})`,
      icon: nearbyInteract.value.kind === 'npc' ? MessageCircle : Hand,
      accent: nearbyInteract.value.kind === 'npc' ? 'talk' : 'pet',
      run: triggerInteract,
    })
  }
  if (nearbyFurniture.value && playerPosture.value === 'standing' && primary !== 'furniture') {
    actions.push({
      id: 'furniture',
      label: nearbyFurniture.value.kind === 'bed' ? 'Tidur' : 'Duduk',
      hint: nearbyFurniture.value.kind === 'bed'
        ? `Tidur di ${nearbyFurniture.value.label} (R)`
        : `Duduk di ${nearbyFurniture.value.label} (R)`,
      icon: nearbyFurniture.value.kind === 'bed' ? BedDouble : Armchair,
      accent: 'furniture',
      run: useFurniture,
    })
  }
  if ((activeInterior.value || nearbyDoor.value) && playerPosture.value === 'standing' && primary !== 'enter' && primary !== 'exit') {
    actions.push({
      id: 'door',
      label: activeInterior.value ? 'Keluar' : 'Masuk',
      hint: activeInterior.value
        ? `Keluar dari ${activeInterior.value.label} (E)`
        : `Masuk ${nearbyDoor.value?.label} (E)`,
      icon: DoorOpen,
      accent: 'door',
      run: toggleInterior,
    })
  }
  // Persistent mobility & social orbs arranged around the same radial arc
  actions.push({
    id: 'sprint',
    label: touchSprint.value ? 'Jalan' : 'Lari',
    hint: touchSprint.value ? 'Mode Jalan (Shift)' : 'Lari Cepat (Shift)',
    icon: Footprints,
    accent: 'sprint',
    active: touchSprint.value,
    run: toggleTouchSprint,
  })
  actions.push({
    id: 'pet',
    label: 'Pet',
    hint: 'Hewan pengikut (Follow Pet)',
    icon: PawPrint,
    accent: 'pet-toggle',
    active: showPetBar.value || companionPet.value !== 'none',
    run: () => {
      showPetBar.value = !showPetBar.value
      if (showPetBar.value) {
        showEmoteBar.value = false
        showInteractMenu.value = false
      }
    },
  })
  if (primary !== 'emote') {
    actions.push({
      id: 'emote',
      label: 'Emote',
      hint: 'Emote & ekspresi cepat',
      icon: Smile,
      accent: 'emote-toggle',
      active: showEmoteBar.value,
      run: () => {
        showEmoteBar.value = !showEmoteBar.value
        if (showEmoteBar.value) {
          showPetBar.value = false
          showInteractMenu.value = false
        }
      },
    })
  }
  const interactAccent = nearbyInteract.value?.kind === 'npc'
    ? 'talk'
    : nearbyInteract.value?.kind === 'animal'
      ? 'pet'
      : (nearWater.value || social.value.activeMission?.done)
        ? 'door'
        : 'actions'
  actions.push({
    id: 'actions',
    label: 'Aksi',
    hint: nearbyInteract.value
      ? `Aksi ${nearbyInteract.value.label}`
      : 'Menu interaksi & aksi cepat',
    icon: LayoutGrid,
    accent: interactAccent,
    active: showInteractMenu.value,
    run: () => {
      showInteractMenu.value = !showInteractMenu.value
      if (showInteractMenu.value) {
        showPetBar.value = false
        showEmoteBar.value = false
      }
    },
  })
  return actions
})

const orbitTouchActions = computed(() => {
  const list = secondaryTouchActions.value
  const count = list.length
  if (!count) return []
  // Center of primary 64×64 orb inside .touch-action-pad (inset 6px from right/bottom)
  const cx = 38
  const cy = 38
  const spanDeg = count <= 2 ? 62 : count === 3 ? 92 : count === 4 ? 102 : count === 5 ? 108 : 112
  const startDeg = (90 - spanDeg) * 0.5
  const baseRadius = count <= 3 ? 70 : count === 4 ? 74 : count === 5 ? 79 : 84
  const stepDeg = count > 1 ? spanDeg / (count - 1) : 0
  const maxByChord = count > 1
    ? Math.floor(2 * baseRadius * Math.sin(((stepDeg * Math.PI) / 180) * 0.5) - 5)
    : 42
  const targetSize = count <= 3 ? 42 : count === 4 ? 38 : count === 5 ? 35 : 32
  const size = Math.max(28, Math.min(targetSize, maxByChord))
  const iconSize = size >= 40 ? 17 : size >= 34 ? 15 : 13
  const showLabel = size >= 32

  return list.map((act, i) => {
    const deg = count === 1 ? 45 : startDeg + stepDeg * i
    const rad = (deg * Math.PI) / 180
    const right = Math.round(cx + Math.cos(rad) * baseRadius - size * 0.5)
    const bottom = Math.round(cy + Math.sin(rad) * baseRadius - size * 0.5)
    return {
      ...act,
      size,
      iconSize,
      showLabel,
      style: {
        width: `${size}px`,
        height: `${size}px`,
        right: `${right}px`,
        bottom: `${bottom}px`,
      },
    }
  })
})

function onPrimaryTouchAction(): void {
  const act = primaryTouchAction.value.kind
  if (act === 'dismount') dismountAnimal()
  else if (act === 'shoot') fireHuntingWeapon()
  else if (act === 'mount') mountAnimal()
  else if (act === 'stand') standUpPlayer()
  else if (act === 'furniture') useFurniture()
  else if (act === 'npc' || act === 'animal') triggerInteract()
  else if (act === 'enter' || act === 'exit') toggleInterior()
  else {
    showEmoteBar.value = !showEmoteBar.value
    if (showEmoteBar.value) {
      showPetBar.value = false
      showInteractMenu.value = false
    }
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
const zoneLoadingName = ref<string | null>(null)
const sidebarOpen = ref(false)
const audioEnabled = ref(false)
const musicEnabled = ref(true)
const playerPos = ref({ x: 0, z: 5, yaw: 0 })
const audio = new WorldAudioSystem()
let minimapTimer: number | undefined
const photoMode = ref(false)
const creatorAspect = ref<VideoAspectPreset>('free')
const isRecording = ref(false)
const recordSeconds = ref(0)
const showTimelinePanel = ref(false)
const cameraKeyframes = ref<CameraKeyframe[]>([])
const timelinePlaying = ref(false)
const recorder = new CanvasVideoRecorder()
const recorderSupported = CanvasVideoRecorder.isSupported()
let recordTimer: number | undefined
const ASPECT_OPTIONS: Array<{ id: VideoAspectPreset; label: string }> = [
  { id: 'free', label: 'Bebas' },
  { id: '9:16', label: '9:16' },
  { id: '16:9', label: '16:9' },
  { id: '1:1', label: '1:1' },
]
const showEmoteBar = ref(false)
const showPetBar = ref(false)
const showInteractMenu = ref(false)
const companionPet = ref<CompanionPetKind>('none')
const PET_OPTIONS: Array<{ id: CompanionPetKind; icon: typeof PawPrint; label: string }> = [
  { id: 'none', icon: X, label: 'Off' },
  { id: 'dog', icon: Dog, label: 'Anjing' },
  { id: 'cat', icon: Cat, label: 'Kucing' },
  { id: 'rabbit', icon: Rabbit, label: 'Kelinci' },
]

function selectCompanionPet(kind: CompanionPetKind): void {
  companionPet.value = kind
  world?.setCompanionPet(kind)
  showPetBar.value = false
}
const QUICK_EMOTES: Array<{ id: string; icon: typeof Smile; label: string; pose: string; expression: string; talkStyle?: string }> = [
  { id: 'greet', icon: Hand, label: 'Sapa', pose: 'greet', expression: 'happy' },
  { id: 'laugh', icon: Laugh, label: 'Ketawa', pose: 'laugh', expression: 'laughing' },
  { id: 'talk', icon: MessageCircle, label: 'Ngomong', pose: 'explain', expression: 'explaining', talkStyle: 'happy' },
  { id: 'work', icon: Dumbbell, label: 'Kerja', pose: 'working', expression: 'working' },
  { id: 'shy', icon: Smile, label: 'Malu', pose: 'idle', expression: 'shy' },
  { id: 'love', icon: Heart, label: 'Cinta', pose: 'greet', expression: 'love' },
  { id: 'wink', icon: Eye, label: 'Kedip', pose: 'greet', expression: 'wink' },
  { id: 'surprised', icon: Zap, label: 'Kaget', pose: 'idle', expression: 'surprised' },
]

function syncAudioEnvironment(): void {
  audio.setEnvironment(
    worldTime.value < 6 || worldTime.value >= 18.5,
    Boolean(activeInterior.value),
    activeZoneId.value,
    weatherPhase.value === 'rain',
  )
}

function toggleAudio(): void {
  audioEnabled.value = audio.toggle()
  syncAudioEnvironment()
}

function toggleMusic(): void {
  musicEnabled.value = audio.toggleMusic()
}

function triggerEmote(emote: { pose: string; expression: string; talkStyle?: string }): void {
  world?.triggerPlayerEmote(emote)
  audio.playEmoteChime()
}

function togglePhotoMode(): void {
  photoMode.value = !photoMode.value
  if (photoMode.value) {
    sidebarOpen.value = false
    showEmoteBar.value = false
    showPetBar.value = false
    showInteractMenu.value = false
    closeDialogue()
    const posedCount = world?.triggerGroupPhotoPose() ?? 0
    if (posedCount > 0) {
      audio.playPoseShutter()
      showActionToast('📸', 'Cheese!', `${posedCount} warga/hewan ikut berpose!`)
    }
  } else {
    void stopVideoRecording()
    stopCameraTimeline()
    showTimelinePanel.value = false
  }
}

function addCameraKeyframe(): void {
  if (!world) return
  const view = world.getCameraView()
  const idx = cameraKeyframes.value.length + 1
  cameraKeyframes.value.push({
    id: `kf_${Date.now().toString(36)}_${idx}`,
    label: `Shot ${idx}`,
    position: view.position,
    target: view.target,
    duration: 2.5,
  })
  showTimelinePanel.value = true
}

function jumpToKeyframe(kf: CameraKeyframe): void {
  world?.setCameraView(kf.position, kf.target)
}

function removeKeyframe(id: string): void {
  cameraKeyframes.value = cameraKeyframes.value.filter((item) => item.id !== id)
}

function playCameraTimeline(): void {
  if (!world || cameraKeyframes.value.length < 2) return
  timelinePlaying.value = true
  const ok = world.playCameraTimeline(cameraKeyframes.value, () => {
    timelinePlaying.value = false
  })
  if (!ok) timelinePlaying.value = false
}

function stopCameraTimeline(): void {
  world?.stopCameraTimeline()
  timelinePlaying.value = false
}

async function toggleVideoRecording(): Promise<void> {
  if (isRecording.value) {
    await stopVideoRecording()
    return
  }
  if (!world || !recorderSupported) return
  const started = recorder.start(world.getCanvas(), 30)
  if (!started) return
  isRecording.value = true
  recordSeconds.value = 0
  recordTimer = window.setInterval(() => {
    recordSeconds.value = recorder.elapsedSeconds
  }, 500)
}

async function stopVideoRecording(): Promise<void> {
  if (recordTimer !== undefined) {
    window.clearInterval(recordTimer)
    recordTimer = undefined
  }
  if (!recorder.isRecording) {
    isRecording.value = false
    return
  }
  const blob = await recorder.stop()
  isRecording.value = false
  recordSeconds.value = 0
  if (blob) {
    downloadBlob(blob, `dunia3d-${Date.now()}.webm`)
    bumpActivity('take_photo')
  }
}

function formatRecTime(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

function takeScreenshot(): void {
  if (!world) return
  const dataUrl = world.captureScreenshot()
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `dunia3d-${Date.now()}.png`
  link.click()
  bumpActivity('take_photo')
}
function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium'
  const saved = window.localStorage?.getItem('dunia3d.graphicsQuality')
  if (saved === 'low' || saved === 'medium' || saved === 'high') return saved
  return window.matchMedia?.('(pointer: coarse)').matches ? 'low' : 'medium'
}
const graphicsQuality = ref<GraphicsQuality>(detectDefaultQuality())
const qualityLabel = computed(() =>
  graphicsQuality.value === 'low' ? 'Rendah' : graphicsQuality.value === 'high' ? 'Tinggi' : 'Sedang',
)
const showPerfStats = ref(true)
const perfExpanded = ref(false)
const showHome = ref(true)
const showHouseBuilder = ref(false)
const hasSavedProject = ref(false)

function enterGameFromHome(targetMode: RuntimeMode = 'explore'): void {
  showHouseBuilder.value = false
  showHome.value = false
  world?.setPaused(false)
  setMode(targetMode)
  if (targetMode === 'build') {
    sidebarOpen.value = true
  }
}

function enterHouseBuilder(): void {
  showHome.value = false
  showHouseBuilder.value = true
  world?.setPaused(true)
}

function exitHouseBuilder(): void {
  showHouseBuilder.value = false
  showHome.value = true
  world?.setPaused(true)
}

function returnToHome(): void {
  sidebarOpen.value = false
  showHome.value = true
  world?.setPaused(true)
}
const renderStats = ref<RenderStats>({ fps: 0, calls: 0, triangles: 0, geometries: 0, textures: 0, programs: 0 })
let perfTimer: number | undefined
const fpsTone = computed(() =>
  renderStats.value.fps >= 50 ? 'good' : renderStats.value.fps >= 30 ? 'warn' : 'bad',
)
function setGraphicsQuality(quality: GraphicsQuality): void {
  graphicsQuality.value = quality
  world?.setGraphicsQuality(quality)
  try {
    window.localStorage?.setItem('dunia3d.graphicsQuality', quality)
  } catch { /* ignore */ }
}

const uiMode = ref<'compact' | 'classic'>(
  typeof window !== 'undefined' && window.localStorage?.getItem('dunia3d.uiMode') === 'classic'
    ? 'classic'
    : 'compact',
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
    syncAudioEnvironment()
    if (project.value.locations.some((l) => l.id === zoneId)) {
      project.value.activeLocationId = zoneId
    }
  })
  world.setZoneLoadingCallback((zoneName) => {
    zoneLoadingName.value = zoneName
  })
  world.setInteriorChangeCallback((state) => {
    const changed = Boolean(activeInterior.value) !== Boolean(state.active)
    const entered = Boolean(state.active) && !activeInterior.value
    activeInterior.value = state.active
    nearbyDoor.value = state.nearby
    if (changed) audio.playDoorSound()
    if (entered) bumpActivity('visit_interior')
    syncAudioEnvironment()
    if (state.active) closeDialogue()
  })
  world.setInteractionTargetCallback((target) => {
    nearbyInteract.value = target
    if (!target && dialogue.value) {
      closeDialogue()
    }
  })
  world.setAnimalCustomNames(social.value.animalNames)
  world.setSocialStatusCallback((info) => {
    followingNpcName.value = info.followingNpcName
    carriedAnimalLabel.value = info.carriedAnimalLabel
    nearWater.value = info.nearWater
    hasCompanion.value = info.hasCompanion
  })
  world.setBallReturnedCallback(() => {
    audio.playEmoteChime()
    showActionToast('🎾', 'Yeay!', 'Bola berhasil dikembalikan!')
  })
  world.setHuntingChangeCallback((state) => {
    huntingState.value = state
  })
  world.setHuntingEventCallback((ev) => {
    if (ev.type === 'shot') audio.playHuntShot(ev.weapon)
    else if (ev.type === 'hit') audio.playHuntHit(ev.killed)
    else if (ev.type === 'level_up') audio.playHuntLevelUp()
    else if (ev.type === 'weapon') audio.playHuntWeaponSwitch()
    else if (ev.type === 'hurt') audio.playPlayerHurt()
  })
  world.setCameraPresetChangeCallback((preset) => {
    cameraPreset.value = preset
  })
  world.setCameraLockChangeCallback((locked) => {
    cameraLocked.value = locked
  })
  world.setFurnitureStateCallback((state) => {
    nearbyFurniture.value = state.nearby
    playerPosture.value = state.posture
    postureSpotLabel.value = state.spotLabel
  })
  world.setMountStateCallback((state) => {
    const mountedNew = Boolean(state.mounted) && !mountedAnimal.value
    const mountedNewVehicle = Boolean(state.mounted?.isVehicle) && !mountedAnimal.value?.isVehicle
    nearbyMount.value = state.nearby
    mountedAnimal.value = state.mounted
    if (mountedNew) audio.playMountSound(Boolean(state.mounted?.isVehicle))
    if (mountedNewVehicle) bumpActivity('drive_vehicle')
  })
  world.setTime(worldTime.value)
  world.setGraphicsQuality(graphicsQuality.value)
  world.setWeatherPhaseCallback((phase) => {
    weatherPhase.value = phase
    syncAudioEnvironment()
  })
  world.setWeather(weather.value)
  world.teleport(activeLocation.value)
  chunkStats.value = world.getChunkStats()
  world.setPaused(showHome.value)
}

onMounted(async () => {
  window.addEventListener('keydown', onDoorKeyDown)
  document.addEventListener('pointerdown', onOutsideTimePointerDown)
  minimapTimer = window.setInterval(() => {
    if (!world || activeInterior.value || showHome.value) return
    playerPos.value = world.getPlayerTransform()
  }, 140)
  perfTimer = window.setInterval(() => {
    if (!world || !showPerfStats.value || showHome.value) return
    renderStats.value = world.getRenderStats()
  }, 500)
  if (!viewport.value) return
  try {
    const saved = await loadProject(project.value.id, PETERNAKAN_ENTITIES)
    if (saved && validateWorldProject(saved).length === 0) {
      hasSavedProject.value = true
      project.value = saved
      if (saved.characters) {
        importCharacterState(saved.characters as Parameters<typeof importCharacterState>[0])
        characterList.value = getAllCharacters()
      } else {
        project.value.characters = exportCharacterState()
      }
    } else {
      project.value.characters = exportCharacterState()
    }
  } catch { saveState.value = 'Penyimpanan belum tersedia' }
  mountWorld()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onDoorKeyDown)
  document.removeEventListener('pointerdown', onOutsideTimePointerDown)
  if (minimapTimer !== undefined) window.clearInterval(minimapTimer)
  if (perfTimer !== undefined) window.clearInterval(perfTimer)
  if (petToastTimer !== undefined) window.clearTimeout(petToastTimer)
  if (dialogueCloseTimer !== undefined) window.clearTimeout(dialogueCloseTimer)
  if (fishingTimer !== undefined) window.clearTimeout(fishingTimer)
  if (activityToastTimer !== undefined) window.clearTimeout(activityToastTimer)
  void stopVideoRecording()
  stopCameraTimeline()
  audio.dispose()
  world?.dispose()
})

function onDoorKeyDown(event: KeyboardEvent): void {
  const key = event.key.toLowerCase()
  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
  if ((event.ctrlKey || event.metaKey) && key === 'z') {
    if (mode.value === 'build' || canUndo.value || canRedo.value) {
      event.preventDefault()
      if (event.shiftKey) redoBuild()
      else undoBuild()
    }
    return
  }
  if ((event.ctrlKey || event.metaKey) && key === 'y') {
    if (mode.value === 'build' || canRedo.value) {
      event.preventDefault()
      redoBuild()
    }
    return
  }
  if (key === 'escape' && dialogue.value) {
    closeDialogue()
    return
  }
  if (key === 'v') {
    cycleCameraPreset()
    return
  }
  if (key === ' ' && playerPosture.value !== 'standing') {
    event.preventDefault()
    standUpPlayer()
    return
  }
  if (key === 'g') {
    if (mountedAnimal.value) dismountAnimal()
    else if (nearbyMount.value) mountAnimal()
    return
  }
  if (key === 'r') {
    if (playerPosture.value !== 'standing') standUpPlayer()
    else if (nearbyFurniture.value) useFurniture()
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

function showActionToast(emoji: string, sound: string, message: string, ms = 2200): void {
  petToast.value = { emoji, sound, message }
  if (petToastTimer) window.clearTimeout(petToastTimer)
  petToastTimer = window.setTimeout(() => { petToast.value = null }, ms)
}

function persistSocial(): void {
  saveSocialState(social.value)
}

function bumpMission(kind: MissionKind): void {
  const doneNow = progressMission(social.value, kind, 1)
  persistSocial()
  if (doneNow) {
    audio.playMissionDone()
    showActionToast('🎁', 'Misi selesai!', 'Tekan tombol Misi untuk klaim hadiah', 2800)
  }
}

function triggerInteract(): void {
  if (!world) return
  if (nearbyInteract.value?.kind === 'npc') {
    handleNpcAction('highfive')
    return
  }
  const result = world.interactWithNearby()
  if (!result) return
  if (result.kind === 'animal' && result.pet) {
    audio.playPetSound(nearbyInteract.value?.speciesKey)
    bumpActivity('pet_animal')
    showActionToast(result.pet.emoji, result.pet.sound, result.pet.message, 2400)
  }
}

function handleNpcAction(action: 'highfive' | 'hug' | 'gift' | 'follow' | 'pose' | 'sit_together' | 'show_animal' | 'rps' | 'help_feed'): void {
  if (!world) return
  let giftItem = action === 'gift' ? pickGiftFromInventory(social.value) : null
  if (action === 'gift' && !giftItem) {
    showActionToast('🎁', 'Kosong', 'Beli bunga atau panen dulu untuk hadiah!')
    return
  }
  const res = world.performNpcAction(action)
  if (!res.ok) {
    showActionToast('ℹ️', '', res.message)
    return
  }
  if (action === 'highfive' || action === 'hug') {
    if (action === 'hug') audio.playHug()
    else audio.playHighFive()
    bumpActivity('greet_npc')
    const gain = action === 'hug' ? 8 : 5
    social.value.npcAffinity[res.npcName] = Math.min(100, (social.value.npcAffinity[res.npcName] ?? 0) + gain)
    addSocialXp(social.value, 6)
    bumpMission('greet_npc')
    showActionToast(action === 'hug' ? '🤗' : '🙌', `+${gain} ❤`, res.message)
  } else if (action === 'gift' && giftItem) {
    social.value.inventory[giftItem] = Math.max(0, social.value.inventory[giftItem] - 1)
    const bonus = getNpcFavoriteBonus(res.npcName, giftItem)
    social.value.npcAffinity[res.npcName] = Math.min(100, (social.value.npcAffinity[res.npcName] ?? 0) + bonus)
    addSocialXp(social.value, 12)
    audio.playGift()
    const info = ITEM_LABELS[giftItem]
    showActionToast(info.emoji, `+${bonus} ❤`, `${res.npcName} suka ${info.label}!`)
  } else if (action === 'pose') {
    audio.playPoseShutter()
    bumpMission('photo_npc')
    showActionToast('📸', 'Pose!', res.message)
  } else if (action === 'sit_together') {
    audio.playSitSound()
    showActionToast('🍵', '', res.message)
  } else if (action === 'rps') {
    if (res.rpsOutcome === 'win') {
      audio.playGift()
      social.value.coins += 10
      social.value.npcAffinity[res.npcName] = Math.min(100, (social.value.npcAffinity[res.npcName] ?? 0) + 6)
      addSocialXp(social.value, 10)
      showActionToast('🏆', '+10🪙', res.message)
    } else if (res.rpsOutcome === 'draw') {
      audio.playEmoteChime()
      social.value.coins += 3
      social.value.npcAffinity[res.npcName] = Math.min(100, (social.value.npcAffinity[res.npcName] ?? 0) + 3)
      showActionToast('🤝', '+3🪙', res.message)
    } else {
      audio.playEmoteChime()
      social.value.npcAffinity[res.npcName] = Math.min(100, (social.value.npcAffinity[res.npcName] ?? 0) + 2)
      showActionToast('😄', '+2 ❤', res.message)
    }
  } else if (action === 'help_feed') {
    audio.playFeedScatter()
    addSocialXp(social.value, 6)
    bumpMission('feed_animals')
    showActionToast('🤝', '+6 XP', res.message)
  } else if (action === 'show_animal') {
    audio.playEmoteChime()
    social.value.npcAffinity[res.npcName] = Math.min(100, (social.value.npcAffinity[res.npcName] ?? 0) + 12)
    bumpMission('show_pet')
    showActionToast('🐾', '+12 ❤', res.message)
  } else {
    audio.playEmoteChime()
    showActionToast('🚶', '', res.message)
  }
  persistSocial()
}

let diligenceStreak = 0

function rewardDiligence(baseCoins: number): string {
  diligenceStreak++
  let total = baseCoins
  let bonusText = ''
  if (diligenceStreak > 0 && diligenceStreak % 5 === 0) {
    total += 15
    bonusText = ' · Bonus Rajin +15🪙!'
  }
  social.value.coins += total
  return bonusText
}

function handleAnimalAction(action: 'pet' | 'feed' | 'carry' | 'groom' | 'harvest' | 'play_ball' | 'play_tug' | 'water'): void {
  if (!world) return
  if (action === 'feed') {
    const inv = social.value.inventory
    const feedSource: 'feed' | 'rice' | 'corn' | null =
      inv.feed > 0 ? 'feed' : (inv.rice ?? 0) > 0 ? 'rice' : (inv.corn ?? 0) > 0 ? 'corn' : null
    if (!feedSource) {
      showActionToast('🌾', 'Habis', 'Panen padi/jagung di sawah atau beli pakan di Toko!')
      return
    }
    const res = world.performAnimalAction('feed')
    if (!res.ok) {
      showActionToast('😋', '', res.message)
      return
    }
    inv[feedSource]--
    audio.playFeedScatter()
    const bonus = rewardDiligence(3)
    bumpMission('feed_animals')
    persistSocial()
    const info = ITEM_LABELS[feedSource]
    const extra = feedSource === 'feed' ? '' : ` (pakai ${info.label})`
    showActionToast(info.emoji, '+3🪙', `${res.message}${extra}${bonus}`)
    return
  }
  const res = world.performAnimalAction(action)
  if (!res.ok) {
    showActionToast('ℹ️', '', res.message)
    return
  }
  if (action === 'pet') {
    audio.playPetSound(res.speciesKey)
    bumpActivity('pet_animal')
    showActionToast('❤', '', res.message)
  } else if (action === 'groom') {
    audio.playBubble()
    const bonus = rewardDiligence(4)
    addSocialXp(social.value, 8)
    bumpMission('groom_animals')
    showActionToast('🫧', '+4🪙 +8 XP', `${res.message}${bonus}`)
  } else if (action === 'harvest' && res.harvested) {
    social.value.inventory[res.harvested] = (social.value.inventory[res.harvested] ?? 0) + 1
    const bonus = rewardDiligence(5)
    addSocialXp(social.value, 10)
    audio.playHarvest(res.harvested)
    const info = ITEM_LABELS[res.harvested]
    bumpMission('harvest_goods')
    showActionToast(info.emoji, `+1 ${info.label}`, `Masuk ke tas! +5🪙${bonus}`)
  } else if (action === 'play_ball') {
    audio.playBallThrow()
    showActionToast('🎾', '', res.message)
  } else if (action === 'play_tug') {
    audio.playPetSound(res.speciesKey)
    const bonus = rewardDiligence(2)
    addSocialXp(social.value, 6)
    showActionToast('🪢', '+2🪙 +6 XP', `${res.message}${bonus}`)
  } else if (action === 'water') {
    audio.playBubble()
    const bonus = rewardDiligence(4)
    addSocialXp(social.value, 6)
    showActionToast('💧', '+4🪙 +6 XP', `${res.message}${bonus}`)
  } else {
    if (carriedAnimalLabel.value) audio.playCarry()
    else audio.playDrop()
    audio.playPetSound(res.speciesKey, 0.7)
    showActionToast('🤲', '', res.message)
  }
  persistSocial()
}

function handleWhistle(): void {
  if (!world) return
  audio.playWhistle()
  const count = world.whistleCallAnimals()
  showActionToast('🎵', 'Prit!', count > 0 ? `${count} hewan datang!` : 'Belum ada hewan di dekat sini')
}

function handleTossBread(): void {
  if (!world) return
  if (social.value.inventory.bread <= 0) {
    showActionToast('🍞', 'Habis', 'Beli roti dulu di Toko!')
    return
  }
  const res = world.tossBreadInWater()
  if (!res.ok) return
  social.value.inventory.bread--
  audio.playSplash()
  persistSocial()
  showActionToast('🍞', 'Plung!', res.ducks > 0 ? `${res.ducks} bebek berkumpul!` : 'Remah roti dilempar!')
}

function handleFish(): void {
  if (!world || fishingActive.value) return
  fishingActive.value = true
  audio.playSplash()
  showActionToast('🎣', 'Tunggu...', 'Menunggu ikan menyambar...')
  fishingTimer = window.setTimeout(() => {
    fishingActive.value = false
    fishingTimer = undefined
    social.value.inventory.fish++
    social.value.coins += 12
    addSocialXp(social.value, 12)
    world?.spawnFishRewardFx()
    audio.playCoin()
    bumpMission('catch_fish')
    persistSocial()
    showActionToast('🐟', '+1 Ikan', 'Dapat ikan & +12🪙!')
  }, 2400)
}

function handleCompanionCmd(cmd: CompanionCommand): void {
  social.value.companionCommand = cmd
  world?.setCompanionCommand(cmd)
  persistSocial()
  audio.playEmoteChime()
  showActionToast('🐾', '', cmd === 'follow' ? 'Mengikuti' : cmd === 'stay' ? 'Menunggu di sini' : 'Duduk manis')
}

function handleCompanionJump(): void {
  if (world?.triggerCompanionJump()) {
    audio.playPetSound('dog')
    showActionToast('🐾', 'Hop!', 'Peliharaan melompat!')
  }
}

function handleShopTrade(item: ShopItemDef): void {
  if (item.mode === 'buy') {
    if (social.value.coins < item.price) return
    if (item.unlockId) {
      if (social.value.ownedItems.includes(item.unlockId)) return
      social.value.coins -= item.price
      social.value.ownedItems.push(item.unlockId)
      audio.playCoin()
      showActionToast(item.emoji, 'Terbeli!', item.label)
    } else if (item.itemId) {
      social.value.coins -= item.price
      social.value.inventory[item.itemId] += item.qty
      audio.playCoin()
      showActionToast(item.emoji, `+${item.qty}`, `${item.label} dibeli!`)
    }
  } else if (item.itemId) {
    if (social.value.inventory[item.itemId] < item.qty) return
    social.value.inventory[item.itemId] -= item.qty
    social.value.coins += item.price
    audio.playCoin()
    if (item.itemId === 'crate' && activeZoneId.value === 'market') {
      bumpMission('deliver_crate')
    }
    showActionToast('🪙', `+${item.price}`, `${item.label} terjual!`)
  }
  persistSocial()
}

function handleMissionAction(): void {
  const m = social.value.activeMission
  if (m && m.done) {
    social.value.coins += m.rewardCoins
    const leveled = addSocialXp(social.value, m.rewardXp)
    social.value.completedMissions++
    social.value.activeMission = null
    audio.playMissionDone()
    showActionToast('🎉', `+${m.rewardCoins}🪙`, leveled ? `Naik ke Lv.${social.value.level}!` : 'Misi selesai diklaim!')
    persistSocial()
    return
  }
  if (!m) {
    const giver = nearbyInteract.value?.kind === 'npc' ? nearbyInteract.value.label : 'Warga'
    social.value.activeMission = pickNextMission(social.value, giver)
    audio.playEmoteChime()
    showActionToast('📋', 'Misi baru!', social.value.activeMission.label, 2800)
    persistSocial()
    return
  }
  showActionToast('📋', `${m.progress}/${m.target}`, m.label)
}

function handleRenameAnimal(entityKey: string, name: string): void {
  social.value.animalNames[entityKey] = name
  world?.setAnimalCustomNames(social.value.animalNames)
  persistSocial()
  audio.playEmoteChime()
  showActionToast('✎', name, 'Nama hewan disimpan!')
}

function handleDropAnimal(): void {
  if (!world) return
  const res = world.dropCarriedAnimal()
  if (res.ok) {
    audio.playDrop()
    showActionToast('⬇', '', res.message)
  }
}

function handleHonk(): void {
  if (!world) return
  const res = world.honkVehicle()
  if (res.ok) audio.playHorn()
  showActionToast('📢', '', res.message)
}

function handleWashVehicle(): void {
  if (!world) return
  const res = world.washNearbyVehicle()
  if (res.ok) {
    audio.playBubble()
    addSocialXp(social.value, 8)
    persistSocial()
  }
  showActionToast('🫧', res.ok ? '+8 XP' : '', res.message)
}

function handleCampfire(): void {
  if (!world) return
  const res = world.toggleCampfire()
  audio.playEmoteChime()
  showActionToast(res.lit ? '🔥' : '💨', '', res.message)
}

function handleShakeTree(): void {
  if (!world) return
  const res = world.shakeNearbyTree()
  if (res.ok) {
    audio.playFeedScatter()
    social.value.coins += 5
    addSocialXp(social.value, 5)
    persistSocial()
  }
  showActionToast('🍎', res.ok ? '+5🪙' : '', res.message)
}

function handleHarvestCrop(): void {
  if (!world) return
  const res = world.harvestNearbyCrop()
  if (res.ok) {
    const itemId = res.kind === 'corn' ? 'corn' : 'rice'
    audio.playHarvest(res.kind === 'corn' ? 'crate' : 'egg')
    social.value.inventory[itemId] = (social.value.inventory[itemId] ?? 0) + 2
    const bonus = rewardDiligence(4)
    addSocialXp(social.value, 12)
    bumpMission('harvest_goods')
    persistSocial()
    const info = ITEM_LABELS[itemId]
    showActionToast(info.emoji, `+2 ${info.label}`, `Pakan/jual di Toko! +4🪙${bonus}`)
    return
  }
  showActionToast('ℹ️', '', res.message)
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
  const snapped = snapPoint(point)
  const seed = Math.floor(Math.random() * 10_000)
  const entity: WorldEntity = {
    id: createEntityId(def.asset),
    type: def.type,
    asset: def.asset,
    position: snapped,
    scale: def.defaultScale,
    variant: seed % 6,
    seed,
    data: def.defaultData
      ? {
          ...structuredClone(def.defaultData),
          ...(def.type === 'animal' ? { region: [snapped[0] - 6, snapped[0] + 6, snapped[2] - 6, snapped[2] + 6] as [number, number, number, number] } : {}),
        }
      : undefined,
  }
  project.value.entities.push(entity)
  pushBuildAction({ kind: 'add', entity: structuredClone(entity) })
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
  const snapped = snapPoint(point)
  const baseY = entity.data?.baseY ?? 0
  if (entity.position[0] === snapped[0] && entity.position[2] === snapped[2]) return
  const before = structuredClone(entity)
  entity.position = [snapped[0], baseY, snapped[2]]
  if (entity.type === 'animal') {
    entity.data = {
      ...entity.data,
      region: [snapped[0] - 6, snapped[0] + 6, snapped[2] - 6, snapped[2] + 6],
    }
    if (entity.data.waterArea) {
      const { x, z, radius } = entity.data.waterArea
      if (Math.hypot(snapped[0] - x, snapped[2] - z) > radius) delete entity.data.waterArea
    }
  }
  pushBuildAction({ kind: 'update', before, after: structuredClone(entity) })
  markDirty()
  world.updateEntityTransform(entity)
  buildMessage.value = `Dipindah ke ${snapped[0]}, ${snapped[2]}`
}

function rotateSelected(deltaDeg: number): void {
  const entity = selectedEntity.value
  if (!entity || !world) return
  const before = structuredClone(entity)
  entity.rotationY = Number(((entity.rotationY ?? 0) + (deltaDeg * Math.PI) / 180).toFixed(4))
  pushBuildAction({ kind: 'update', before, after: structuredClone(entity) })
  markDirty()
  world.updateEntityTransform(entity)
}

function duplicateSelected(): void {
  const entity = selectedEntity.value
  if (!entity || !world) return
  const offset = snapGrid.value ? Math.max(snapGrid.value, 1) : 1.5
  const nextPos = snapPoint([entity.position[0] + offset, entity.position[1], entity.position[2]])
  const seed = Math.floor(Math.random() * 10_000)
  const clone: WorldEntity = {
    ...structuredClone(entity),
    id: createEntityId(entity.asset),
    position: nextPos,
    seed: entity.seed !== undefined ? seed : undefined,
  }
  if (clone.type === 'animal' && clone.data?.region) {
    clone.data.region = [nextPos[0] - 6, nextPos[0] + 6, nextPos[2] - 6, nextPos[2] + 6]
  }
  project.value.entities.push(clone)
  pushBuildAction({ kind: 'add', entity: structuredClone(clone) })
  markDirty()
  world.spawnEntity(clone)
  world.selectEntity(clone.id)
  selectedEntityId.value = clone.id
  buildMessage.value = `Duplikat: ${clone.id}`
}

function deleteSelected(): void {
  const entity = selectedEntity.value
  if (!entity || !world) return
  const idx = project.value.entities.findIndex((item) => item.id === entity.id)
  if (idx >= 0) project.value.entities.splice(idx, 1)
  pushBuildAction({ kind: 'remove', entity: structuredClone(entity) })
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
  project.value.characters = exportCharacterState()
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
  if (parsed.characters) {
    importCharacterState(parsed.characters as Parameters<typeof importCharacterState>[0])
    characterList.value = getAllCharacters()
  }
  selectedEntityId.value = null
  armedAsset.value = null
  undoStack.value = []
  redoStack.value = []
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
  syncAudioEnvironment()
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
  project.value.characters = exportCharacterState()
  markDirty()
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
  project.value.characters = exportCharacterState()
  markDirty()
  if (activeCharacter.value === deletedId) {
    const fallback = characterList.value[0]?.id ?? 'farmer'
    await switchCharacter(fallback)
  }
}

let activeJoystickPointerId: number | null = null
let lastOrbPointerTime = 0

function onJoystickDown(event: PointerEvent): void {
  if (activeJoystickPointerId !== null) return
  activeJoystickPointerId = event.pointerId
  const el = event.currentTarget as HTMLElement
  try {
    el.setPointerCapture(event.pointerId)
  } catch {
    // Ignore synthetic/non-capturable pointer events
  }
  moveJoystick(event)
}

function onJoystickMove(event: PointerEvent): void {
  if (event.pointerId !== activeJoystickPointerId) return
  moveJoystick(event)
}

function onJoystickUp(event: PointerEvent): void {
  if (event.pointerId !== activeJoystickPointerId) return
  activeJoystickPointerId = null
  releaseJoystick()
}

function runTouchOrb(event: PointerEvent | MouseEvent, fn: () => void): void {
  if (event.type === 'pointerdown') {
    lastOrbPointerTime = performance.now()
    fn()
    return
  }
  // Suppress synthetic click emitted right after pointerdown
  if (performance.now() - lastOrbPointerTime < 420) return
  fn()
}

function moveJoystick(event: PointerEvent): void {
  joystickActive.value = true
  const ring = event.currentTarget as HTMLElement
  const rect = ring.getBoundingClientRect(), dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2)
  const distance = Math.hypot(dx, dy), scale = distance > 42 ? 42 / distance : 1
  const x = dx * scale, y = dy * scale
  joystickTransform.value = `translate(${x}px, ${y}px)`
  let nx = x / 42
  let ny = -y / 42
  const mag = Math.hypot(nx, ny)
  if (mag < 0.14) {
    world?.setMoveInput(0, 0)
    return
  }
  // Snap slight thumb wobble so pushing up/down on touch stays straight.
  if (Math.abs(ny) > 0.35 && Math.abs(nx) < 0.28) {
    nx = 0
  }
  world?.setMoveInput(nx, ny)
}

function releaseJoystick(): void { joystickActive.value = false; joystickTransform.value = 'translate(0px, 0px)'; world?.setMoveInput(0, 0) }

async function save(): Promise<void> {
  saveState.value = 'Menyimpan…'
  try {
    project.value.characters = exportCharacterState()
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
          <div class="location-card"><div class="location-preview"><span><Sparkles :size="14" /></span><span>WORLD / 01</span></div><div class="location-info"><span class="eyebrow">LOKASI SEKARANG</span><h2>{{ activeLocation.name }}</h2><p>{{ activeLocation.description }}</p></div></div>
          <button class="travel-trigger" @click="showLocations = !showLocations"><span class="pin-icon"><MapPin :size="16" /></span><span><strong>Pindah lokasi</strong><small>Pilih tempat di dunia</small></span><span class="chevron"><ChevronUp v-if="showLocations" :size="16" /><ChevronDown v-else :size="16" /></span></button>
          <div v-if="showLocations" class="location-list">
            <div v-for="location in project.locations" :key="location.id" class="location-row">
              <button class="location-option" :class="{ selected: activeLocation.id === location.id }" @click="travel(location.id)"><span class="location-dot" :class="{ active: activeZoneId === location.id }"></span><span><strong>{{ location.name }} <em v-if="ZONE_IDS.has(location.id)" class="zone-pill" :class="{ live: activeZoneId === location.id }">{{ activeZoneId === location.id ? 'Aktif' : 'Siluet' }}</em></strong><small>{{ location.description }}</small></span><span v-if="activeLocation.id === location.id" class="check"><Check :size="15" /></span></button>
              <button v-if="project.locations.length > 1" class="location-remove" title="Hapus lokasi" @click="removeLocation(location.id)"><X :size="14" /></button>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="builder-panel">
            <div class="builder-tools">
              <div class="history-btns">
                <button :disabled="!canUndo" title="Undo (Ctrl+Z)" @click="undoBuild">↶ Undo</button>
                <button :disabled="!canRedo" title="Redo (Ctrl+Y)" @click="redoBuild">↷ Redo</button>
              </div>
              <div class="snap-btns" role="group" aria-label="Snap to grid">
                <span>Grid</span>
                <button v-for="step in ([0, 0.5, 1, 2] as const)" :key="step" :class="{ active: snapGrid === step }" @click="snapGrid = step">{{ step === 0 ? 'Off' : `${step}m` }}</button>
              </div>
            </div>

            <div class="builder-tabs">
              <button :class="{ active: catalogFilter === 'all' }" @click="catalogFilter = 'all'">Semua</button>
              <button :class="{ active: catalogFilter === 'animal' }" @click="catalogFilter = 'animal'">Hewan</button>
              <button :class="{ active: catalogFilter === 'plant' }" @click="catalogFilter = 'plant'">Pohon</button>
              <button :class="{ active: catalogFilter === 'building' }" @click="catalogFilter = 'building'">Bangun</button>
              <button :class="{ active: catalogFilter === 'vehicle' }" @click="catalogFilter = 'vehicle'">Kendaraan</button>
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
                <button title="Duplikat objek" @click="duplicateSelected">Duplikat</button>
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
        <button class="mode-item" disabled><span class="mode-icon"><Clock :size="16" /></span><span><strong>Kreator</strong><small>Segera hadir</small></span></button>
        <div v-if="mode === 'explore'" class="ui-switch-row character-row">
          <span>Karakter</span>
          <div class="sidebar-char-controls">
            <select
              class="sidebar-char-select"
              :value="activeCharacter"
              :disabled="characterLoading"
              aria-label="Pilih karakter"
              @change="switchCharacter(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="char in characterList" :key="char.id" :value="char.id">{{ char.label }}</option>
            </select>
            <button
              class="sidebar-char-edit"
              title="Kustomisasi & tambah karakter"
              @click="showCharacterEditor = true; sidebarOpen = false"
            >
              <Pencil :size="13" /> Kustom
            </button>
          </div>
        </div>
        <div class="ui-switch-row">
          <span>Tampilan: <strong>{{ uiMode === 'compact' ? 'Ringkas' : 'Klasik' }}</strong></span>
          <button @click="toggleUiMode">{{ uiMode === 'compact' ? 'Pakai Klasik' : 'Pakai Ringkas' }}</button>
        </div>
        <div class="ui-switch-row quality-row">
          <span>Grafik: <strong>{{ qualityLabel }}</strong></span>
          <div class="quality-pills">
            <button :class="{ active: graphicsQuality === 'low' }" @click="setGraphicsQuality('low')">Rendah</button>
            <button :class="{ active: graphicsQuality === 'medium' }" @click="setGraphicsQuality('medium')">Sedang</button>
            <button :class="{ active: graphicsQuality === 'high' }" @click="setGraphicsQuality('high')">Tinggi</button>
          </div>
        </div>
        <div class="ui-switch-row">
          <span>Indikator FPS: <strong>{{ showPerfStats ? 'Aktif' : 'Mati' }}</strong></span>
          <button @click="showPerfStats = !showPerfStats">{{ showPerfStats ? 'Sembunyikan' : 'Tampilkan' }}</button>
        </div>
        <button class="drawer-save-btn" :class="{ dirty: saveState === 'Belum disimpan' }" @click="save">
          <Save :size="15" />
          <span>Simpan dunia</span>
        </button>
        <div class="ui-switch-row">
          <span>Beranda</span>
          <button @click="returnToHome">Ke Halaman Home</button>
        </div>
        <div class="sidebar-footer"><span class="status-pulse"></span><span>Semesta lokal</span><span class="version">ALPHA 0.2</span></div>
      </aside>
      <div v-if="sidebarOpen" class="compact-drawer-backdrop" @click="sidebarOpen = false"></div>

      <section class="world-panel">
        <div ref="viewport" class="viewport" :class="{ 'build-cursor': mode === 'build' && armedAsset }" aria-label="Viewport dunia 3D">
          <div class="compact-hud-top">
            <div class="compact-cluster">
              <button class="compact-icon-btn" :aria-expanded="sidebarOpen" aria-controls="world-sidebar" :title="sidebarOpen ? 'Tutup menu' : 'Buka menu'" @click="sidebarOpen = !sidebarOpen"><Menu :size="18" /></button>
              <button class="compact-btn compact-location-btn" :title="activeLocation.description" @click="openLocationsDrawer">
                <span class="compact-brand-mark">D</span>
                <span class="compact-location-text">{{ mode === 'build' ? (armedAsset ? `Taruh: ${armedAssetLabel}` : 'Mode Bangun') : activeLocation.name }}</span>
              </button>
            </div>
            <div class="compact-cluster">
              <div v-if="showPerfStats && !photoMode" class="perf-widget">
                <button
                  class="perf-badge"
                  :class="fpsTone"
                  title="Klik untuk lihat detail performa"
                  @click="perfExpanded = !perfExpanded; if (perfExpanded) showActivities = false"
                >
                  <span class="perf-dot"></span>
                  <strong>{{ renderStats.fps }} FPS</strong>
                </button>
                <div v-if="perfExpanded" class="perf-detail">
                  <div><span>Draw calls</span><strong :class="{ warn: renderStats.calls > 150 }">{{ renderStats.calls }}</strong></div>
                  <div><span>Triangles</span><strong>{{ renderStats.triangles.toLocaleString('id-ID') }}</strong></div>
                  <div><span>Geometries</span><strong>{{ renderStats.geometries }}</strong></div>
                  <div><span>Textures</span><strong>{{ renderStats.textures }}</strong></div>
                  <div><span>Shaders</span><strong>{{ renderStats.programs }}</strong></div>
                </div>
              </div>
              <button
                v-if="inForestHunting || isTouchDevice"
                class="compact-icon-btn compact-cam-lock-btn"
                :class="{ active: effectiveCameraLocked }"
                :disabled="isPresetLocked"
                :title="isPresetLocked ? 'Mode kamera ini otomatis terkunci' : (cameraLocked ? 'Lepas kunci putar kamera' : 'Kunci putar kamera agar tidak muter')"
                @click="toggleCameraLock"
              >
                <Lock v-if="effectiveCameraLocked" :size="16" />
                <Unlock v-else :size="16" />
              </button>
              <div class="camera-menu-anchor">
                <button class="compact-btn compact-cam-btn" :class="{ active: showCameraMenu }" :title="`Perspektif kamera: ${activeCameraLabel} (V)`" @click="showCameraMenu = !showCameraMenu">
                  <Video :size="16" />
                  <span class="compact-cam-label">{{ activeCameraLabel }}</span>
                </button>
                <div v-if="showCameraMenu" class="camera-popover" role="menu" aria-label="Pilih perspektif kamera">
                  <button
                    class="camera-lock-toggle"
                    :class="{ active: effectiveCameraLocked }"
                    :disabled="isPresetLocked"
                    type="button"
                    @click="toggleCameraLock"
                  >
                    <Lock v-if="effectiveCameraLocked" :size="14" />
                    <Unlock v-else :size="14" />
                    <span>{{ isPresetLocked ? 'Terkunci oleh mode ini' : (cameraLocked ? 'Putar kamera dikunci' : 'Kunci putar kamera') }}</span>
                  </button>
                  <div class="camera-divider"></div>
                  <button
                    v-for="p in CAMERA_PRESETS"
                    :key="p.id"
                    class="camera-option"
                    :class="{ active: cameraPreset === p.id }"
                    role="menuitem"
                    @click="selectCameraPreset(p.id)"
                  >
                    <component :is="p.icon" :size="15" />
                    <span class="camera-option-text">
                      <strong>{{ p.label }} <em class="camera-mode-tag" :class="{ locked: p.locked }">{{ p.locked ? 'Lock' : 'Bebas' }}</em></strong>
                      <small>{{ p.desc }}</small>
                    </span>
                    <Check v-if="cameraPreset === p.id" :size="14" class="camera-option-check" />
                  </button>
                </div>
              </div>
              <button v-if="audioEnabled" class="compact-icon-btn" :class="{ active: musicEnabled }" :title="musicEnabled ? 'Matikan musik latar' : 'Nyalakan musik latar'" @click="toggleMusic">
                <Music :size="17" />
              </button>
              <button class="compact-icon-btn" :title="audioEnabled ? 'Matikan suara alam & efek' : 'Aktifkan suara alam & efek'" @click="toggleAudio">
                <Volume2 v-if="audioEnabled" :size="18" />
                <VolumeX v-else :size="18" />
              </button>
              <button class="compact-icon-btn" title="Mode Foto (sembunyikan UI)" @click="togglePhotoMode"><Camera :size="18" /></button>
            </div>
          </div>
          <div class="viewport-top">
            <button class="sidebar-toggle" :aria-expanded="sidebarOpen" aria-controls="world-sidebar" :aria-label="sidebarOpen ? 'Sembunyikan menu samping' : 'Tampilkan menu samping'" @click="sidebarOpen = !sidebarOpen"><Menu :size="15" /> {{ sidebarOpen ? 'Tutup' : 'Menu' }}</button>
            <div class="scene-breadcrumb"><span>Peternakan</span><span>/</span><strong>{{ mode === 'build' ? (armedAsset ? `Taruh: ${armedAssetLabel}` : 'Mode Bangun') : activeLocation.name }}</strong></div>
            <div class="scene-tools">
              <button :title="`Ganti perspektif kamera: ${activeCameraLabel} (V)`" @click="cycleCameraPreset">
                <Video :size="16" />
              </button>
              <button title="Atur ulang tampilan" @click="travel(activeLocation.id)">
                <svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
              </button>
              <button title="Mode Foto (sembunyikan UI)" @click="togglePhotoMode"><Camera :size="16" /></button>
            </div>
          </div>
          <div v-if="mode === 'build'" class="build-hint">{{ armedAsset ? `Klik tanah untuk menaruh ${armedAssetLabel}` : selectedEntity ? `Klik tanah untuk memindahkan ${selectedEntity.id}` : 'Klik objek untuk memilih / pilih aset di panel' }}</div>
          <div v-if="mode === 'explore'" class="location-toast"><span class="toast-icon"><MapPin :size="15" /></span><span><strong>{{ activeLocation.name }}</strong><small>{{ activeLocation.description }}</small></span></div>
          <div v-if="petToast" class="pet-toast" role="status" aria-live="polite">
            <span class="pet-toast-emoji"><Heart :size="16" fill="currentColor" /></span>
            <span><strong>{{ petToast.sound }}</strong> {{ petToast.message }}</span>
          </div>
          <InteractionBar
            :target="nearbyInteract"
            :social="social"
            :following-npc-name="followingNpcName"
            :carried-animal-label="carriedAnimalLabel"
            :near-water="nearWater"
            :has-companion="hasCompanion"
            :fishing-active="fishingActive"
            :visible="mode === 'explore' && !photoMode && !inForestHunting"
            :open="showInteractMenu"
            :is-mounted-vehicle="Boolean(mountedAnimal?.isVehicle)"
            @close="showInteractMenu = false"
            @honk="handleHonk"
            @wash-vehicle="handleWashVehicle"
            @campfire="handleCampfire"
            @shake-tree="handleShakeTree"
            @harvest-crop="handleHarvestCrop"
            @npc-action="handleNpcAction"
            @animal-action="handleAnimalAction"
            @whistle="handleWhistle"
            @toss-bread="handleTossBread"
            @fish="handleFish"
            @companion-cmd="handleCompanionCmd"
            @companion-jump="handleCompanionJump"
            @shop-trade="handleShopTrade"
            @mission-action="handleMissionAction"
            @rename-animal="handleRenameAnimal"
            @drop-animal="handleDropAnimal"
          />
          <MiniMap
            v-if="mode === 'explore' && !photoMode && !activeInterior"
            :player-x="playerPos.x"
            :player-z="playerPos.z"
            :player-yaw="playerPos.yaw"
            :active-zone-id="activeZoneId"
            @select-zone="travel"
          />
          <div v-if="photoMode && creatorAspect !== 'free'" class="aspect-frame-overlay" aria-hidden="true">
            <div class="aspect-frame-box" :class="`ratio-${creatorAspect.replace(':', 'x')}`"></div>
          </div>
          <div v-if="photoMode" class="creator-hud">
            <div v-if="showTimelinePanel" class="timeline-strip">
              <button class="tl-btn add" @click="addCameraKeyframe">＋ Shot</button>
              <span v-if="cameraKeyframes.length === 0" class="tl-empty">Putar kamera lalu klik “＋ Shot”</span>
              <div v-for="kf in cameraKeyframes" :key="kf.id" class="tl-chip">
                <button class="tl-jump" title="Lihat sudut ini" @click="jumpToKeyframe(kf)">{{ kf.label }}</button>
                <button class="tl-del" title="Hapus shot" @click="removeKeyframe(kf.id)"><X :size="11" /></button>
              </div>
              <button
                v-if="cameraKeyframes.length >= 2 && !timelinePlaying"
                class="tl-btn play"
                @click="playCameraTimeline"
              >▶ Putar</button>
              <button v-if="timelinePlaying" class="tl-btn stop" @click="stopCameraTimeline">■ Stop</button>
            </div>
            <div class="photo-mode-bar">
              <div class="ratio-switch" role="group" aria-label="Rasio bingkai video">
                <button
                  v-for="opt in ASPECT_OPTIONS"
                  :key="opt.id"
                  class="ratio-btn"
                  :class="{ active: creatorAspect === opt.id }"
                  @click="creatorAspect = opt.id"
                >{{ opt.label }}</button>
              </div>
              <button class="photo-bar-btn inline-icon-text" title="Simpan tangkapan layar PNG" @click="takeScreenshot"><Camera :size="16" /> Foto</button>
              <button
                v-if="recorderSupported"
                class="photo-bar-btn inline-icon-text"
                :class="{ recording: isRecording }"
                :title="isRecording ? 'Hentikan rekaman WebM' : 'Rekam video WebM'"
                @click="toggleVideoRecording"
              >
                <i class="rec-dot"></i>
                {{ isRecording ? `Stop ${formatRecTime(recordSeconds)}` : 'Rekam' }}
              </button>
              <button
                class="photo-bar-btn inline-icon-text"
                :class="{ active: showTimelinePanel }"
                title="Timeline kamera sinematik"
                @click="showTimelinePanel = !showTimelinePanel"
              ><Video :size="15" /> Shot ({{ cameraKeyframes.length }})</button>
              <button class="photo-bar-btn exit inline-icon-text" @click="togglePhotoMode"><X :size="16" /> Keluar</button>
            </div>
          </div>
          <div v-if="mode === 'explore' && !photoMode && (showPetBar || showEmoteBar)" class="emote-dock">
            <div v-if="showPetBar" class="emote-popover pet-popover">
              <button
                v-for="p in PET_OPTIONS"
                :key="p.id"
                class="emote-btn"
                :class="{ active: companionPet === p.id }"
                :title="`Ajak ${p.label}`"
                @click="selectCompanionPet(p.id)"
              >
                <component :is="p.icon" :size="18" />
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
                <component :is="em.icon" :size="18" />
                <small>{{ em.label }}</small>
              </button>
            </div>
          </div>
          <div
            class="touch-joystick"
            :class="{ 'is-active': joystickActive, 'is-touch-visible': isTouchDevice && mode === 'explore' && !photoMode }"
            @pointerdown.stop.prevent="onJoystickDown"
            @pointermove.stop.prevent="onJoystickMove"
            @pointerup.stop.prevent="onJoystickUp"
            @pointercancel.stop.prevent="onJoystickUp"
            @lostpointercapture="onJoystickUp"
          ><div class="joystick-knob" :style="{ transform: joystickTransform }"></div></div>
          <div v-if="mode === 'explore' && !photoMode" class="touch-action-pad">
            <button
              v-for="act in orbitTouchActions"
              :key="act.id"
              class="touch-orb orbit"
              :class="[`accent-${act.accent}`, { active: act.active, compact: act.size <= 38 }]"
              :style="act.style"
              :aria-label="act.hint"
              :title="act.hint"
              @pointerdown.stop.prevent="(e) => runTouchOrb(e, act.run)"
              @click.stop="(e) => runTouchOrb(e, act.run)"
            >
              <component :is="act.icon" :size="act.iconSize" />
              <small v-if="act.showLabel">{{ act.label }}</small>
            </button>
            <button
              class="touch-orb primary"
              :class="`accent-${primaryTouchAction.accent}`"
              :aria-label="primaryTouchAction.hint"
              :title="primaryTouchAction.hint"
              @pointerdown.stop.prevent="(e) => runTouchOrb(e, onPrimaryTouchAction)"
              @click.stop="(e) => runTouchOrb(e, onPrimaryTouchAction)"
            >
              <component :is="primaryTouchAction.icon" :size="22" />
              <small>{{ primaryTouchAction.label }}</small>
            </button>
          </div>
          <div v-if="activityToast" class="activity-toast" role="status">
            <Check :size="14" /> {{ activityToast }}
          </div>
          <div v-if="mode === 'explore' && !photoMode" class="top-right-meta">
            <div class="activity-widget">
              <button
                class="activity-toggle"
                :class="{ active: showActivities }"
                :aria-label="`Aktivitas ${activityDoneCount}/${activityItems.length}`"
                :title="`Aktivitas (${activityDoneCount}/${activityItems.length})`"
                @click="showActivities = !showActivities; if (showActivities) perfExpanded = false"
              >
                <Sparkles :size="16" />
                <span v-if="activityDoneCount > 0" class="activity-badge">{{ activityDoneCount }}</span>
              </button>
              <div v-if="showActivities" class="activity-popover">
                <div class="activity-header">
                  <strong>Aktivitas</strong>
                  <span>{{ activityDoneCount }}/{{ activityItems.length }}</span>
                </div>
                <div v-for="item in activityItems" :key="item.id" class="activity-row" :class="{ done: item.done }">
                  <span class="activity-check"><Check v-if="item.done" :size="12" /></span>
                  <div class="activity-info">
                    <strong>{{ item.label }}</strong>
                    <small>{{ item.hint }}</small>
                  </div>
                  <span class="activity-count">{{ item.progress }}/{{ item.target }}</span>
                </div>
              </div>
            </div>
          </div>
          <div ref="timeControlsRef" class="time-controls" :class="{ open: timeMenuOpen }">
            <Transition name="time-drawer">
              <div v-if="timeMenuOpen" class="time-presets">
                <button :class="{ active: worldTime >= 6 && worldTime < 18.5 }" title="Mode Siang" @click="setWorldTime(12)"><Sun :size="14" /> <span>Siang</span></button>
                <button :class="{ active: worldTime < 6 || worldTime >= 18.5 }" title="Mode Malam" @click="setWorldTime(21.5)"><Moon :size="14" /> <span>Malam</span></button>
                <button v-if="worldTime >= 6 && worldTime < 18.5" :class="{ active: weatherPhase === 'rain' || weatherPhase === 'overcast' }" :title="`Cuaca: ${weatherLabel} (klik: Auto / Hujan / Cerah)`" @click="toggleWeather"><CloudRain :size="14" /> <span>{{ weatherLabel }}</span></button>
              </div>
            </Transition>
            <button
              class="time-toggle-btn"
              :class="{ active: timeMenuOpen, night: worldTime < 6 || worldTime >= 18.5, rainy: worldTime >= 6 && worldTime < 18.5 && (weatherPhase === 'rain' || weatherPhase === 'overcast') }"
              :aria-expanded="timeMenuOpen"
              :title="worldTime < 6 || worldTime >= 18.5 ? 'Mode Malam — klik untuk pilih waktu & cuaca' : `Mode Siang · ${weatherLabel} — klik untuk pilih waktu & cuaca`"
              @click="timeMenuOpen = !timeMenuOpen"
            >
              <Moon v-if="worldTime < 6 || worldTime >= 18.5" :size="17" />
              <CloudRain v-else-if="weatherPhase === 'rain' || weatherPhase === 'overcast'" :size="17" />
              <Sun v-else :size="17" />
            </button>
          </div>
          <div class="viewport-bottom">
            <div class="help-chip"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Bergerak</span><em>·</em><span>{{ mode === 'build' ? 'Klik objek / tanah untuk membangun' : 'Geser untuk memutar kamera' }}</span></div>
          </div>
          <div v-if="mode === 'explore'" class="crosshair">＋</div>
        </div>
        <footer class="world-footer"><span class="status-chip"><i class="live-dot"></i> Dunia berjalan</span><span class="coords">{{ activeLocation.position[0] }}, 0, {{ activeLocation.position[2] }}</span><span class="world-footer-right">{{ chunkStats ? `${chunkStats.loadedEntities}/${chunkStats.totalEntities} entitas` : `${project.entities.length} entitas` }} <b>·</b> {{ chunkStats ? `${chunkStats.loadedChunks}/${chunkStats.totalChunks} chunk` : `${project.chunks.length} chunk` }} <b>·</b> World v{{ project.version }}</span></footer>
      </section>
    </section>
    <div v-if="loadingVisible && !showHome && !showHouseBuilder" class="loading-screen" role="status" aria-live="polite">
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
    <div v-if="zoneLoadingName && !loadingVisible && !showHome && !showHouseBuilder" class="loading-screen" role="status" aria-live="polite">
      <div class="loading-card">
        <span class="loading-kicker">DUNIA3D · PINDAH ZONA</span>
        <strong class="loading-title">Memuat {{ zoneLoadingName }}</strong>
        <span class="loading-detail">Menyiapkan aset zona agar tetap ringan…</span>
      </div>
    </div>
    <Transition name="home-fade">
      <HomeScreen
        v-if="showHome"
        wallpaper-url="/images/home-wallpaper.jpg"
        :graphics-quality="graphicsQuality"
        :audio-enabled="audioEnabled"
        :show-perf-stats="showPerfStats"
        :ui-mode="uiMode"
        :has-saved-project="hasSavedProject"
        @play="enterGameFromHome('explore')"
        @build="enterGameFromHome('build')"
        @house-builder="enterHouseBuilder"
        @open-characters="showCharacterEditor = true"
        @set-quality="setGraphicsQuality"
        @toggle-audio="toggleAudio"
        @toggle-perf="showPerfStats = !showPerfStats"
        @toggle-ui="toggleUiMode"
      />
    </Transition>
    <Transition name="home-fade">
      <HouseBuilderView v-if="showHouseBuilder" @exit="exitHouseBuilder" />
    </Transition>
    <HuntingHud
      v-if="activeZoneId === 'forest' && !showHome && !showHouseBuilder && !activeInterior && mode === 'explore' && !photoMode"
      :state="huntingState"
      @select-weapon="selectHuntingWeapon"
    />
    <CharacterEditorModal
      :open="showCharacterEditor"
      :initial-id="activeCharacter"
      @close="showCharacterEditor = false"
      @saved="onCharacterSaved"
      @deleted="onCharacterDeleted"
    />
  </main>
</template>
