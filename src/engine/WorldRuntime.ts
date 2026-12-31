import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { WorldEntity, WorldLocation, WorldProject } from '../domain/project'
import { engageAnimalInteraction, getAnimalCollisionRadius, getAnimalWorldPosition, updateAnimals } from './systems/AnimalSystem'
import { applyNightEmissives, updateDayNight, type DayNightState } from './systems/DayNightCycle'
import { AtmosphereSystem, type WeatherKind, type WeatherPhase } from './systems/AtmosphereSystem'
import { getAnimalCollisionMass, isActorKnockedDown, resolveActorInteractions, resolveWorldCollision, type ActorBody, type WorldObstacles } from './systems/CollisionSystem'
import { findWorldPath } from './systems/NavigationSystem'
import type { ChunkStreamer, ChunkStreamStats } from './systems/ChunkSystem'
import type { WorldZoneId, ZoneManager } from '../worlds/zones'
import { WORLD_BOUNDARY_OBSTACLES, WORLD_ZONE_MAP } from '../worlds/zones/layout'
import {
  createHuntingWeaponModel,
  HuntingSystem,
  type HuntingEvent,
  type HuntingState,
  type HuntingWeaponId,
} from '../worlds/zones/hunting'
import { buildInteriorRoom, findNearestDoor, getInteriorDef, type BuildingInteriorDef, type BuiltInterior, type InteriorInteractable } from '../worlds/interiors'
import { getAnimalPetReaction, getNpcDialogueProfile, type AnimalPetReaction, type CompanionCommand, type InventoryItemId, type NpcDialogueChoice, type NpcDialogueProfile } from '../worlds/interactions'
import { InteractionFx } from './systems/InteractionFx'
import { disposeLampGlowAssets, getLampPoolGeometry, getLampPoolMaterial } from '../assets/core'
import { createCartoonCat, createCartoonDog, createCartoonRabbit } from '../assets/animals/cartoon'
import { type VehicleKind } from '../assets/vehicles/cartoon'
import { CameraTimelineRunner, type CameraKeyframe } from './systems/CreatorSystem'
import { computeCameraPresetPose, getCameraDistanceLimits, isLockedCameraPreset, type CameraPreset } from './systems/CameraPresets'
import { PettingFx } from './systems/PettingFx'

export type { CameraPreset }

export type GraphicsQuality = 'low' | 'medium' | 'high'

interface QualityProfile {
  pixelRatioCap: number
  shadows: boolean
  shadowMapSize: number
  visibleClouds: number
  particleScale: number
  npcThrottleDistSq: number
  animalThrottleDistSq: number
  animalSeparationPasses: number
  maxNightLights: number
  cameraFar: number
  fogRange: [number, number]
  anisotropy: number
  disableBumpMaps: boolean
  hideDistantLandmarks: boolean
}

/** Crowded/urban zones where fireflies should stay hidden at night. */
const CROWDED_NO_FIREFLY_ZONES = new Set<WorldZoneId>(['city', 'market', 'mill'])

const QUALITY_PROFILES: Record<GraphicsQuality, QualityProfile> = {
  low: {
    pixelRatioCap: 1.0,
    shadows: false,
    shadowMapSize: 512,
    visibleClouds: 4,
    particleScale: 0.32,
    npcThrottleDistSq: 256,     // 16 m
    animalThrottleDistSq: 196,  // 14 m
    animalSeparationPasses: 1,
    maxNightLights: 0,
    cameraFar: 135,
    fogRange: [42, 120],
    anisotropy: 1,
    disableBumpMaps: true,
    hideDistantLandmarks: true,
  },
  medium: {
    pixelRatioCap: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    visibleClouds: 6,
    particleScale: 0.75,
    npcThrottleDistSq: 784,     // 28 m
    animalThrottleDistSq: 625,  // 25 m
    animalSeparationPasses: 2,
    maxNightLights: 1,
    cameraFar: 240,
    fogRange: [75, 220],
    anisotropy: 2,
    disableBumpMaps: false,
    hideDistantLandmarks: false,
  },
  high: {
    pixelRatioCap: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    visibleClouds: 8,
    particleScale: 1.0,
    npcThrottleDistSq: 1764,    // 42 m
    animalThrottleDistSq: 1444, // 38 m
    animalSeparationPasses: 3,
    maxNightLights: 2,
    cameraFar: 380,
    fogRange: [95, 310],
    anisotropy: 4,
    disableBumpMaps: false,
    hideDistantLandmarks: false,
  },
}

export type CompanionPetKind = 'none' | 'dog' | 'cat' | 'rabbit'

export type PlayerPosture = 'standing' | 'sitting' | 'sleeping'

export interface NearbyFurnitureTarget {
  id: string
  kind: 'seat' | 'bed'
  label: string
}

export interface FurnitureState {
  nearby: NearbyFurnitureTarget | null
  posture: PlayerPosture
  spotLabel: string | null
}

export type MountSpecies = 'cow' | 'buffalo' | 'horse' | VehicleKind

export interface MountTarget {
  kind: MountSpecies
  label: string
  isVehicle?: boolean
}

export interface MountState {
  nearby: MountTarget | null
  mounted: MountTarget | null
}

const MOUNT_CONFIG: Record<'cow' | 'buffalo' | 'horse', { label: string; seatHeight: number; speedMult: number }> = {
  // seatHeight lowered by ~0.66 m so character's hips rest cleanly on the animal's back
  horse: { label: 'Kuda', seatHeight: 0.84, speedMult: 3.5 },
  buffalo: { label: 'Kerbau', seatHeight: 0.72, speedMult: 2.6 },
  cow: { label: 'Sapi', seatHeight: 0.66, speedMult: 2.4 },
}

export interface NearbyInteractionTarget {
  kind: 'npc' | 'animal'
  key: string
  label: string
  speciesKey?: string
  entityKey?: string
}

export interface InteractionResult {
  kind: 'npc' | 'animal'
  name: string
  dialogue?: NpcDialogueProfile
  pet?: AnimalPetReaction
}

export type RuntimeMode = 'explore' | 'build'

export interface BuildCallbacks {
  onSelect?: (entityId: string | null) => void
  onPlace?: (point: [number, number, number]) => void
  onMove?: (entityId: string, point: [number, number, number]) => void
}

interface EntityOpsLike {
  spawn: (entity: WorldEntity) => THREE.Object3D | null
  updateTransform: (entity: WorldEntity) => boolean
  remove: (entityId: string) => boolean
  getObject: (entityId: string) => THREE.Object3D | undefined
}

export interface WorldAssetProgress {
  loaded: number
  total: number
  label: string
  failed?: number
}

export interface RenderStats {
  fps: number
  calls: number
  triangles: number
  geometries: number
  textures: number
  programs: number
}

export class WorldRuntime {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 380)
  readonly renderer: THREE.WebGLRenderer
  readonly controls: OrbitControls
  readonly player = new THREE.Group()
  private readonly clock = new THREE.Clock()
  private readonly keys = new Set<string>()
  private frame = 0
  private target = new THREE.Vector3()
  private movePath: THREE.Vector3[] = []
  private currentTime = 15
  private characterRequest = 0
  private mode: RuntimeMode = 'explore'
  private armedAsset: string | null = null
  private selectedEntityId: string | null = null
  private buildCallbacks: BuildCallbacks = {}
  private readonly selectionRing: THREE.Mesh
  activeCharacterId = 'farmer'
  private readonly touchInput = new THREE.Vector2()
  private touchSprint = false
  private pointerDown: { id: number; x: number; y: number; t: number } | null = null
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private readonly upAxis = new THREE.Vector3(0, 1, 0)
  private readonly moveDirection = new THREE.Vector3()
  private readonly cameraForward = new THREE.Vector3()
  private readonly cameraRight = new THREE.Vector3()
  private readonly oldPlayerPosition = new THREE.Vector3()
  private readonly targetGoal = new THREE.Vector3()
  private readonly tmpVec = new THREE.Vector3()
  private frameCounter = 0
  private fpsFrames = 0
  private fpsLastTime = performance.now()
  private currentFps = 0
  private lightCullTimer = 0
  private paused = false
  private onChunkStats?: (stats: ChunkStreamStats) => void
  private onZoneChange?: (zoneId: WorldZoneId) => void
  private onZoneLoading?: (zoneName: string | null) => void
  private onInteriorChange?: (state: { active: BuildingInteriorDef | null; nearby: BuildingInteriorDef | null }) => void
  private onInteractTargetChange?: (target: NearbyInteractionTarget | null) => void
  private readonly hunting: HuntingSystem
  private heldWeaponMesh: THREE.Group | null = null
  private heldWeaponId: HuntingWeaponId | null = null
  private heldWeaponParent: THREE.Object3D | null = null
  private nearbyTarget: NearbyInteractionTarget | null = null
  private nearbyTargetObject: THREE.Object3D | null = null
  private activeDialogueNpc: THREE.Object3D | null = null
  private activeInterior: BuiltInterior | null = null
  private nearbyDoor: BuildingInteriorDef | null = null
  private savedOutdoorBg: THREE.Color | null = null
  private savedOutdoorFog: THREE.Fog | null = null
  private hiddenForInterior: THREE.Object3D[] = []
  private cachedInteriors = new Map<string, BuiltInterior>()
  private companionObject: THREE.Object3D | null = null
  private cameraPreset: CameraPreset = 'medium'
  private cameraLocked = false
  private timelineRunner: CameraTimelineRunner | null = null
  private onTimelineDone?: () => void
  private readonly desiredCamPos = new THREE.Vector3()
  private readonly desiredCamTarget = new THREE.Vector3()
  private readonly lastCamFollowPos = new THREE.Vector3(0, 0, 5)
  private onCameraPresetChange?: (preset: CameraPreset) => void
  private onCameraLockChange?: (locked: boolean) => void
  private playerPosture: PlayerPosture = 'standing'
  private postureSpot: InteriorInteractable | null = null
  private nearbyFurniture: InteriorInteractable | null = null
  private readonly savedStandingPos = new THREE.Vector3()
  private onFurnitureStateChange?: (state: FurnitureState) => void
  private pettingAnim: {
    animal: THREE.Object3D
    elapsed: number
    duration: number
    targetPlayerYaw: number
    targetAnimalYaw: number
    baseAnimalY: number
    baseAnimalZRot: number
    canScoot: boolean
  } | null = null
  private pettingFx: PettingFx
  private interactionFx: InteractionFx
  private companionCommand: CompanionCommand = 'follow'
  private companionJumpVel = 0
  private onBallReturnedCb?: () => void
  private followingNpc: {
    object: THREE.Object3D
    name: string
    origParent: THREE.Object3D | null
    origPos: THREE.Vector3
    origRotY: number
    originZone: WorldZoneId
  } | null = null
  private carriedAnimal: {
    object: THREE.Object3D
    speciesKey: string
    label: string
    origParent: THREE.Object3D | null
    origPos: THREE.Vector3
    origRotY: number
    originZone: WorldZoneId
  } | null = null
  private harvestCooldowns = new WeakMap<THREE.Object3D, number>()
  private feedCooldowns = new WeakMap<THREE.Object3D, number>()
  private npcPoseCycle = new WeakMap<THREE.Object3D, number>()
  private animalCustomNames: Record<string, string> = {}
  private onSocialStateSync?: (info: { followingNpcName: string | null; carriedAnimalLabel: string | null; nearWater: boolean; hasCompanion: boolean }) => void
  private lastNearWater = false
  private rainUmbrellaCheckTimer = 0
  private mountVelX = 0
  private mountVelZ = 0
  private mountedAnimal: {
    object: THREE.Object3D
    species: MountSpecies
    label: string
    isVehicle: boolean
    seatHeight: number
    seatOffsetZ: number
    speedMult: number
    colliderRadius: number
    baseY: number
    origParent: THREE.Object3D | null
    origLocalPos: THREE.Vector3
    origLocalRotY: number
    originZone: WorldZoneId
  } | null = null
  private nearbyMount: {
    object: THREE.Object3D
    species: MountSpecies
    label: string
    isVehicle: boolean
  } | null = null
  private mountTransition: {
    phase: 'mounting' | 'dismounting'
    elapsed: number
    duration: number
    startPos: THREE.Vector3
    endPos: THREE.Vector3
    arcHeight: number
    startYaw: number
    endYaw: number
    parkedEntityId?: string
    parkedPos?: [number, number, number]
    wasVehicle?: boolean
  } | null = null
  private pendingMount: {
    object: THREE.Object3D
    species: MountSpecies
    label: string
    isVehicle: boolean
    seatHeight: number
    seatOffsetZ: number
    speedMult: number
    colliderRadius: number
    sideDist: number
  } | null = null
  private furnitureTransition: {
    phase: 'entering' | 'exiting'
    kind: 'seat' | 'bed'
    elapsed: number
    duration: number
    startPos: THREE.Vector3
    endPos: THREE.Vector3
    startYaw: number
    endYaw: number
    startFarmerRotX: number
    endFarmerRotX: number
    startFarmerY: number
    endFarmerY: number
    arcHeight: number
  } | null = null
  private atmosphere: AtmosphereSystem
  private graphicsQuality: GraphicsQuality = 'medium'
  private readonly vehicleHeadlight = new THREE.PointLight(0xfff3b0, 0, 18, 1.6)
  private readonly vehicleHeadlightPool = new THREE.Mesh(getLampPoolGeometry(), getLampPoolMaterial())
  private onMountStateChange?: (state: MountState) => void
  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || event.target !== this.renderer.domElement) return
    this.pointerDown = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now() }
  }
  private readonly onPointerUp = (event: PointerEvent) => this.setMoveTarget(event)
  private readonly onKeyDown = (event: KeyboardEvent) => {
    const k = event.key.toLowerCase()
    this.keys.add(k)
    if (this.mode === 'explore' && this.getActiveZoneId() === 'forest') {
      if (k === 'f' || k === 'j') this.fireHuntingWeapon()
      else if (k === '1') this.selectHuntingWeapon('slingshot')
      else if (k === '2') this.selectHuntingWeapon('bow')
      else if (k === '3') this.selectHuntingWeapon('pistol')
    }
  }
  private readonly onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase())
  private readonly onResize = () => this.resize()

  constructor(
    private readonly host: HTMLElement,
    buildWorld: (scene: THREE.Scene, player: THREE.Group, project?: WorldProject) => void,
    onAssetProgress?: (progress: WorldAssetProgress) => void,
    project?: WorldProject,
  ) {
    this.scene.background = new THREE.Color('#b8d7d2')
    this.hunting = new HuntingSystem(this.scene)
    this.scene.fog = new THREE.Fog('#b8d7d2', 90, 360)
    this.camera.position.set(14, 12, 18)
    const isHighDprOrTouch =
      window.devicePixelRatio >= 1.5 ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isHighDprOrTouch,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    host.appendChild(this.renderer.domElement)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.16
    this.controls.enablePan = false
    this.controls.rotateSpeed = isHighDprOrTouch ? 0.42 : 0.65
    this.controls.zoomSpeed = isHighDprOrTouch ? 0.6 : 0.85
    this.controls.minDistance = 4
    this.controls.maxDistance = 60
    this.controls.maxPolarAngle = Math.PI / 2.03
    this.controls.target.set(0, 1.5, 0)
    this.syncCameraControlsState()
    this.scene.userData.reportAssetProgress = onAssetProgress
    const ringGeo = new THREE.RingGeometry(0.9, 1.18, 28)
    ringGeo.rotateX(-Math.PI / 2)
    this.selectionRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    )
    this.selectionRing.visible = false
    this.selectionRing.position.y = 0.06
    this.scene.add(this.selectionRing)
    this.player.position.set(0, 0, 5)
    this.lastCamFollowPos.copy(this.player.position)
    buildWorld(this.scene, this.player, project)
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp)
    this.scene.add(this.player)
    this.vehicleHeadlight.position.set(0, 1.35, 2.2)
    this.vehicleHeadlight.visible = false
    this.player.add(this.vehicleHeadlight)
    this.vehicleHeadlightPool.position.set(0, 0.06, 4.4)
    this.vehicleHeadlightPool.scale.set(4.8, 1, 8.2)
    this.vehicleHeadlightPool.visible = false
    this.vehicleHeadlightPool.castShadow = false
    this.vehicleHeadlightPool.receiveShadow = false
    this.player.add(this.vehicleHeadlightPool)
    this.atmosphere = new AtmosphereSystem(this.scene)
    this.pettingFx = new PettingFx(this.scene)
    this.interactionFx = new InteractionFx(this.scene)
    this.setGraphicsQuality(this.graphicsQuality)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('resize', this.onResize)
    this.setTime(this.currentTime)
    this.resize()
    this.animate()
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality
    const profile = QUALITY_PROFILES[quality]
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, profile.pixelRatioCap))
    this.renderer.shadowMap.enabled = profile.shadows
    this.renderer.shadowMap.autoUpdate = quality === 'high'
    this.camera.far = profile.cameraFar
    this.camera.updateProjectionMatrix()
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = profile.fogRange[0]
      this.scene.fog.far = profile.fogRange[1]
    }
    if (this.savedOutdoorFog) {
      this.savedOutdoorFog.near = profile.fogRange[0]
      this.savedOutdoorFog.far = profile.fogRange[1]
    }
    for (const landmarkName of ['DistantTown', 'DistantForest']) {
      const obj = this.scene.getObjectByName(landmarkName)
      if (obj) obj.visible = !profile.hideDistantLandmarks && !this.activeInterior
    }
    const dayNightState = this.scene.userData.dayNight as DayNightState | undefined
    if (dayNightState?.sun) {
      dayNightState.sun.castShadow = profile.shadows
      const s = dayNightState.sun.shadow
      if (s.mapSize.x !== profile.shadowMapSize || s.mapSize.y !== profile.shadowMapSize) {
        s.mapSize.set(profile.shadowMapSize, profile.shadowMapSize)
        if (s.map) {
          s.map.dispose()
          s.map = null
        }
      }
    }
    if (profile.shadows) {
      this.renderer.shadowMap.needsUpdate = true
    }
    const clouds = this.scene.userData.clouds as THREE.Group[] | undefined
    if (clouds) {
      for (let i = 0; i < clouds.length; i++) {
        clouds[i]!.visible = i < profile.visibleClouds
      }
    }
    this.atmosphere.setQualityScale(profile.particleScale)
    this.applyQualityToSubtree(this.scene)
    this.updateNearestOutdoorLights(Boolean(this.scene.userData.isNight))
    this.resize()
  }

  private applyQualityToSubtree(root: THREE.Object3D): void {
    const profile = QUALITY_PROFILES[this.graphicsQuality]
    const maxAniso = Math.min(profile.anisotropy, this.renderer.capabilities.getMaxAnisotropy())
    const seenMats = new Set<THREE.Material>()
    const seenTex = new Set<THREE.Texture>()
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      if (obj.userData?.isBlobShadow) {
        obj.visible = !profile.shadows
        return
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) {
        if (seenMats.has(m)) continue
        seenMats.add(m)
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial) {
          if (profile.disableBumpMaps) {
            if (m.bumpMap) {
              m.userData.__origBumpMap = m.bumpMap
              m.bumpMap = null
              m.needsUpdate = true
            }
          } else if (m.userData.__origBumpMap && !m.bumpMap) {
            m.bumpMap = m.userData.__origBumpMap as THREE.Texture
            m.needsUpdate = true
          }
          for (const tex of [m.map, m.bumpMap]) {
            if (tex && !seenTex.has(tex)) {
              seenTex.add(tex)
              if (tex.anisotropy !== maxAniso) {
                tex.anisotropy = maxAniso
                tex.needsUpdate = true
              }
            }
          }
        }
      }
    })
  }

  getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQuality
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return
    this.paused = paused
    if (paused) {
      if (this.frame) {
        cancelAnimationFrame(this.frame)
        this.frame = 0
      }
      return
    }
    this.clock.getDelta()
    this.fpsFrames = 0
    this.fpsLastTime = performance.now()
    if (!this.frame && !this.scene.userData.disposed) {
      this.animate()
    }
  }

  getRenderStats(): RenderStats {
    const info = this.renderer.info
    return {
      fps: this.currentFps,
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
    }
  }

  teleport(location: WorldLocation): void {
    if (this.mountedAnimal) this.dismountAnimal(true)
    if (this.playerPosture !== 'standing') this.standUp()
    if (this.activeInterior) {
      this.exitInterior()
    }
    this.endDialogue()
    this.movePath = []
    this.player.position.set(location.position[0], 0, location.position[2] + 3)
    this.oldPlayerPosition.copy(this.player.position)
    if (this.companionObject) {
      this.companionObject.position.set(location.position[0] + 1.0, 0, location.position[2] + 4.2)
    }
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    const applyCameraAndStream = () => {
      const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
      if (streamer?.update(this.player.position.x, this.player.position.z)) {
        this.onChunkStats?.(streamer.getStats())
      }
      this.target.set(location.position[0], 1.2, location.position[2])
      this.camera.position.set(location.position[0] + 14, 12, location.position[2] + 18)
      this.controls.target.copy(this.target)
      this.lastCamFollowPos.copy(this.player.position)
      this.controls.update()
    }
    if (zoneManager) {
      let targetZone: WorldZoneId | null = null
      if (['farmstead', 'terraces', 'orchard', 'mill', 'market', 'irrigation', 'city', 'forest'].includes(location.id)) {
        targetZone = location.id as WorldZoneId
      } else if (location.id === 'pond' || location.id === 'windmill') {
        targetZone = 'farmstead'
      }
      if (targetZone && !zoneManager.isZoneLoaded(targetZone)) {
        zoneManager.requestActiveZone(targetZone, applyCameraAndStream)
        return
      }
      if (targetZone) zoneManager.setActiveZone(targetZone)
    }
    applyCameraAndStream()
  }

  setZoneChangeCallback(cb: (zoneId: WorldZoneId) => void): void {
    this.onZoneChange = cb
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    if (zoneManager) {
      zoneManager.setOnChange((zoneId) => {
        this.updateNearestOutdoorLights(Boolean(this.scene.userData.isNight))
        this.onZoneChange?.(zoneId)
      })
      zoneManager.setOnLoading((name) => this.onZoneLoading?.(name))
      zoneManager.setOnDetailAttached((detail) => {
        this.applyQualityToSubtree(detail)
        if (this.scene.userData.isNight) applyNightEmissives(detail, true)
      })
      cb(zoneManager.getActiveZoneId())
    }
  }

  setZoneLoadingCallback(cb: (zoneName: string | null) => void): void {
    this.onZoneLoading = cb
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    zoneManager?.setOnLoading((name) => this.onZoneLoading?.(name))
  }

  setInteriorChangeCallback(cb: (state: { active: BuildingInteriorDef | null; nearby: BuildingInteriorDef | null }) => void): void {
    this.onInteriorChange = cb
  }

  setInteractionTargetCallback(cb: (target: NearbyInteractionTarget | null) => void): void {
    this.onInteractTargetChange = cb
  }

  setBallReturnedCallback(cb: () => void): void {
    this.onBallReturnedCb = cb
  }

  setSocialStatusCallback(cb: (info: { followingNpcName: string | null; carriedAnimalLabel: string | null; nearWater: boolean; hasCompanion: boolean }) => void): void {
    this.onSocialStateSync = cb
    this.emitSocialStatus()
  }

  setAnimalCustomNames(names: Record<string, string>): void {
    this.animalCustomNames = { ...names }
    if (this.nearbyTarget?.kind === 'animal' && this.nearbyTargetObject) {
      const entityKey = this.nearbyTarget.entityKey ?? this.getEntityKey(this.nearbyTargetObject, this.nearbyTarget.key)
      const custom = this.animalCustomNames[entityKey]
      if (custom && custom !== this.nearbyTarget.label) {
        this.nearbyTarget = { ...this.nearbyTarget, label: custom }
        this.onInteractTargetChange?.(this.nearbyTarget)
      }
    }
  }

  private emitSocialStatus(): void {
    this.onSocialStateSync?.({
      followingNpcName: this.followingNpc?.name ?? null,
      carriedAnimalLabel: this.carriedAnimal?.label ?? null,
      nearWater: this.isNearWater(),
      hasCompanion: Boolean(this.companionObject),
    })
  }

  private getEntityKey(obj: THREE.Object3D, fallback: string): string {
    const id = obj.userData?.entityId
    if (typeof id === 'string' && id) return id
    return obj.name || fallback
  }

  isNearWater(): boolean {
    if (this.activeInterior) return false
    const zone = this.getActiveZoneId()
    const px = this.player.position.x
    const pz = this.player.position.z
    if (zone === 'farmstead') return Math.hypot(px - 13, pz + 15) <= 10.5
    if (zone === 'irrigation') return true
    if (zone === 'city') return pz >= 46
    return false
  }

  canCarrySpecies(speciesKey?: string): boolean {
    return ['chicken', 'rooster', 'chick', 'rabbit', 'cat', 'duck', 'goose'].includes(speciesKey ?? '')
  }

  getHarvestItemForSpecies(speciesKey?: string): InventoryItemId | null {
    if (speciesKey === 'cow') return 'milk'
    if (speciesKey === 'chicken' || speciesKey === 'rooster') return 'egg'
    if (speciesKey === 'sheep') return 'wool'
    return null
  }

  setCompanionCommand(cmd: CompanionCommand): void {
    this.companionCommand = cmd
    if (this.companionObject) {
      const wp = new THREE.Vector3()
      this.companionObject.getWorldPosition(wp)
      this.interactionFx.spawnBurst(wp, 'star', 2)
    }
  }

  triggerCompanionJump(): boolean {
    if (!this.companionObject) return false
    this.companionJumpVel = 4.6
    this.pettingFx.spawnHearts(this.companionObject, 2)
    return true
  }

  private getActiveNpcsList(): THREE.Object3D[] {
    const npcs: THREE.Object3D[] = []
    if (this.activeInterior) {
      for (const a of this.activeInterior.actors) {
        if (a.kind === 'npc') npcs.push(a.object)
      }
      return npcs
    }
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    if (!zoneManager || zoneManager.getActiveZoneId() === 'farmstead') {
      const list = this.scene.userData.npcs as THREE.Object3D[] | undefined
      if (list) npcs.push(...list)
    } else {
      for (const a of zoneManager.getActiveActors()) {
        if (a.kind === 'npc') npcs.push(a.object)
      }
    }
    return npcs
  }

  private getActiveAnimalsList(): THREE.Object3D[] {
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    if (!zoneManager || zoneManager.getActiveZoneId() === 'farmstead') {
      return (this.scene.userData.animals as THREE.Object3D[] | undefined) ?? []
    }
    return zoneManager.getActiveActors().filter((a) => a.kind === 'animal').map((a) => a.object)
  }

  private releaseFollower(f: NonNullable<typeof this.followingNpc>): void {
    if (this.getActiveZoneId() !== f.originZone) {
      f.object.position.copy(f.origPos)
      f.object.rotation.y = f.origRotY
      if (f.origParent && f.object.parent !== f.origParent) f.origParent.add(f.object)
    } else if (f.origParent && f.object.parent !== f.origParent) {
      f.origParent.attach(f.object)
    }
  }

  performNpcAction(
    action: 'highfive' | 'hug' | 'gift' | 'follow' | 'pose' | 'sit_together' | 'show_animal' | 'rps' | 'help_feed',
  ): { ok: boolean; npcName: string; message: string; posed?: string; rpsOutcome?: 'win' | 'lose' | 'draw' } {
    const obj = action === 'follow' && this.followingNpc && (!this.nearbyTargetObject || this.nearbyTarget?.kind !== 'npc')
      ? this.followingNpc.object
      : this.nearbyTarget?.kind === 'npc'
        ? this.nearbyTargetObject
        : this.followingNpc?.object ?? null
    if (!obj) return { ok: false, npcName: '', message: 'Dekati warga dulu' }
    const npcName =
      (obj.name || (obj.userData?.displayName as string | undefined) || this.nearbyTarget?.label || this.followingNpc?.name || 'Warga')

    const wp = new THREE.Vector3()
    obj.getWorldPosition(wp)
    const playAction = obj.userData?.playAction as ((pose: string) => boolean) | undefined
    const faceApi = obj.userData?.face as {
      setExpression?: (id: string) => void
      startTalking?: (style: string, duration?: number) => void
    } | undefined
    const pModel = this.getPlayerModel()
    const pPlay = pModel?.userData?.playAction as ((pose: string) => boolean) | undefined
    const pFace = pModel?.userData?.face as { setExpression?: (id: string) => void } | undefined

    if (action === 'follow') {
      if (this.followingNpc && this.followingNpc.object === obj) {
        const f = this.followingNpc
        this.followingNpc = null
        this.releaseFollower(f)
        this.emitSocialStatus()
        return { ok: true, npcName: f.name, message: `${f.name} berhenti mengikuti` }
      }
      if (this.followingNpc) {
        const prev = this.followingNpc
        this.followingNpc = null
        this.releaseFollower(prev)
      }
      const origParent = obj.parent
      const origPos = obj.position.clone()
      const origRotY = obj.rotation.y
      const originZone = this.getActiveZoneId()
      if (origParent !== this.scene) this.scene.attach(obj)
      this.followingNpc = { object: obj, name: npcName, origParent, origPos, origRotY, originZone }
      playAction?.('greet')
      faceApi?.setExpression?.('happy')
      this.pettingFx.spawnHearts(obj, 2)
      this.emitSocialStatus()
      return { ok: true, npcName, message: `${npcName} ikut jalan!` }
    }

    if (action === 'pose') {
      const poses = ['greet', 'laugh', 'explain', 'working']
      const idx = (this.npcPoseCycle.get(obj) ?? 0) % poses.length
      const nextPose = poses[idx]!
      this.npcPoseCycle.set(obj, idx + 1)
      obj.rotation.y = Math.atan2(this.camera.position.x - wp.x, this.camera.position.z - wp.z)
      playAction?.(nextPose)
      faceApi?.setExpression?.(idx % 2 === 0 ? 'wink' : 'laughing')
      this.interactionFx.spawnBurst(wp, 'star', 4)
      return { ok: true, npcName, message: `${npcName} pose foto!`, posed: nextPose }
    }

    this.turnActorTowardPlayer(obj)
    if (Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z) > 0.05 && this.playerPosture === 'standing') {
      this.player.rotation.y = Math.atan2(wp.x - this.player.position.x, wp.z - this.player.position.z)
    }

    if (action === 'highfive') {
      pPlay?.('highfive')
      pFace?.setExpression?.('laughing')
      playAction?.('highfive')
      faceApi?.setExpression?.('laughing')
      this.interactionFx.spawnBurst(wp, 'star', 5)
      this.pettingFx.spawnHearts(obj, 2)
      return { ok: true, npcName, message: `Tos dengan ${npcName}!` }
    }

    if (action === 'hug') {
      pPlay?.('hug')
      pFace?.setExpression?.('love')
      playAction?.('hug')
      faceApi?.setExpression?.('love')
      this.pettingFx.spawnHearts(obj, 4)
      return { ok: true, npcName, message: `Peluk hangat ${npcName}!` }
    }

    if (action === 'gift') {
      pPlay?.('gift')
      pFace?.setExpression?.('happy')
      playAction?.('laugh')
      faceApi?.setExpression?.('love')
      this.pettingFx.spawnHearts(obj, 3)
      this.interactionFx.spawnBurst(wp, 'star', 4)
      return { ok: true, npcName, message: `${npcName} senang menerima hadiah!` }
    }

    if (action === 'rps') {
      const signs = ['✊', '✋', '✌️'] as const
      const pIdx = Math.floor(Math.random() * 3)
      const nIdx = Math.floor(Math.random() * 3)
      const pSign = signs[pIdx]!
      const nSign = signs[nIdx]!
      const outcome: 'win' | 'lose' | 'draw' =
        pIdx === nIdx ? 'draw' : (pIdx - nIdx + 3) % 3 === 1 ? 'win' : 'lose'
      pPlay?.('highfive')
      playAction?.('highfive')
      this.interactionFx.spawnFloatingEmoji(this.player, pSign, 2.2, 2.15)
      this.interactionFx.spawnFloatingEmoji(obj, nSign, 2.2, 2.15)
      if (outcome === 'win') {
        pFace?.setExpression?.('laughing')
        faceApi?.setExpression?.('surprised')
        this.interactionFx.spawnBurst(wp, 'star', 6)
        this.pettingFx.spawnHearts(obj, 2)
        return { ok: true, npcName, rpsOutcome: 'win', message: `Menang! ${pSign} vs ${nSign} (+10🪙)` }
      }
      if (outcome === 'draw') {
        pFace?.setExpression?.('happy')
        faceApi?.setExpression?.('happy')
        this.interactionFx.spawnBurst(wp, 'bubble', 4)
        return { ok: true, npcName, rpsOutcome: 'draw', message: `Seri! ${pSign} vs ${nSign} (+3🪙)` }
      }
      pFace?.setExpression?.('shy')
      faceApi?.setExpression?.('laughing')
      playAction?.('laugh')
      return { ok: true, npcName, rpsOutcome: 'lose', message: `Kalah seru! ${pSign} vs ${nSign}` }
    }

    if (action === 'help_feed') {
      const animals = this.getActiveAnimalsList()
      let nearest: THREE.Object3D | null = null
      let bestDist = Infinity
      const awp = new THREE.Vector3()
      for (const a of animals) {
        if (a === this.mountedAnimal?.object || a === this.carriedAnimal?.object || a.userData?.waterArea) continue
        a.getWorldPosition(awp)
        const d = Math.hypot(awp.x - wp.x, awp.z - wp.z)
        if (d < bestDist) {
          bestDist = d
          nearest = a
        }
      }
      if (nearest) {
        nearest.getWorldPosition(awp)
        obj.rotation.y = Math.atan2(awp.x - wp.x, awp.z - wp.z)
        this.interactionFx.spawnFeedBasket(obj, 'crumb')
        this.interactionFx.spawnBurst(awp, 'crumb', 6)
        this.pettingFx.spawnHearts(nearest, 2)
      } else {
        this.interactionFx.spawnFeedBasket(obj, 'crumb')
        this.interactionFx.spawnBurst(wp, 'crumb', 6)
      }
      playAction?.('gift')
      faceApi?.setExpression?.('happy')
      this.pettingFx.spawnHearts(obj, 1)
      return { ok: true, npcName, message: `${npcName} ikut membantu memberi pakan!` }
    }

    if (action === 'sit_together') {
      const sideX = this.player.position.x + Math.cos(this.player.rotation.y) * 1.15
      const sideZ = this.player.position.z - Math.sin(this.player.rotation.y) * 1.15
      obj.position.set(sideX, this.player.position.y, sideZ)
      obj.rotation.y = this.player.rotation.y
      pPlay?.('sit')
      playAction?.('sit')
      faceApi?.setExpression?.('happy')
      faceApi?.startTalking?.('happy', 4.5)
      pFace?.setExpression?.('happy')
      this.interactionFx.spawnTeaBreak(obj, this.player, 5.5)
      this.pettingFx.spawnHearts(obj, 2)
      return { ok: true, npcName, message: `Ngobrol & minum teh bareng ${npcName}!` }
    }

    if (!this.carriedAnimal && !this.companionObject) {
      return { ok: false, npcName, message: 'Gendong hewan atau bawa peliharaan dulu!' }
    }
    const petName = this.carriedAnimal?.label ?? 'Peliharaan'
    playAction?.('laugh')
    faceApi?.setExpression?.('love')
    this.pettingFx.spawnHearts(obj, 3)
    this.interactionFx.spawnBurst(wp, 'star', 4)
    return { ok: true, npcName, message: `${npcName}: Lucunya ${petName}!` }
  }

  performAnimalAction(
    action: 'pet' | 'feed' | 'carry' | 'groom' | 'harvest' | 'play_ball' | 'play_tug' | 'water',
  ): { ok: boolean; speciesKey?: string; label?: string; harvested?: InventoryItemId; cooldownLeft?: number; message: string } {
    if (action === 'play_ball') {
      const targetSp = this.nearbyTarget?.kind === 'animal' ? (this.nearbyTarget.speciesKey ?? '') : ''
      if (targetSp && targetSp !== 'dog' && targetSp !== 'cat') {
        return { ok: false, message: 'Hanya anjing dan kucing yang bisa main bola!' }
      }
      this.interactionFx.throwBall(this.player.position, this.player.rotation.y)
      const pPlay = this.getPlayerModel()?.userData?.playAction as ((p: string) => boolean) | undefined
      pPlay?.('greet')
      return { ok: true, message: 'Bola dilempar! Anjing/kucing mengejar!' }
    }

    if (action === 'play_tug') {
      const target = this.nearbyTarget
      const obj = this.nearbyTargetObject
      const targetSp = target?.kind === 'animal' ? (target.speciesKey ?? '') : ''
      if (!obj || (targetSp !== 'dog' && targetSp !== 'cat')) {
        return { ok: false, message: 'Dekati anjing atau kucing untuk main tali!' }
      }
      const awp = new THREE.Vector3()
      obj.getWorldPosition(awp)
      this.player.rotation.y = Math.atan2(awp.x - this.player.position.x, awp.z - this.player.position.z)
      engageAnimalInteraction(obj, 'play', 3.4, this.player.position)
      this.interactionFx.startTugPlay(obj, this.player, () => {
        this.pettingFx.spawnHearts(obj, 3)
      })
      return { ok: true, speciesKey: targetSp, label: target?.label, message: `Main tarik tali dengan ${target?.label}!` }
    }

    if (action === 'water') {
      const target = this.nearbyTarget
      const obj = this.nearbyTargetObject
      const targetSp = target?.kind === 'animal' ? (target.speciesKey ?? '') : ''
      const isDrinker = ['cow', 'buffalo', 'horse', 'sheep', 'goat', 'alpaca'].includes(targetSp)
      if (!obj || !isDrinker) {
        return { ok: false, message: 'Dekati ternak besar untuk memberi minum!' }
      }
      const awp = new THREE.Vector3()
      obj.getWorldPosition(awp)
      this.player.rotation.y = Math.atan2(awp.x - this.player.position.x, awp.z - this.player.position.z)
      engageAnimalInteraction(obj, 'drink', 6.8, this.player.position)
      this.interactionFx.startWaterTrough(obj, this.player, () => {
        this.pettingFx.spawnHearts(obj, 2)
      })
      return { ok: true, speciesKey: targetSp, label: target?.label, message: `Mengisi palung air untuk ${target?.label}!` }
    }

    if (action === 'carry' && this.carriedAnimal) {
      return this.dropCarriedAnimal()
    }

    if (action === 'feed') {
      const targetSp = this.nearbyTarget?.kind === 'animal' ? (this.nearbyTarget.speciesKey ?? '') : ''
      const isHayEater = ['cow', 'buffalo', 'horse', 'sheep', 'goat', 'alpaca'].includes(targetSp)
      const pPlayFeed = this.getPlayerModel()?.userData?.playAction as ((pose: string) => boolean) | undefined

      if (isHayEater && this.nearbyTargetObject) {
        const animalObj = this.nearbyTargetObject
        const now = performance.now()
        const fullUntil = this.feedCooldowns.get(animalObj) ?? 0
        if (now < fullUntil) {
          const left = Math.ceil((fullUntil - now) / 1000)
          return { ok: false, cooldownLeft: left, message: `${this.nearbyTarget?.label ?? 'Hewan'} sudah kenyang (${left} dtk lagi)` }
        }
        this.feedCooldowns.set(animalObj, now + 45_000)
        const awp = new THREE.Vector3()
        animalObj.getWorldPosition(awp)
        // Place golden hay pile right in front of the animal's head
        const hayPos = new THREE.Vector3(
          awp.x + Math.sin(animalObj.rotation.y) * 1.15,
          0,
          awp.z + Math.cos(animalObj.rotation.y) * 1.15,
        )
        this.player.rotation.y = Math.atan2(hayPos.x - this.player.position.x, hayPos.z - this.player.position.z)
        pPlayFeed?.('gift')
        this.interactionFx.spawnFeedBasket(this.player, 'hay')
        this.interactionFx.spawnHayPile(hayPos, 6.5)
        this.interactionFx.spawnBurst(hayPos, 'straw', 6)

        engageAnimalInteraction(animalObj, 'feed', 5.0, hayPos)
        this.pettingFx.spawnHearts(animalObj, 2)
        if (this.followingNpc) {
          this.performNpcAction('help_feed')
        }
        return { ok: true, message: `Memberi jerami untuk ${this.nearbyTarget?.label ?? 'hewan'}!` }
      }

      const forwardPos = new THREE.Vector3(
        this.player.position.x + Math.sin(this.player.rotation.y) * 1.9,
        0.2,
        this.player.position.z + Math.cos(this.player.rotation.y) * 1.9,
      )
      const now = performance.now()
      const animals = this.getActiveAnimalsList()
      const hungryNearby: THREE.Object3D[] = []
      let nearbyAny = 0
      const wp = new THREE.Vector3()
      for (const a of animals) {
        if (a === this.mountedAnimal?.object || a === this.carriedAnimal?.object) continue
        a.getWorldPosition(wp)
        if (Math.hypot(wp.x - forwardPos.x, wp.z - forwardPos.z) <= 8.5) {
          nearbyAny++
          if (now >= (this.feedCooldowns.get(a) ?? 0)) {
            hungryNearby.push(a)
          }
        }
      }
      if (nearbyAny > 0 && hungryNearby.length === 0) {
        return { ok: false, message: 'Semua hewan di dekat sini sudah kenyang!' }
      }
      pPlayFeed?.('greet')
      this.interactionFx.spawnFeedBasket(this.player, 'crumb')
      this.interactionFx.spawnBurst(forwardPos, 'crumb', 8)
      let count = 0
      for (const a of hungryNearby) {
        a.getWorldPosition(wp)
        count++
        this.feedCooldowns.set(a, now + 35_000)
        const ai = a.userData?.animalAI as { target?: THREE.Vector2; wait?: number; napTimer?: number; interactTimer?: number; interactKind?: string } | undefined
        if (ai?.target && !a.userData?.waterArea) {
          ai.target.set(
            forwardPos.x + (Math.random() - 0.5) * 1.8,
            forwardPos.z + (Math.random() - 0.5) * 1.8,
          )
          ai.napTimer = 0
          ai.interactTimer = 0
          ai.interactKind = 'none'
          ai.wait = 0
        }
        a.rotation.y = Math.atan2(forwardPos.x - wp.x, forwardPos.z - wp.z)
        this.pettingFx.spawnHearts(a, 1)
      }
      if (this.companionObject) {
        this.pettingFx.spawnHearts(this.companionObject, 2)
        count++
      }
      if (this.followingNpc) {
        this.performNpcAction('help_feed')
      }
      return { ok: true, message: count > 0 ? `Pakan ditabur (${count} hewan datang!)` : 'Pakan ditabur!' }
    }

    const target = this.nearbyTarget
    const obj = this.nearbyTargetObject
    if (!target || target.kind !== 'animal' || !obj) {
      return { ok: false, message: 'Dekati hewan dulu' }
    }

    const speciesKey = target.speciesKey ?? 'animal'
    const label = target.label
    const wp = new THREE.Vector3()
    obj.getWorldPosition(wp)

    if (action === 'pet') {
      const res = this.interactWithNearby()
      return { ok: Boolean(res), speciesKey, label, message: res?.pet?.message ?? `${label} senang dielus!` }
    }

    if (action === 'carry') {
      if (!this.canCarrySpecies(speciesKey)) {
        return { ok: false, speciesKey, label, message: `${label} terlalu besar untuk digendong` }
      }
      if (this.mountedAnimal) return { ok: false, speciesKey, label, message: 'Turun dulu sebelum menggendong' }
      const origParent = obj.parent
      const origPos = obj.position.clone()
      const origRotY = obj.rotation.y
      const originZone = this.getActiveZoneId()
      obj.userData.__isMounted = true
      this.player.add(obj)
      // Cradle small animals right in front of the character's hands at waist/chest height
      const carryY = speciesKey === 'chicken' || speciesKey === 'rooster' || speciesKey === 'duck' || speciesKey === 'goose'
        ? 0.66
        : speciesKey === 'chick' || speciesKey === 'rabbit'
          ? 0.72
          : 0.62
      obj.position.set(0, carryY, 0.44)
      obj.rotation.set(0, Math.PI * 0.5, 0)
      const pPlayCarry = this.getPlayerModel()?.userData?.playAction as ((pose: string) => boolean) | undefined
      pPlayCarry?.('carry')
      this.carriedAnimal = { object: obj, speciesKey, label, origParent, origPos, origRotY, originZone }
      this.pettingFx.spawnHearts(obj, 2)
      this.emitSocialStatus()
      return { ok: true, speciesKey, label, message: `Menggendong ${label}` }
    }

    if (action === 'groom') {
      this.player.rotation.y = Math.atan2(wp.x - this.player.position.x, wp.z - this.player.position.z)
      engageAnimalInteraction(obj, 'bath', 3.4, this.player.position)
      this.interactionFx.startBath(obj, this.player, () => {
        this.pettingFx.spawnHearts(obj, 3)
        const bump = obj.userData?.__bumpState as { hopVel?: number } | undefined
        if (bump && !obj.userData?.waterArea) bump.hopVel = Math.max(bump.hopVel ?? 0, 2.4)
      })
      return { ok: true, speciesKey, label, message: `Memandikan ${label} (siram → gosok → bilas)!` }
    }

    const item = this.getHarvestItemForSpecies(speciesKey)
    if (!item) return { ok: false, speciesKey, label, message: `${label} tidak menghasilkan panen` }
    const now = performance.now()
    const readyAt = this.harvestCooldowns.get(obj) ?? 0
    if (now < readyAt) {
      const left = Math.ceil((readyAt - now) / 1000)
      return { ok: false, speciesKey, label, cooldownLeft: left, message: `Tunggu ${left} dtk lagi` }
    }
    this.harvestCooldowns.set(obj, now + 30_000)
    const pModelHarvest = this.getPlayerModel()
    const pPlayHarvest = pModelHarvest?.userData?.playAction as ((pose: string) => boolean) | undefined
    if (speciesKey === 'cow') {
      // Face the cow's side/udder and crouch down to milk
      const cowYaw = obj.rotation.y
      const sideRightX = Math.cos(cowYaw)
      const sideRightZ = -Math.sin(cowYaw)
      const backX = -Math.sin(cowYaw)
      const backZ = -Math.cos(cowYaw)
      const relX = this.player.position.x - wp.x
      const relZ = this.player.position.z - wp.z
      const sideSign = relX * sideRightX + relZ * sideRightZ >= 0 ? 1 : -1
      const udderX = wp.x + backX * 0.28
      const udderZ = wp.z + backZ * 0.28
      const spotX = udderX + sideRightX * sideSign * 0.72
      const spotZ = udderZ + sideRightZ * sideSign * 0.72
      this.player.position.set(spotX, this.player.position.y, spotZ)
      this.player.rotation.y = Math.atan2(udderX - spotX, udderZ - spotZ)
      engageAnimalInteraction(obj, 'harvest', 3.0, this.player.position)
      pPlayHarvest?.('milk')
      this.interactionFx.spawnBurst(new THREE.Vector3(udderX, 0.55, udderZ), 'bubble', 7)
    } else if (speciesKey === 'sheep') {
      this.player.rotation.y = Math.atan2(wp.x - this.player.position.x, wp.z - this.player.position.z)
      engageAnimalInteraction(obj, 'harvest', 2.6, this.player.position)
      this.interactionFx.startShear(obj, this.player, () => {
        this.pettingFx.spawnHearts(obj, 2)
      })
      return { ok: true, speciesKey, label, harvested: item, message: 'Mencukur bulu domba...' }
    } else {
      this.player.rotation.y = Math.atan2(wp.x - this.player.position.x, wp.z - this.player.position.z)
      engageAnimalInteraction(obj, 'harvest', 2.0, this.player.position)
      pPlayHarvest?.('working')
    }
    this.interactionFx.spawnBurst(wp, 'star', 5)
    this.pettingFx.spawnHearts(obj, 2)
    return { ok: true, speciesKey, label, harvested: item, message: speciesKey === 'cow' ? 'Memerah susu sapi...' : `Panen berhasil!` }
  }

  dropCarriedAnimal(): { ok: boolean; label?: string; message: string } {
    const c = this.carriedAnimal
    if (!c) return { ok: false, message: 'Tidak sedang menggendong hewan' }
    this.carriedAnimal = null
    c.object.userData.__isMounted = false
    const pPlayIdle = this.getPlayerModel()?.userData?.playAction as ((pose: string) => boolean) | undefined
    pPlayIdle?.('idle')
    c.object.rotation.set(0, c.origRotY, 0)
    if (this.getActiveZoneId() !== c.originZone) {
      c.object.position.copy(c.origPos)
      if (c.origParent) c.origParent.add(c.object)
      const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
      streamer?.update(this.player.position.x, this.player.position.z, true)
      this.emitSocialStatus()
      return { ok: true, label: c.label, message: `${c.label} kembali ke asalnya` }
    }
    const dropX = this.player.position.x + Math.sin(this.player.rotation.y) * 1.1
    const dropZ = this.player.position.z + Math.cos(this.player.rotation.y) * 1.1
    if (c.origParent) {
      c.origParent.add(c.object)
      c.object.position.set(dropX, 0, dropZ)
    } else {
      this.scene.add(c.object)
      c.object.position.set(dropX, 0, dropZ)
    }
    this.emitSocialStatus()
    return { ok: true, label: c.label, message: `${c.label} diturunkan` }
  }

  whistleCallAnimals(): number {
    this.interactionFx.spawnBurst(this.player.position, 'whistle', 1)
    let called = 0
    const animals = this.getActiveAnimalsList()
    const wp = new THREE.Vector3()
    for (const a of animals) {
      if (a === this.mountedAnimal?.object || a === this.carriedAnimal?.object || a.userData?.waterArea) continue
      a.getWorldPosition(wp)
      if (Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z) <= 16) {
        const ai = a.userData?.animalAI as { target?: THREE.Vector2; state?: string; waitTimer?: number } | undefined
        if (ai?.target) {
          ai.target.set(
            this.player.position.x + (Math.random() - 0.5) * 3.0,
            this.player.position.z + (Math.random() - 0.5) * 3.0,
          )
          ai.state = 'walk'
          ai.waitTimer = 0
        }
        a.rotation.y = Math.atan2(this.player.position.x - wp.x, this.player.position.z - wp.z)
        this.pettingFx.spawnHearts(a, 1)
        called++
      }
    }
    if (this.companionObject) {
      this.companionCommand = 'follow'
      this.companionJumpVel = 3.2
      called++
    }
    return called
  }

  tossBreadInWater(): { ok: boolean; ducks: number } {
    if (!this.isNearWater()) return { ok: false, ducks: 0 }
    const target = new THREE.Vector3(
      this.player.position.x + Math.sin(this.player.rotation.y) * 3.2,
      0.25,
      this.player.position.z + Math.cos(this.player.rotation.y) * 3.2,
    )
    this.interactionFx.spawnBurst(target, 'crumb', 7)
    let ducks = 0
    const wp = new THREE.Vector3()
    for (const a of this.getActiveAnimalsList()) {
      if (!a.userData?.waterArea) continue
      a.getWorldPosition(wp)
      if (Math.hypot(wp.x - target.x, wp.z - target.z) <= 14) {
        const ai = a.userData?.animalAI as { target?: THREE.Vector2; state?: string } | undefined
        if (ai?.target) {
          ai.target.set(target.x + (Math.random() - 0.5) * 1.4, target.z + (Math.random() - 0.5) * 1.4)
          ai.state = 'walk'
        }
        this.pettingFx.spawnHearts(a, 1)
        ducks++
      }
    }
    return { ok: true, ducks }
  }

  spawnFishRewardFx(): void {
    const pos = new THREE.Vector3(
      this.player.position.x + Math.sin(this.player.rotation.y) * 1.8,
      0.8,
      this.player.position.z + Math.cos(this.player.rotation.y) * 1.8,
    )
    this.interactionFx.spawnBurst(pos, 'star', 5)
    this.interactionFx.spawnBurst(pos, 'bubble', 4)
  }

  setHuntingChangeCallback(cb: (state: HuntingState) => void): void {
    this.hunting.setOnChange(cb)
  }

  setHuntingEventCallback(cb: (event: HuntingEvent) => void): void {
    this.hunting.setOnEvent(cb)
  }

  getHuntingState(): HuntingState {
    return this.hunting.getState()
  }

  selectHuntingWeapon(id: HuntingWeaponId): boolean {
    const ok = this.hunting.selectWeapon(id)
    if (ok) this.syncHeldHuntingWeapon(true)
    return ok
  }

  private syncHeldHuntingWeapon(force = false): void {
    const inForest = this.getActiveZoneId() === 'forest' && !this.activeInterior && !this.mountedAnimal
    const farmer = this.getPlayerModel()
    if (!inForest || !farmer) {
      if (this.heldWeaponMesh) this.heldWeaponMesh.visible = false
      return
    }
    const rig = farmer.userData.animation as {
      arms?: Array<{ pivot: THREE.Group; side?: number }>
    } | undefined
    const rightArm = rig?.arms?.find((a) => a.side === 1)?.pivot ?? rig?.arms?.[0]?.pivot
    if (!rightArm) return
    const weaponId = this.hunting.getState().equippedWeapon
    if (!force && this.heldWeaponMesh && this.heldWeaponId === weaponId && this.heldWeaponParent === rightArm) {
      this.heldWeaponMesh.visible = true
      return
    }
    if (this.heldWeaponMesh && this.heldWeaponParent) {
      this.heldWeaponParent.remove(this.heldWeaponMesh)
    }
    const model = createHuntingWeaponModel(weaponId)
    model.position.set(0, -0.44, 0.08)
    rightArm.add(model)
    this.heldWeaponMesh = model
    this.heldWeaponId = weaponId
    this.heldWeaponParent = rightArm
  }

  fireHuntingWeapon(): boolean {
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    const activeId = zoneManager?.getActiveZoneId() ?? 'farmstead'
    if (activeId !== 'forest') return false
    const origin = this.player.position.clone()
    origin.y += 1.05
    return this.hunting.fire(origin, this.player.rotation.y, zoneManager?.getActiveWildlife() ?? null, WORLD_ZONE_MAP.forest.center)
  }

  private getPlayerModel(): THREE.Group | undefined {
    for (const child of this.player.children) {
      if (child instanceof THREE.Group) return child
    }
    return undefined
  }

  private getAnimalKey(obj: THREE.Object3D): string {
    if (/^rooster_/i.test(obj.name)) return 'rooster'
    const sp = obj.userData?.species as string | undefined
    if (sp) return sp.toLowerCase()
    const match = obj.name.toLowerCase().match(/cow|buffalo|sheep|goat|horse|dog|cat|rabbit|chicken|rooster|chick|duck|goose/)
    return match ? match[0]! : 'animal'
  }

  private updateNearbyTarget(bodies: ActorBody[], maxDist = 3.2): void {
    if (this.mode !== 'explore') {
      if (this.nearbyTarget) {
        this.nearbyTarget = null
        this.nearbyTargetObject = null
        this.onInteractTargetChange?.(null)
      }
      return
    }
    const px = this.player.position.x
    const pz = this.player.position.z
    let best: ActorBody | null = null
    let bestDist = maxDist
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]!
      if (b.kind === 'player') continue
      const bx = b.object.position.x + (b.offsetX ?? 0)
      const bz = b.object.position.z + (b.offsetZ ?? 0)
      const d = Math.hypot(px - bx, pz - bz)
      if (d < bestDist) {
        bestDist = d
        best = b
      }
    }
    if (!best) {
      if (this.nearbyTarget) {
        this.nearbyTarget = null
        this.nearbyTargetObject = null
        this.onInteractTargetChange?.(null)
      }
      return
    }
    if (best.kind === 'npc') {
      const label = best.object.name || 'Warga'
      const key = `npc:${best.object.uuid}`
      if (this.nearbyTarget?.key !== key) {
        this.nearbyTarget = { kind: 'npc', key, label }
        this.nearbyTargetObject = best.object
        this.onInteractTargetChange?.(this.nearbyTarget)
      }
    } else {
      const speciesKey = this.getAnimalKey(best.object)
      const reaction = getAnimalPetReaction(speciesKey)
      const entityKey = this.getEntityKey(best.object, `animal:${best.object.uuid}`)
      const displayLabel = this.animalCustomNames[entityKey] || reaction.label
      const key = `animal:${best.object.uuid}`
      if (this.nearbyTarget?.key !== key || this.nearbyTarget.label !== displayLabel) {
        this.nearbyTarget = { kind: 'animal', key, label: displayLabel, speciesKey, entityKey }
        this.nearbyTargetObject = best.object
        this.onInteractTargetChange?.(this.nearbyTarget)
      }
    }
  }

  private updatePettingAndHearts(dt: number): void {
    this.pettingFx.update(dt)

    const anim = this.pettingAnim
    if (!anim) return
    anim.elapsed += dt
    const t = Math.min(1, anim.elapsed / anim.duration)
    // Smooth envelope: ease in, hold petting stroke, ease back out
    const env = Math.sin(t * Math.PI)

    // Smoothly turn player toward animal and animal toward player
    const angleDiff = (from: number, to: number) => {
      let d = (to - from + Math.PI) % (Math.PI * 2) - Math.PI
      if (d < -Math.PI) d += Math.PI * 2
      return d
    }
    this.player.rotation.y += angleDiff(this.player.rotation.y, anim.targetPlayerYaw) * Math.min(1, dt * 11)
    anim.animal.rotation.y += angleDiff(anim.animal.rotation.y, anim.targetAnimalYaw) * Math.min(1, dt * 10)

    // Gently bring small/medium pet right in front of the player's reaching hand
    if (anim.canScoot && t < 0.5) {
      const idealDist = 1.05
      const tx = this.player.position.x + Math.sin(anim.targetPlayerYaw) * idealDist
      const tz = this.player.position.z + Math.cos(anim.targetPlayerYaw) * idealDist
      anim.animal.position.x += (tx - anim.animal.position.x) * Math.min(1, dt * 5.5)
      anim.animal.position.z += (tz - anim.animal.position.z) * Math.min(1, dt * 5.5)
    }

    // Player lean forward, slight crouch & stroking right arm
    const farmer = this.getPlayerModel()
    if (farmer && this.playerPosture === 'standing') {
      farmer.rotation.x = env * 0.24
      farmer.position.y = -env * 0.16
      const rig = farmer.userData.animation as {
        arms?: Array<{ pivot: THREE.Group; side: number; elbow?: THREE.Group; wrist?: THREE.Group }>
      } | undefined
      const stroke = Math.sin(anim.elapsed * 14) * 0.18
      rig?.arms?.forEach(({ pivot, side, elbow, wrist }) => {
        if (side > 0) {
          pivot.rotation.x = -env * (1.05 + stroke)
          if (elbow) elbow.rotation.x = env * 0.42
          if (wrist) wrist.rotation.x = env * stroke * 0.8
        } else {
          pivot.rotation.x = -env * 0.35
        }
      })
    }

    // Animal happy wiggle
    if (!anim.animal.userData?.waterArea) {
      anim.animal.rotation.z = anim.baseAnimalZRot + Math.sin(anim.elapsed * 18) * 0.11 * env
    }

    if (t >= 1) {
      if (farmer && this.playerPosture === 'standing') {
        farmer.rotation.x = 0
        farmer.position.y = 0
        const faceApi = farmer.userData.face as { setExpression?: (e: string) => void } | undefined
        faceApi?.setExpression?.('happy')
      }
      anim.animal.rotation.z = anim.baseAnimalZRot
      this.pettingAnim = null
    }
  }

  private turnActorTowardPlayer(obj: THREE.Object3D): void {
    const wp = new THREE.Vector3()
    obj.getWorldPosition(wp)
    const dx = this.player.position.x - wp.x
    const dz = this.player.position.z - wp.z
    if (Math.hypot(dx, dz) > 0.05) {
      obj.rotation.y = Math.atan2(dx, dz)
    }
  }

  interactWithNearby(): InteractionResult | null {
    const target = this.nearbyTarget
    const obj = this.nearbyTargetObject
    if (!target || !obj) return null

    const wp = new THREE.Vector3()
    obj.getWorldPosition(wp)
    const dx = wp.x - this.player.position.x
    const dz = wp.z - this.player.position.z
    const dist = Math.hypot(dx, dz)
    const targetPlayerYaw = dist > 0.05 ? Math.atan2(dx, dz) : this.player.rotation.y
    const targetAnimalYaw = dist > 0.05 ? Math.atan2(-dx, -dz) : obj.rotation.y

    if (target.kind === 'npc') {
      this.turnActorTowardPlayer(obj)
      if (dist > 0.05 && this.playerPosture === 'standing') {
        this.player.rotation.y = targetPlayerYaw
      }
      const dialogue = getNpcDialogueProfile(target.label)
      this.activeDialogueNpc = obj
      const playAction = obj.userData?.playAction as ((pose: string) => boolean) | undefined
      const faceApi = obj.userData?.face as {
        setExpression?: (id: string) => void
        startTalking?: (style: string, duration?: number) => void
      } | undefined
      playAction?.(dialogue.pose)
      faceApi?.setExpression?.(dialogue.expression)
      faceApi?.startTalking?.(dialogue.talkStyle, 2.8)
      return { kind: 'npc', name: target.label, dialogue }
    }

    // Animal petting: start smooth turn-to-face, crouch/stroke, animal wiggle & floating hearts!
    const pet = getAnimalPetReaction(target.speciesKey ?? 'animal')
    engageAnimalInteraction(obj, 'pet', 2.2, this.player.position)
    const bump = obj.userData?.__bumpState as { hopVel?: number; tiltX?: number; tiltZ?: number } | undefined
    if (bump && pet.hopVelocity > 0 && !obj.userData?.waterArea) {
      bump.hopVel = Math.max(bump.hopVel ?? 0, pet.hopVelocity)
    }
    const playerFarmer = this.getPlayerModel()
    ;(playerFarmer?.userData.face as { setExpression?: (e: string) => void } | undefined)?.setExpression?.('love')
    this.pettingAnim = {
      animal: obj,
      elapsed: 0,
      duration: 1.25,
      targetPlayerYaw,
      targetAnimalYaw,
      baseAnimalY: obj.position.y,
      baseAnimalZRot: obj.rotation.z,
      canScoot: !obj.userData?.waterArea && target.speciesKey !== 'cow' && target.speciesKey !== 'buffalo' && target.speciesKey !== 'horse' && dist > 1.25 && dist < 3.6,
    }
    this.pettingFx.spawnHearts(obj, 3)
    return { kind: 'animal', name: pet.label, pet }
  }

  replyToNpc(choice: NpcDialogueChoice): void {
    const obj = this.activeDialogueNpc
    if (!obj) return
    this.turnActorTowardPlayer(obj)
    const playAction = obj.userData?.playAction as ((pose: string) => boolean) | undefined
    const faceApi = obj.userData?.face as {
      setExpression?: (id: string) => void
      startTalking?: (style: string, duration?: number) => void
      stopTalking?: () => void
    } | undefined
    playAction?.(choice.pose)
    faceApi?.setExpression?.(choice.expression)
    faceApi?.startTalking?.(choice.talkStyle, choice.close ? 1.4 : 2.6)
    if (choice.close) {
      this.activeDialogueNpc = null
    }
  }

  endDialogue(): void {
    const obj = this.activeDialogueNpc
    if (obj) {
      const faceApi = obj.userData?.face as { stopTalking?: () => void } | undefined
      faceApi?.stopTalking?.()
    }
    this.activeDialogueNpc = null
  }

  /** #10 Honk mounted vehicle: expanding ring, startled animals hop, nearby NPCs turn to look. */
  honkVehicle(): { ok: boolean; message: string } {
    if (!this.mountedAnimal?.isVehicle) {
      return { ok: false, message: 'Naik kendaraan dulu untuk klakson!' }
    }
    this.interactionFx.spawnBurst(this.player.position, 'whistle', 2)
    this.interactionFx.spawnBurst(this.player.position, 'star', 4)

    const wp = new THREE.Vector3()
    const animals = this.getActiveAnimalsList()
    let startled = 0
    for (const a of animals) {
      a.getWorldPosition(wp)
      if (Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z) > 12) continue
      const bump = a.userData?.__bumpState as { hopVel?: number } | undefined
      if (bump && !a.userData?.waterArea) bump.hopVel = Math.max(bump.hopVel ?? 0, 2.8)
      startled++
    }
    for (const npc of this.getActiveNpcsList()) {
      npc.getWorldPosition(wp)
      if (Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z) > 12) continue
      npc.rotation.y = Math.atan2(this.player.position.x - wp.x, this.player.position.z - wp.z)
      const face = npc.userData?.face as { setExpression?: (id: string) => void } | undefined
      face?.setExpression?.('surprised')
    }
    return { ok: true, message: startled > 0 ? `Tinn! ${startled} hewan kaget!` : 'Tinn! Klakson dibunyikan!' }
  }

  /** #11 Wash nearest vehicle using the same 3-step bucket bath animation. */
  washNearbyVehicle(): { ok: boolean; message: string } {
    const vehicles = (this.scene.userData.vehicles as THREE.Group[] | undefined) ?? []
    let nearest: THREE.Group | null = null
    let bestDist = Infinity
    for (const v of vehicles) {
      if (v === this.mountedAnimal?.object) continue
      const d = Math.hypot(v.position.x - this.player.position.x, v.position.z - this.player.position.z)
      if (d <= 4.5 && d < bestDist) {
        bestDist = d
        nearest = v
      }
    }
    if (!nearest) return { ok: false, message: 'Dekati kendaraan dulu untuk mencuci!' }
    this.player.rotation.y = Math.atan2(nearest.position.x - this.player.position.x, nearest.position.z - this.player.position.z)
    this.interactionFx.startBath(nearest, this.player, () => {
      this.interactionFx.spawnBurst(nearest!.position, 'star', 8)
    })
    return { ok: true, message: 'Mencuci kendaraan (siram → gosok → bilas)!' }
  }

  /** #12 Toggle warm glowing campfire right in front of the player. */
  toggleCampfire(): { ok: boolean; lit: boolean; message: string } {
    const pos = new THREE.Vector3(
      this.player.position.x + Math.sin(this.player.rotation.y) * 1.9,
      0,
      this.player.position.z + Math.cos(this.player.rotation.y) * 1.9,
    )
    const lit = this.interactionFx.toggleCampfire(pos)
    const pPlay = this.getPlayerModel()?.userData?.playAction as ((p: string) => boolean) | undefined
    pPlay?.(lit ? 'gift' : 'working')
    return { ok: true, lit, message: lit ? 'Api unggun dinyalakan!' : 'Api unggun dipadamkan' }
  }

  /** Harvest nearest ripe rice/corn patch in the terraced sawah zone. */
  harvestNearbyCrop(): { ok: boolean; kind?: 'rice' | 'corn'; coins?: number; message: string } {
    const terraces = this.scene.getObjectByName('Zone_Terraces')
    if (!terraces) return { ok: false, message: 'Kunjungi Sawah Terasering dulu untuk panen!' }
    const patches = terraces.userData?.cropPatches as Array<{
      kind: 'rice' | 'corn'
      label: string
      group: THREE.Group
      cx: number
      cz: number
      width: number
      depth: number
      getGrowth: () => number
      isRipe: () => boolean
      harvest: () => boolean
    }> | undefined
    if (!patches?.length) return { ok: false, message: 'Belum ada petak sawah di dekat sini!' }

    let nearest: (typeof patches)[number] | null = null
    let bestDist = Infinity
    const wp = new THREE.Vector3()
    for (const p of patches) {
      p.group.getWorldPosition(wp)
      const dx = Math.max(0, Math.abs(this.player.position.x - wp.x) - p.width * 0.5)
      const dz = Math.max(0, Math.abs(this.player.position.z - wp.z) - p.depth * 0.5)
      const d = Math.hypot(dx, dz)
      if (d <= 4.5 && d < bestDist) {
        bestDist = d
        nearest = p
      }
    }
    if (!nearest) return { ok: false, message: 'Dekati petak padi atau jagung dulu!' }
    if (!nearest.isRipe()) {
      const pct = Math.round(nearest.getGrowth() * 100)
      return { ok: false, message: `${nearest.label} masih tumbuh (${pct}%)` }
    }
    nearest.group.getWorldPosition(wp)
    this.player.rotation.y = Math.atan2(wp.x - this.player.position.x, wp.z - this.player.position.z)
    const pPlay = this.getPlayerModel()?.userData?.playAction as ((pose: string) => boolean) | undefined
    pPlay?.('working')
    this.interactionFx.spawnBurst(wp, 'straw', 10)
    this.interactionFx.spawnBurst(wp, 'star', 7)
    nearest.harvest()
    const coins = nearest.kind === 'corn' ? 15 : 12
    return { ok: true, kind: nearest.kind, coins, message: `Panen ${nearest.label} berhasil! (+${coins}🪙)` }
  }

  /** #13 Shake nearest tree to drop bouncing fruit onto the ground. */
  shakeNearbyTree(): { ok: boolean; message: string } {
    let nearest: THREE.Object3D | null = null
    let bestDist = Infinity
    const wp = new THREE.Vector3()
    for (const child of this.scene.children) {
      const id = String(child.userData?.entityId ?? '').toLowerCase()
      const asset = String(child.userData?.asset ?? '').toLowerCase()
      const name = String(child.name ?? '').toLowerCase()
      const isTree = id.includes('tree') || id.includes('pohon') || asset.includes('tree') || name.includes('tree') || name.includes('pohon')
      if (!isTree) continue
      child.getWorldPosition(wp)
      const d = Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z)
      if (d <= 5.5 && d < bestDist) {
        bestDist = d
        nearest = child
      }
    }
    if (!nearest) return { ok: false, message: 'Dekati pohon dulu untuk mengguncang!' }
    nearest.getWorldPosition(wp)
    this.player.rotation.y = Math.atan2(wp.x - this.player.position.x, wp.z - this.player.position.z)
    const pPlay = this.getPlayerModel()?.userData?.playAction as ((p: string) => boolean) | undefined
    pPlay?.('working')
    this.interactionFx.startTreeShake(nearest)
    return { ok: true, message: 'Buah berjatuhan dari pohon! (+5🪙)' }
  }

  /** Sync nearby NPCs and companion pet to face camera & hold cheerful poses in Photo Mode. */
  triggerGroupPhotoPose(): number {
    const poses = ['greet', 'laugh', 'explain', 'highfive']
    const expressions = ['laughing', 'wink', 'happy', 'love']
    const camPos = this.camera.position
    const wp = new THREE.Vector3()
    let count = 0

    const npcs = this.getActiveNpcsList()
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i]!
      npc.getWorldPosition(wp)
      if (Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z) > 14) continue
      npc.rotation.y = Math.atan2(camPos.x - wp.x, camPos.z - wp.z)
      const play = npc.userData?.playAction as ((p: string) => boolean) | undefined
      const face = npc.userData?.face as { setExpression?: (id: string) => void } | undefined
      play?.(poses[i % poses.length]!)
      face?.setExpression?.(expressions[i % expressions.length]!)
      this.interactionFx.spawnBurst(wp, 'star', 3)
      count++
    }

    if (this.companionObject) {
      this.companionObject.getWorldPosition(wp)
      this.companionObject.rotation.y = Math.atan2(camPos.x - wp.x, camPos.z - wp.z)
      this.pettingFx.spawnHearts(this.companionObject, 2)
      count++
    }

    const pModel = this.getPlayerModel()
    const pPlay = pModel?.userData?.playAction as ((p: string) => boolean) | undefined
    const pFace = pModel?.userData?.face as { setExpression?: (id: string) => void } | undefined
    this.player.rotation.y = Math.atan2(camPos.x - this.player.position.x, camPos.z - this.player.position.z)
    pPlay?.('greet')
    pFace?.setExpression?.('wink')
    return count
  }

  triggerPlayerEmote(emote: { pose: string; expression: string; talkStyle?: string }): void {
    const character = this.getPlayerModel()
    if (!character) return
    const playAction = character.userData?.playAction as ((pose: string) => boolean) | undefined
    const faceApi = character.userData?.face as {
      setExpression?: (id: string) => void
      startTalking?: (style: string, duration?: number) => void
      stopTalking?: () => void
    } | undefined
    playAction?.(emote.pose)
    if (emote.talkStyle) {
      faceApi?.startTalking?.(emote.talkStyle, 2.2)
    } else {
      faceApi?.stopTalking?.()
      faceApi?.setExpression?.(emote.expression)
    }

    // Nearby friendly NPCs mirror greet/laugh/explain emotes for lively content recording
    const mirrorPose =
      emote.pose === 'greet' ? 'greet' :
      emote.pose === 'laugh' ? 'laugh' :
      emote.pose === 'explain' ? 'greet' :
      null
    if (!mirrorPose) return

    const npcs: THREE.Object3D[] = []
    if (this.activeInterior) {
      for (const a of this.activeInterior.actors) {
        if (a.kind === 'npc') npcs.push(a.object)
      }
    } else {
      const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
      if (!zoneManager || zoneManager.getActiveZoneId() === 'farmstead') {
        const list = this.scene.userData.npcs as THREE.Object3D[] | undefined
        if (list) npcs.push(...list)
      } else {
        for (const a of zoneManager.getActiveActors()) {
          if (a.kind === 'npc') npcs.push(a.object)
        }
      }
    }

    const wp = new THREE.Vector3()
    for (const npc of npcs) {
      npc.getWorldPosition(wp)
      if (Math.hypot(wp.x - this.player.position.x, wp.z - this.player.position.z) <= 6.0) {
        this.turnActorTowardPlayer(npc)
        const nPlay = npc.userData?.playAction as ((p: string) => boolean) | undefined
        const nFace = npc.userData?.face as { setExpression?: (id: string) => void } | undefined
        nPlay?.(mirrorPose)
        nFace?.setExpression?.(mirrorPose === 'laugh' ? 'laughing' : 'happy')
      }
    }
  }

  captureScreenshot(): string {
    if (this.graphicsQuality === 'medium' && (this.frameCounter & 1) === 0) {
      this.renderer.shadowMap.needsUpdate = true
    }
    this.renderer.render(this.scene, this.camera)
    return this.renderer.domElement.toDataURL('image/png')
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  getCameraView(): { position: [number, number, number]; target: [number, number, number] } {
    return {
      position: [
        Number(this.camera.position.x.toFixed(2)),
        Number(this.camera.position.y.toFixed(2)),
        Number(this.camera.position.z.toFixed(2)),
      ],
      target: [
        Number(this.controls.target.x.toFixed(2)),
        Number(this.controls.target.y.toFixed(2)),
        Number(this.controls.target.z.toFixed(2)),
      ],
    }
  }

  setCameraView(position: [number, number, number], target: [number, number, number]): void {
    this.stopCameraTimeline()
    this.camera.position.set(...position)
    this.controls.target.set(...target)
    this.controls.update()
  }

  playCameraTimeline(keyframes: CameraKeyframe[], onDone?: () => void): boolean {
    if (keyframes.length < 2) return false
    const first = keyframes[0]!
    this.camera.position.set(...first.position)
    this.controls.target.set(...first.target)
    this.controls.update()
    this.timelineRunner = new CameraTimelineRunner(keyframes)
    this.onTimelineDone = onDone
    return true
  }

  stopCameraTimeline(): void {
    if (!this.timelineRunner) return
    this.timelineRunner = null
    const cb = this.onTimelineDone
    this.onTimelineDone = undefined
    cb?.()
  }

  enterInterior(id: string): boolean {
    if (this.activeInterior) return false
    if (this.mountedAnimal) this.dismountAnimal(true)
    const def = getInteriorDef(id)
    if (!def) return false
    let built = this.cachedInteriors.get(id)
    if (!built) {
      built = buildInteriorRoom(def)
      this.cachedInteriors.set(id, built)
    }
    this.savedOutdoorBg = this.scene.background instanceof THREE.Color ? this.scene.background.clone() : null
    this.savedOutdoorFog = this.scene.fog instanceof THREE.Fog ? this.scene.fog : null
    this.hiddenForInterior = []
    for (const child of this.scene.children) {
      if (child === this.player || child === this.companionObject || child.type === 'HemisphereLight' || child.type === 'DirectionalLight') continue
      if (child.visible) {
        child.visible = false
        this.hiddenForInterior.push(child)
      }
    }
    this.scene.background = new THREE.Color('#232d3b')
    this.scene.fog = null
    this.scene.add(built.group)
    this.applyQualityToSubtree(built.group)
    this.activeInterior = built
    // Ensure zero outdoor PointLights bleed into interior shaders (prevents indoor night FPS drop).
    this.updateNearestOutdoorLights(false)
    const dayNightIn = this.scene.userData.dayNight as DayNightState | undefined
    if (dayNightIn?.lamp) {
      dayNightIn.lamp.visible = false
      dayNightIn.lamp.intensity = 0
    }
    this.vehicleHeadlight.visible = false
    this.vehicleHeadlight.intensity = 0
    this.vehicleHeadlightPool.visible = false
    this.nearbyDoor = null
    this.player.position.set(built.spawnPos[0], 0, built.spawnPos[1])
    this.oldPlayerPosition.copy(this.player.position)
    this.player.rotation.y = Math.PI
    if (this.companionObject) {
      this.companionObject.position.set(built.spawnPos[0] + 1.1, 0, built.spawnPos[1] - 0.5)
    }
    this.movePath = []
    this.controls.target.set(0, 1.3, -0.4)
    const camSpan = Math.max(built.def.width * 0.62, built.def.depth * 0.85)
    this.camera.position.set(0, Math.max(5.8, camSpan * 0.72), built.def.depth * 0.5 + Math.max(5.6, camSpan * 0.65))
    this.lastCamFollowPos.copy(this.player.position)
    this.controls.update()
    this.onInteriorChange?.({ active: def, nearby: null })
    return true
  }

  exitInterior(): boolean {
    if (!this.activeInterior) return false
    if (this.playerPosture !== 'standing') this.standUp()
    const def = this.activeInterior.def
    this.nearbyFurniture = null
    this.emitFurnitureState()
    this.scene.remove(this.activeInterior.group)
    for (const child of this.hiddenForInterior) {
      child.visible = true
    }
    this.hiddenForInterior = []
    if (this.savedOutdoorBg) this.scene.background = this.savedOutdoorBg
    this.scene.fog = this.savedOutdoorFog
    const profile = QUALITY_PROFILES[this.graphicsQuality]
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = profile.fogRange[0]
      this.scene.fog.far = profile.fogRange[1]
    }
    for (const landmarkName of ['DistantTown', 'DistantForest']) {
      const obj = this.scene.getObjectByName(landmarkName)
      if (obj) obj.visible = !profile.hideDistantLandmarks
    }
    this.activeInterior = null
    const isNightExit = Boolean(this.scene.userData.isNight)
    const dayNightOut = this.scene.userData.dayNight as DayNightState | undefined
    const outdoorLights = this.scene.userData.outdoorLights as THREE.PointLight[] | undefined
    if (dayNightOut?.lamp) {
      const useLegacyLamp = isNightExit && !outdoorLights?.length
      dayNightOut.lamp.visible = useLegacyLamp
      dayNightOut.lamp.intensity = useLegacyLamp ? 4.2 : 0
    }
    this.updateNearestOutdoorLights(isNightExit)
    this.player.position.set(def.exitPos[0], 0, def.exitPos[1])
    this.oldPlayerPosition.copy(this.player.position)
    this.player.rotation.y = 0
    if (this.companionObject) {
      this.companionObject.position.set(def.exitPos[0] + 1.2, 0, def.exitPos[1] + 0.8)
    }
    this.movePath = []
    this.controls.target.set(def.exitPos[0], 1.5, def.exitPos[1])
    this.camera.position.set(def.exitPos[0] + 10, 10, def.exitPos[1] + 13)
    this.lastCamFollowPos.copy(this.player.position)
    this.controls.update()
    this.onInteriorChange?.({ active: null, nearby: null })
    return true
  }

  toggleNearestInterior(): boolean {
    if (this.activeInterior) return this.exitInterior()
    if (this.nearbyDoor) return this.enterInterior(this.nearbyDoor.id)
    return false
  }

  getActiveZoneId(): WorldZoneId {
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    return zoneManager ? zoneManager.getActiveZoneId() : 'farmstead'
  }

  setChunkStatsCallback(cb: (stats: ChunkStreamStats) => void): void {
    this.onChunkStats = cb
    const stats = this.getChunkStats()
    if (stats) cb(stats)
  }

  getChunkStats(): ChunkStreamStats | null {
    const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
    return streamer ? streamer.getStats() : null
  }

  setCompanionPet(kind: CompanionPetKind): void {
    if (this.companionObject) {
      this.scene.remove(this.companionObject)
      this.companionObject = null
    }
    if (kind === 'none') return
    const pet =
      kind === 'dog' ? createCartoonDog(1) :
      kind === 'cat' ? createCartoonCat(2) :
      createCartoonRabbit(3)
    pet.name = `companion_${kind}`
    const backX = -Math.sin(this.player.rotation.y) * 1.6 + Math.cos(this.player.rotation.y) * 0.9
    const backZ = -Math.cos(this.player.rotation.y) * 1.6 - Math.sin(this.player.rotation.y) * 0.9
    pet.position.set(this.player.position.x + backX, 0, this.player.position.z + backZ)
    this.scene.add(pet)
    this.companionObject = pet
    this.emitSocialStatus()
  }

  private updateCompanionPet(dt: number): void {
    const pet = this.companionObject
    if (!pet) return
    if (this.companionJumpVel !== 0 || pet.position.y > 0) {
      this.companionJumpVel -= 14 * dt
      pet.position.y += this.companionJumpVel * dt
      if (pet.position.y <= 0) {
        pet.position.y = 0
        this.companionJumpVel = 0
      }
    }
    const anim = pet.userData?.animation as { update?: (d: number, m?: boolean, g?: boolean) => void } | undefined
    if (this.interactionFx.getBallState()) {
      // Ball retrieval drives companion position inside InteractionFx
      anim?.update?.(dt, true, false)
      return
    }
    if (this.companionCommand === 'stay' || this.companionCommand === 'sit') {
      anim?.update?.(dt, false, false)
      if (this.companionCommand === 'sit') {
        pet.scale.y = 0.86
      } else {
        pet.scale.y = 1
      }
      return
    }
    pet.scale.y = 1
    const sideOffset = 0.85
    const backDist = 1.65
    const targetX = this.player.position.x - Math.sin(this.player.rotation.y) * backDist + Math.cos(this.player.rotation.y) * sideOffset
    const targetZ = this.player.position.z - Math.cos(this.player.rotation.y) * backDist - Math.sin(this.player.rotation.y) * sideOffset
    const dx = targetX - pet.position.x
    const dz = targetZ - pet.position.z
    const dist = Math.hypot(dx, dz)

    if (dist > 16) {
      pet.position.set(targetX, pet.position.y, targetZ)
      pet.rotation.y = this.player.rotation.y
    }

    let isMoving = false
    if (dist > 0.65) {
      isMoving = true
      const speed = Math.min(dist * 2.4, (this.keys.has('shift') || this.touchSprint) ? 4.4 : 2.95)
      const step = Math.min(dist - 0.5, speed * dt)
      if (step > 0) {
        pet.position.x += (dx / dist) * step
        pet.position.z += (dz / dist) * step
      }
      const targetYaw = Math.atan2(dx, dz)
      let diff = targetYaw - pet.rotation.y
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      pet.rotation.y += diff * Math.min(1, dt * 7.5)
    }

    anim?.update?.(dt, isMoving, false)
  }

  private updateFollowingNpc(dt: number): void {
    const f = this.followingNpc
    if (!f) return
    const sideOffset = -1.1
    const backDist = 1.85
    const targetX = this.player.position.x - Math.sin(this.player.rotation.y) * backDist + Math.cos(this.player.rotation.y) * sideOffset
    const targetZ = this.player.position.z - Math.cos(this.player.rotation.y) * backDist - Math.sin(this.player.rotation.y) * sideOffset
    const dx = targetX - f.object.position.x
    const dz = targetZ - f.object.position.z
    const dist = Math.hypot(dx, dz)
    if (dist > 18) {
      f.object.position.set(targetX, 0, targetZ)
    }
    let isMoving = false
    if (dist > 0.6) {
      isMoving = true
      const speed = Math.min(dist * 2.3, (this.keys.has('shift') || this.touchSprint) ? 4.1 : 2.75)
      const step = Math.min(dist - 0.45, speed * dt)
      if (step > 0) {
        f.object.position.x += (dx / dist) * step
        f.object.position.z += (dz / dist) * step
      }
      const targetYaw = Math.atan2(dx, dz)
      let diff = targetYaw - f.object.rotation.y
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      f.object.rotation.y += diff * Math.min(1, dt * 7.5)
    }
    const anim = f.object.userData?.animation as { update?: (d: number, m?: boolean) => void } | undefined
    anim?.update?.(dt, isMoving)
  }

  setTime(hour: number): void {
    this.currentTime = ((hour % 24) + 24) % 24
    const isNight = this.currentTime < 6 || this.currentTime >= 18.5
    this.scene.userData.isNight = isNight
    const dayNight = this.scene.userData.dayNight as DayNightState | undefined
    const cloudMaterial = this.scene.userData.cloudMaterial as THREE.MeshBasicMaterial | undefined
    if (dayNight && cloudMaterial) updateDayNight(this.scene, this.renderer, { ...dayNight, cloudMaterial }, this.currentTime)
    if (dayNight?.lamp && this.activeInterior) {
      dayNight.lamp.visible = false
      dayNight.lamp.intensity = 0
    }
    applyNightEmissives(this.scene, isNight)
    this.updateNearestOutdoorLights(isNight)
    if (QUALITY_PROFILES[this.graphicsQuality].shadows) {
      this.renderer.shadowMap.needsUpdate = true
    }
  }

  private updateNearestOutdoorLights(isNight: boolean): void {
    const lights = this.scene.userData.outdoorLights as THREE.PointLight[] | undefined
    if (!lights?.length) return
    const maxActive = QUALITY_PROFILES[this.graphicsQuality].maxNightLights
    if (!isNight || this.activeInterior || maxActive <= 0 || this.getActiveZoneId() !== 'farmstead') {
      for (const l of lights) {
        l.intensity = 0
        l.visible = false
      }
      return
    }
    const px = this.player.position.x
    const pz = this.player.position.z
    // Allocation-free selection of up to `maxActive` nearest lights
    const chosen: number[] = []
    const chosenDist: number[] = []
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i]!
      const dx = l.position.x - px
      const dz = l.position.z - pz
      const distSq = dx * dx + dz * dz
      let pos = chosen.length
      if (pos < maxActive) {
        chosen.push(i)
        chosenDist.push(distSq)
      } else if (distSq < chosenDist[pos - 1]!) {
        pos--
        chosen[pos] = i
        chosenDist[pos] = distSq
      } else {
        continue
      }
      while (pos > 0 && chosenDist[pos]! < chosenDist[pos - 1]!) {
        const ti = chosen[pos - 1]!; chosen[pos - 1] = chosen[pos]!; chosen[pos] = ti
        const td = chosenDist[pos - 1]!; chosenDist[pos - 1] = chosenDist[pos]!; chosenDist[pos] = td
        pos--
      }
    }
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i]!
      const active = chosen.includes(i)
      l.visible = active
      l.intensity = active ? ((l.userData.nightIntensity as number | undefined) ?? 5.8) : 0
    }
  }

  private readonly dayCloudColor = new THREE.Color(0xf5f9fc)
  private readonly overcastCloudColor = new THREE.Color(0x64748b)
  private readonly daySkyTop = new THREE.Color(0x6baee0)
  private readonly daySkyMid = new THREE.Color(0xa2d0ee)
  private readonly daySkyHorizon = new THREE.Color(0xd6eaf5)
  private readonly overcastSkyTop = new THREE.Color(0x4f6278)
  private readonly overcastSkyMid = new THREE.Color(0x708398)
  private readonly overcastSkyHorizon = new THREE.Color(0x9fb0c0)
  private readonly tmpColor = new THREE.Color()

  setWeather(weather: WeatherKind): void {
    this.atmosphere.setWeather(weather)
  }

  getWeather(): WeatherKind {
    return this.atmosphere.getWeather()
  }

  setWeatherPhaseCallback(cb: (phase: WeatherPhase) => void): void {
    this.atmosphere.setPhaseChangeCallback(cb)
  }

  get timeOfDay(): number { return this.currentTime }

  getPlayerPosition(): [number, number, number] {
    return [
      Number(this.player.position.x.toFixed(1)),
      0,
      Number(this.player.position.z.toFixed(1)),
    ]
  }

  getPlayerTransform(): { x: number; z: number; yaw: number } {
    return {
      x: this.player.position.x,
      z: this.player.position.z,
      yaw: this.player.rotation.y,
    }
  }

  setMode(mode: RuntimeMode): void {
    this.mode = mode
    if (mode === 'explore') {
      this.armedAsset = null
      this.selectedEntityId = null
      this.selectionRing.visible = false
    } else {
      this.movePath = []
    }
  }

  setBuildCallbacks(callbacks: BuildCallbacks): void {
    this.buildCallbacks = callbacks
  }

  setPlaceAsset(assetId: string | null): void {
    this.armedAsset = assetId
    if (assetId) {
      this.selectedEntityId = null
      this.selectionRing.visible = false
    }
  }

  selectEntity(entityId: string | null): void {
    this.selectedEntityId = entityId
    this.syncSelectionRing()
  }

  spawnEntity(entity: WorldEntity): boolean {
    const ops = this.scene.userData.entityOps as EntityOpsLike | undefined
    return Boolean(ops?.spawn(entity))
  }

  updateEntityTransform(entity: WorldEntity): boolean {
    const ops = this.scene.userData.entityOps as EntityOpsLike | undefined
    const ok = Boolean(ops?.updateTransform(entity))
    if (ok && entity.id === this.selectedEntityId) this.syncSelectionRing()
    return ok
  }

  removeEntity(entityId: string): boolean {
    const ops = this.scene.userData.entityOps as EntityOpsLike | undefined
    const ok = Boolean(ops?.remove(entityId))
    if (ok && entityId === this.selectedEntityId) {
      this.selectedEntityId = null
      this.selectionRing.visible = false
    }
    return ok
  }

  private syncSelectionRing(): void {
    if (!this.selectedEntityId) {
      this.selectionRing.visible = false
      return
    }
    const ops = this.scene.userData.entityOps as EntityOpsLike | undefined
    const obj = ops?.getObject(this.selectedEntityId)
    if (!obj) {
      this.selectionRing.visible = false
      return
    }
    const radius = obj.userData.species
      ? Math.max(0.75, getAnimalCollisionRadius(obj as THREE.Group) + 0.35)
      : 1.5
    this.selectionRing.visible = true
    this.selectionRing.position.set(obj.position.x, Math.max(0.06, obj.position.y + 0.08), obj.position.z)
    this.selectionRing.scale.setScalar(radius)
  }

  setMoveInput(x: number, y: number): void { this.touchInput.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1)) }

  setSprint(active: boolean): void { this.touchSprint = active }

  setCameraPresetChangeCallback(cb: (preset: CameraPreset) => void): void {
    this.onCameraPresetChange = cb
  }

  setCameraLockChangeCallback(cb: (locked: boolean) => void): void {
    this.onCameraLockChange = cb
  }

  isCameraLocked(): boolean {
    return this.cameraLocked
  }

  isCameraPresetLocked(): boolean {
    return isLockedCameraPreset(this.cameraPreset)
  }

  setCameraLocked(locked: boolean): void {
    this.cameraLocked = locked
    this.syncCameraControlsState()
    this.onCameraLockChange?.(locked)
  }

  private syncCameraControlsState(): void {
    const lockRotate = this.cameraLocked || isLockedCameraPreset(this.cameraPreset)
    this.controls.enableRotate = !lockRotate
    this.controls.enablePan = false
    this.controls.enableZoom = this.cameraPreset !== 'first_person'
  }

  setFurnitureStateCallback(cb: (state: FurnitureState) => void): void {
    this.onFurnitureStateChange = cb
  }

  setMountStateCallback(cb: (state: MountState) => void): void {
    this.onMountStateChange = cb
  }

  private emitMountState(): void {
    this.onMountStateChange?.({
      nearby: this.nearbyMount ? { kind: this.nearbyMount.species, label: this.nearbyMount.label, isVehicle: this.nearbyMount.isVehicle } : null,
      mounted: this.mountedAnimal ? { kind: this.mountedAnimal.species, label: this.mountedAnimal.label, isVehicle: this.mountedAnimal.isVehicle } : null,
    })
  }

  private getMountSpecies(obj: THREE.Object3D): 'cow' | 'buffalo' | 'horse' | null {
    const raw = (obj.userData?.species ?? obj.userData?.animalKind ?? obj.name ?? '').toString().toLowerCase()
    if (raw.includes('horse') || raw.includes('kuda')) return 'horse'
    if (raw.includes('buffalo') || raw.includes('kerbau')) return 'buffalo'
    if (raw.includes('cow') || raw.includes('sapi')) return 'cow'
    return null
  }

  mountNearbyAnimal(): boolean {
    if (this.mountedAnimal || !this.nearbyMount || this.activeInterior) return false
    if (this.playerPosture !== 'standing') this.standUp()
    if (this.pettingAnim) {
      const f = this.getPlayerModel()
      if (f) { f.rotation.x = 0; f.position.y = 0 }
      this.pettingAnim.animal.rotation.z = this.pettingAnim.baseAnimalZRot
      this.pettingAnim = null
    }
    const { object, species, label, isVehicle } = this.nearbyMount
    const wp = new THREE.Vector3()
    object.getWorldPosition(wp)
    let seatHeight = 1.35
    let seatOffsetZ = 0
    let speedMult = 2.6
    let colliderRadius = 0.85
    if (isVehicle) {
      seatHeight = (object.userData.seatHeight as number | undefined) ?? 1.25
      seatOffsetZ = (object.userData.seatOffsetZ as number | undefined) ?? 0
      speedMult = (object.userData.speedMult as number | undefined) ?? 4.2
      colliderRadius = (object.userData.colliderRadius as number | undefined) ?? 1.25
    } else {
      const cfg = MOUNT_CONFIG[species as 'cow' | 'buffalo' | 'horse']
      seatHeight = cfg.seatHeight
      speedMult = cfg.speedMult
    }
    const sideDist = isVehicle ? colliderRadius + 0.72 : 1.15
    const targetYaw = object.rotation.y
    const mountSpotX = wp.x - Math.cos(targetYaw) * sideDist
    const mountSpotZ = wp.z + Math.sin(targetYaw) * sideDist
    const distToSpot = Math.hypot(this.player.position.x - mountSpotX, this.player.position.z - mountSpotZ)
    const distToCenter = Math.hypot(this.player.position.x - wp.x, this.player.position.z - wp.z)

    // If not yet right beside the vehicle/animal, walk over automatically first!
    if (distToSpot > 0.55 && distToCenter > sideDist + 0.35) {
      this.pendingMount = {
        object,
        species,
        label,
        isVehicle,
        seatHeight,
        seatOffsetZ,
        speedMult,
        colliderRadius,
        sideDist,
      }
      this.movePath = []
      return true
    }

    this.startMountTransition(object, species, label, isVehicle, seatHeight, seatOffsetZ, speedMult, colliderRadius)
    return true
  }

  private startMountTransition(
    object: THREE.Object3D,
    species: MountSpecies,
    label: string,
    isVehicle: boolean,
    seatHeight: number,
    seatOffsetZ: number,
    speedMult: number,
    colliderRadius: number,
  ): void {
    const wp = new THREE.Vector3()
    object.getWorldPosition(wp)
    const origParent = object.parent
    const origLocalPos = object.position.clone()
    const origLocalRotY = object.rotation.y
    const originZone = this.getActiveZoneId()
    // Keep both animals and vehicles alive across chunk unloads and visible across zone swaps while ridden.
    object.userData.__isMounted = true
    if (origParent !== this.scene) {
      this.scene.attach(object)
    }
    this.mountedAnimal = {
      object,
      species,
      label,
      isVehicle,
      seatHeight,
      seatOffsetZ,
      speedMult,
      colliderRadius,
      baseY: wp.y,
      origParent,
      origLocalPos,
      origLocalRotY,
      originZone,
    }
    const targetYaw = object.rotation.y
    const endPos = new THREE.Vector3(
      wp.x + (isVehicle ? Math.sin(targetYaw) * seatOffsetZ : 0),
      seatHeight,
      wp.z + (isVehicle ? Math.cos(targetYaw) * seatOffsetZ : 0),
    )
    this.mountTransition = {
      phase: 'mounting',
      elapsed: 0,
      duration: 0.42,
      startPos: this.player.position.clone(),
      endPos,
      arcHeight: isVehicle ? 0.55 : 0.78,
      startYaw: this.player.rotation.y,
      endYaw: targetYaw,
    }
    this.oldPlayerPosition.copy(this.player.position)
    this.movePath = []
    this.nearbyMount = null
    this.emitMountState()
  }

  dismountAnimal(immediate = false): boolean {
    const m = this.mountedAnimal
    if (!m || (!immediate && this.mountTransition?.phase === 'dismounting')) return false
    const yaw = this.player.rotation.y
    const stepOut = m.isVehicle ? m.colliderRadius + 0.85 : 1.45
    const endPos = new THREE.Vector3(
      m.object.position.x - Math.cos(yaw) * stepOut,
      0,
      m.object.position.z + Math.sin(yaw) * stepOut,
    )
    const parkedPos: [number, number, number] = [
      Number(m.object.position.x.toFixed(2)),
      0,
      Number(m.object.position.z.toFixed(2)),
    ]
    this.movePath = []
    this.mountTransition = {
      phase: 'dismounting',
      elapsed: immediate ? 1 : 0,
      duration: immediate ? 0.001 : 0.38,
      startPos: this.player.position.clone(),
      endPos,
      arcHeight: m.isVehicle ? 0.48 : 0.65,
      startYaw: yaw,
      endYaw: yaw,
      parkedEntityId: m.object.userData.entityId as string | undefined,
      parkedPos,
      wasVehicle: m.isVehicle,
    }
    if (immediate) this.finishDismount()
    return true
  }

  private finishDismount(): void {
    const m = this.mountedAnimal
    const tr = this.mountTransition
    this.mountTransition = null
    if (!m) return
    m.object.userData.__isMounted = false
    m.object.rotation.z = 0
    m.object.rotation.x = 0
    if (tr) this.player.position.copy(tr.endPos)
    const farmer = this.getPlayerModel()
    if (farmer) {
      farmer.rotation.set(0, 0, 0)
      farmer.position.y = 0
      const rig = farmer.userData.animation as {
        legs?: Array<{ pivot: THREE.Group; knee?: THREE.Group }>
        arms?: Array<{ pivot: THREE.Group; side?: number; elbow?: THREE.Group }>
      } | undefined
      rig?.arms?.forEach(({ pivot, side = 1, elbow }) => {
        pivot.rotation.x = 0
        pivot.rotation.z = side * 0.06
        if (elbow) elbow.rotation.x = 0
      })
      rig?.legs?.forEach(({ pivot, knee }) => {
        pivot.rotation.x = 0
        pivot.rotation.z = 0
        if (knee) knee.rotation.x = 0
      })
    }

    const dismountedAwayFromOrigin = this.getActiveZoneId() !== m.originZone
    if (dismountedAwayFromOrigin) {
      // Disappear immediately from the foreign zone and return to original home position & parent.
      m.object.position.copy(m.origLocalPos)
      m.object.rotation.set(0, m.origLocalRotY, 0)
      if (m.origParent && m.object.parent !== m.origParent) {
        m.origParent.add(m.object)
      }
      const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
      streamer?.update(this.player.position.x, this.player.position.z, true)
    } else if (m.origParent && m.object.parent !== m.origParent) {
      // Keep world position where player dismounted inside the origin zone.
      m.origParent.attach(m.object)
    }

    this.oldPlayerPosition.copy(this.player.position)
    this.mountedAnimal = null
    this.emitMountState()
    if (!dismountedAwayFromOrigin && tr?.wasVehicle && tr.parkedEntityId && tr.parkedPos) {
      this.buildCallbacks.onMove?.(tr.parkedEntityId, tr.parkedPos)
    }
  }

  private emitFurnitureState(): void {
    this.onFurnitureStateChange?.({
      nearby: this.nearbyFurniture
        ? { id: this.nearbyFurniture.id, kind: this.nearbyFurniture.kind, label: this.nearbyFurniture.label }
        : null,
      posture: this.playerPosture,
      spotLabel: this.postureSpot?.label ?? null,
    })
  }

  useNearbyFurniture(): boolean {
    if (!this.activeInterior || this.playerPosture !== 'standing' || !this.nearbyFurniture || this.furnitureTransition) return false
    const spot = this.nearbyFurniture
    this.savedStandingPos.copy(this.player.position)
    this.postureSpot = spot
    this.movePath = []
    const farmer = this.getPlayerModel()

    if (spot.kind === 'seat') {
      this.playerPosture = 'sitting'
      // Offset forward slightly so legs hang off the front edge, and lower Y so hips rest ON the cushion (not feet).
      const seatX = spot.x + Math.sin(spot.rotY) * 0.14
      const seatZ = spot.z + Math.cos(spot.rotY) * 0.14
      const seatY = spot.y - 0.56
      this.furnitureTransition = {
        phase: 'entering',
        kind: 'seat',
        elapsed: 0,
        duration: 0.42,
        startPos: this.player.position.clone(),
        endPos: new THREE.Vector3(seatX, seatY, seatZ),
        startYaw: this.player.rotation.y,
        endYaw: spot.rotY,
        startFarmerRotX: farmer?.rotation.x ?? 0,
        endFarmerRotX: 0,
        startFarmerY: farmer?.position.y ?? 0,
        endFarmerY: 0,
        arcHeight: 0.18,
      }
      ;(farmer?.userData.playAction as ((p: string) => boolean) | undefined)?.('idle')
    } else {
      this.playerPosture = 'sleeping'
      // Bed runs along local +X (headboard at -1.10, pillow at -0.70, blanket foot at +1.00).
      // Rotate player so head faces pillow (-X) and shift feet toward +X so head rests RIGHT on the pillow!
      const footOffset = 0.88
      const bedX = spot.x + Math.cos(spot.rotY) * footOffset
      const bedZ = spot.z - Math.sin(spot.rotY) * footOffset
      const bedY = spot.y + 0.04
      this.furnitureTransition = {
        phase: 'entering',
        kind: 'bed',
        elapsed: 0,
        duration: 0.48,
        startPos: this.player.position.clone(),
        endPos: new THREE.Vector3(bedX, bedY, bedZ),
        startYaw: this.player.rotation.y,
        endYaw: spot.rotY + Math.PI * 0.5,
        startFarmerRotX: farmer?.rotation.x ?? 0,
        endFarmerRotX: -Math.PI * 0.5,
        startFarmerY: farmer?.position.y ?? 0,
        endFarmerY: 0,
        arcHeight: 0.34,
      }
      ;(farmer?.userData.face as { setExpression?: (e: string) => void } | undefined)?.setExpression?.('sleepy')
    }
    this.emitFurnitureState()
    return true
  }

  standUp(): boolean {
    if (this.playerPosture === 'standing' || this.furnitureTransition?.phase === 'exiting') return false
    const farmer = this.getPlayerModel()
    const kind: 'seat' | 'bed' = this.playerPosture === 'sleeping' ? 'bed' : 'seat'
    this.furnitureTransition = {
      phase: 'exiting',
      kind,
      elapsed: 0,
      duration: 0.38,
      startPos: this.player.position.clone(),
      endPos: new THREE.Vector3(this.savedStandingPos.x, 0, this.savedStandingPos.z),
      startYaw: this.player.rotation.y,
      endYaw: this.player.rotation.y,
      startFarmerRotX: farmer?.rotation.x ?? 0,
      endFarmerRotX: 0,
      startFarmerY: farmer?.position.y ?? 0,
      endFarmerY: 0,
      arcHeight: kind === 'bed' ? 0.28 : 0.16,
    }
    return true
  }

  private finishStandUp(): void {
    const tr = this.furnitureTransition
    this.furnitureTransition = null
    const farmer = this.getPlayerModel()
    if (farmer) {
      farmer.rotation.set(0, 0, 0)
      farmer.position.y = 0
      const anim = farmer.userData.animation as { legs?: Array<{ pivot: THREE.Group; knee?: THREE.Group }> } | undefined
      anim?.legs?.forEach(({ pivot, knee }) => {
        pivot.rotation.x = 0
        if (knee) knee.rotation.x = 0
      })
      ;(farmer.userData.face as { setExpression?: (e: string) => void } | undefined)?.setExpression?.('happy')
    }
    if (tr) this.player.position.copy(tr.endPos)
    if (this.activeInterior) {
      resolveWorldCollision(this.player.position, 0.45, this.activeInterior.obstacles)
    }
    this.oldPlayerPosition.copy(this.player.position)
    this.playerPosture = 'standing'
    this.postureSpot = null
    this.emitFurnitureState()
  }

  getCameraPreset(): CameraPreset {
    return this.cameraPreset
  }

  setCameraPreset(preset: CameraPreset, instant = false): void {
    this.cameraPreset = preset
    this.player.visible = preset !== 'first_person'
    const limits = getCameraDistanceLimits(preset)
    this.controls.minDistance = limits.min
    this.controls.maxDistance = limits.max
    this.syncCameraControlsState()
    this.lastCamFollowPos.copy(this.player.position)
    this.applyCameraPreset(instant || preset === 'first_person' ? 1 : 0.65)
    this.onCameraPresetChange?.(preset)
  }

  private applyCameraPreset(alpha: number): void {
    computeCameraPresetPose(
      {
        preset: this.cameraPreset,
        playerPos: this.player.position,
        playerYaw: this.player.rotation.y,
        currentCamPos: this.camera.position,
        currentTarget: this.controls.target,
        isIndoor: Boolean(this.activeInterior),
        isMounted: Boolean(this.mountedAnimal),
        mountSeatHeight: this.mountedAnimal?.seatHeight ?? 0,
      },
      this.desiredCamPos,
      this.desiredCamTarget,
    )

    if (alpha >= 0.99) {
      this.camera.position.copy(this.desiredCamPos)
      this.controls.target.copy(this.desiredCamTarget)
    } else {
      this.camera.position.lerp(this.desiredCamPos, alpha)
      this.controls.target.lerp(this.desiredCamTarget, alpha)
    }
    this.controls.update()
  }

  zoom(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target)
    const nextLength = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance)
    offset.setLength(nextLength)
    this.camera.position.copy(this.controls.target).add(offset)
    this.controls.update()
  }

  registerCharacterFactory(id: string, factory: () => THREE.Object3D | Promise<THREE.Object3D>): void {
    const factories = (this.scene.userData.characterFactories ??= {}) as Record<string, () => THREE.Object3D | Promise<THREE.Object3D>>
    factories[id] = factory
  }

  async setPlayerCharacter(id: string): Promise<boolean> {
    const factories = this.scene.userData.characterFactories as Record<string, (() => THREE.Object3D | Promise<THREE.Object3D>)> | undefined
    const factory = factories?.[id]
    if (!factory) return false
    const request = ++this.characterRequest
    try {
      const character = await factory()
      if (request !== this.characterRequest) {
        (character.userData.dispose as (() => void) | undefined)?.()
        return false
      }
      character.name = id
      const previous = this.getPlayerModel()
      if (previous) {
        this.player.remove(previous);
        (previous.userData.dispose as (() => void) | undefined)?.()
      }
      this.player.add(character)
      this.activeCharacterId = id
      return true
    } catch (error) {
      console.error(`Could not switch to character '${id}'.`, error)
      return false
    }
  }

  dispose(): void {
    this.scene.userData.disposed = true
    cancelAnimationFrame(this.frame)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('resize', this.onResize)
    this.controls.dispose()
    this.hunting.dispose()
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)

    const disposedObjects = new Set<THREE.Object3D>()
    const disposedMaterials = new Set<THREE.Material>()
    const disposeTree = (root: THREE.Object3D): void => {
      root.traverse((object) => {
        if (disposedObjects.has(object)) return
        disposedObjects.add(object)
        if (object.userData?.nightGlow || object === this.vehicleHeadlightPool) return
        if (object.userData?.dispose && typeof object.userData.dispose === 'function') object.userData.dispose()
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => {
            if (!disposedMaterials.has(material)) {
              disposedMaterials.add(material)
              material.dispose()
            }
          })
        } else if (object instanceof THREE.Sprite) {
          if (!disposedMaterials.has(object.material)) {
            disposedMaterials.add(object.material)
            object.material.dispose()
          }
        }
      })
    }

    disposeTree(this.scene)
    for (const interior of this.cachedInteriors.values()) {
      disposeTree(interior.group)
    }
    this.endDialogue()
    this.stopCameraTimeline()
    this.atmosphere.dispose()
    this.pettingFx.dispose()
    this.interactionFx.dispose()
    disposeLampGlowAssets()
    this.cachedInteriors.clear()
    this.activeInterior = null
    this.companionObject = null
    this.hiddenForInterior = []
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host
    if (!width || !height) return
    this.renderer.setSize(width, height, false); this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
  }
  private animate = (): void => {
    if (this.paused || this.scene.userData.disposed) {
      this.frame = 0
      return
    }
    this.frame = requestAnimationFrame(this.animate)
    this.fpsFrames++
    const now = performance.now()
    if (now - this.fpsLastTime >= 500) {
      this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastTime))
      this.fpsFrames = 0
      this.fpsLastTime = now
    }
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const elapsed = this.clock.elapsedTime
    const animals = this.scene.userData.animals as THREE.Group[] | undefined
    const npcs = this.scene.userData.npcs as THREE.Group[] | undefined
    const forward = Number(this.keys.has('w') || this.keys.has('arrowup')) - Number(this.keys.has('s') || this.keys.has('arrowdown')) + this.touchInput.y
    let sideways = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft')) + this.touchInput.x
    const lockedPov = isLockedCameraPreset(this.cameraPreset)
    const direction = this.moveDirection.set(0, 0, 0)
    let steerLockedYaw = false
    if (forward || sideways) {
      this.pendingMount = null
      this.movePath = []
      if (lockedPov) {
        // Snap slight horizontal wobble to pure straight line when pushing forward/back in POV/follow.
        if (Math.abs(forward) > 0.35 && Math.abs(sideways) < 0.28) {
          sideways = 0
        }
        steerLockedYaw = true
        // Steer player facing directly without camera-direction feedback loop.
        if (sideways !== 0 && this.playerPosture === 'standing' && !this.mountTransition) {
          const turnSpeed = this.mountedAnimal ? 1.85 : 2.15
          this.player.rotation.y -= sideways * turnSpeed * dt
        }
        if (forward !== 0) {
          const fx = Math.sin(this.player.rotation.y)
          const fz = Math.cos(this.player.rotation.y)
          direction.set(fx * forward, 0, fz * forward).normalize()
        }
      } else {
        // Free/orbit cameras move relative to camera facing, with gentle straight-line assist.
        if (Math.abs(forward) > 0.4 && Math.abs(sideways) < 0.22) {
          sideways = 0
        }
        this.camera.getWorldDirection(this.cameraForward); this.cameraForward.y = 0; this.cameraForward.normalize()
        this.cameraRight.crossVectors(this.cameraForward, this.upAxis).normalize()
        direction.addScaledVector(this.cameraForward, forward).addScaledVector(this.cameraRight, sideways).normalize()
      }
    } else if (this.pendingMount && !this.mountedAnimal && !this.mountTransition) {
      const pm = this.pendingMount
      pm.object.getWorldPosition(this.tmpVec)
      const yaw = pm.object.rotation.y
      const spotX = this.tmpVec.x - Math.cos(yaw) * pm.sideDist
      const spotZ = this.tmpVec.z + Math.sin(yaw) * pm.sideDist
      const dx = spotX - this.player.position.x
      const dz = spotZ - this.player.position.z
      const dist = Math.hypot(dx, dz)
      if (dist <= 0.36) {
        this.pendingMount = null
        this.startMountTransition(pm.object, pm.species, pm.label, pm.isVehicle, pm.seatHeight, pm.seatOffsetZ, pm.speedMult, pm.colliderRadius)
      } else {
        direction.set(dx, 0, dz).normalize()
      }
    } else if (this.movePath.length) {
      const waypoint = this.movePath[0]!
      direction.set(waypoint.x - this.player.position.x, 0, waypoint.z - this.player.position.z)
      if (direction.length() < 0.3) { this.movePath.shift(); direction.set(0, 0, 0) } else direction.normalize()
    }
    const moving = this.playerPosture === 'standing' && direction.lengthSq() > 0
    if (moving && this.pettingAnim) {
      const farmer = this.getPlayerModel()
      if (farmer) {
        farmer.rotation.x = 0
        farmer.position.y = 0
      }
      this.pettingAnim.animal.rotation.z = this.pettingAnim.baseAnimalZRot
      this.pettingAnim = null
    }
    if (moving && !this.mountTransition) {
      this.oldPlayerPosition.copy(this.player.position)
      const baseSpeed = (this.keys.has('shift') || this.touchSprint) ? 4 : 2.6
      const speedMult = this.mountedAnimal ? this.mountedAnimal.speedMult : 1
      this.player.position.addScaledVector(direction, dt * baseSpeed * speedMult)
      const baseObstacles = this.scene.userData.obstacles as WorldObstacles | undefined
      const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
      const activeZone = zoneManager?.getActiveZoneId() ?? 'farmstead'
      if (this.activeInterior) {
        resolveWorldCollision(this.player.position, 0.45, this.activeInterior.obstacles)
      } else if (baseObstacles) {
        const mountedObj = this.mountedAnimal?.object
        const satObs = zoneManager?.getAllSatelliteObstacles()
        const liveVehicles = (this.scene.userData.vehicles as THREE.Group[] | undefined) ?? []
        const vehicleCircles = liveVehicles
          .filter((v) => v !== mountedObj && (activeZone === 'farmstead' || v.parent === this.scene))
          .map((v) => [v.position.x, v.position.z, (v.userData.colliderRadius as number | undefined) ?? 1.25] as [number, number, number])
        const dynamic: WorldObstacles = activeZone === 'farmstead'
          ? {
              boxes: [...baseObstacles.boxes, ...WORLD_BOUNDARY_OBSTACLES.boxes],
              circles: [
                ...baseObstacles.circles,
                ...vehicleCircles,
                // Allow mounted vehicles/animals to plow into animals and knock them back
                ...(mountedObj
                  ? []
                  : (animals ?? []).map((animal) => {
                      const pos = getAnimalWorldPosition(animal)
                      return [pos.x, pos.z, getAnimalCollisionRadius(animal)] as [number, number, number]
                    })),
              ],
            }
          : {
              boxes: [...(satObs?.boxes ?? []), ...WORLD_BOUNDARY_OBSTACLES.boxes],
              circles: [...(satObs?.circles ?? []), ...vehicleCircles],
            }
        resolveWorldCollision(this.player.position, this.mountedAnimal ? this.mountedAnimal.colliderRadius : 0.45, dynamic)
      }
      const invDt = dt > 1e-4 ? 1 / dt : 0
      const instVx = (this.player.position.x - this.oldPlayerPosition.x) * invDt
      const instVz = (this.player.position.z - this.oldPlayerPosition.z) * invDt
      this.mountVelX += (instVx - this.mountVelX) * Math.min(1, dt * 12)
      this.mountVelZ += (instVz - this.mountVelZ) * Math.min(1, dt * 12)
      const playerMoved = this.player.position.distanceTo(this.oldPlayerPosition) > 0.002
      if (!playerMoved && this.movePath.length) this.movePath = []
      let yawDiff = 0
      if (!steerLockedYaw) {
        const targetYaw = Math.atan2(direction.x, direction.z)
        yawDiff = (targetYaw - this.player.rotation.y + Math.PI) % (Math.PI * 2) - Math.PI
        if (yawDiff < -Math.PI) yawDiff += Math.PI * 2
        const turnRate = this.mountedAnimal
          ? (this.mountedAnimal.species === 'scooter' || this.mountedAnimal.species === 'atv' || this.mountedAnimal.species === 'horse' ? 7.2 : 5.2)
          : 12.0
        this.player.rotation.y += yawDiff * Math.min(1, dt * turnRate)
      } else {
        yawDiff = -sideways * 0.45
      }
      if (this.mountedAnimal) {
        const leanScale = this.mountedAnimal.species === 'scooter' || this.mountedAnimal.species === 'atv' ? 0.14 : 0.06
        const targetLean = THREE.MathUtils.clamp(-yawDiff * 0.25, -leanScale, leanScale)
        this.mountedAnimal.object.rotation.z += (targetLean - this.mountedAnimal.object.rotation.z) * Math.min(1, dt * 8)
      }
    } else if (this.mountedAnimal) {
      this.mountedAnimal.object.rotation.z *= Math.max(0, 1 - dt * 10)
      this.mountVelX *= Math.max(0, 1 - dt * 10)
      this.mountVelZ *= Math.max(0, 1 - dt * 10)
    } else {
      this.mountVelX = 0
      this.mountVelZ = 0
    }
    this.player.position.x = THREE.MathUtils.clamp(this.player.position.x, -290, 290)
    this.player.position.z = THREE.MathUtils.clamp(this.player.position.z, -290, 290)
    // Sync mounted animal/vehicle position, wheels & animation with player
    if (this.furnitureTransition) {
      const tr = this.furnitureTransition
      tr.elapsed = Math.min(tr.duration, tr.elapsed + dt)
      const t = tr.elapsed / tr.duration
      const ease = 1 - Math.pow(1 - t, 3)
      const arc = Math.sin(t * Math.PI) * tr.arcHeight
      this.player.position.lerpVectors(tr.startPos, tr.endPos, ease)
      this.player.position.y = THREE.MathUtils.lerp(tr.startPos.y, tr.endPos.y, ease) + arc
      let yawDiff = tr.endYaw - tr.startYaw
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
      this.player.rotation.y = tr.startYaw + yawDiff * ease

      const farmer = this.getPlayerModel()
      if (farmer) {
        farmer.rotation.x = THREE.MathUtils.lerp(tr.startFarmerRotX, tr.endFarmerRotX, ease)
        farmer.position.y = THREE.MathUtils.lerp(tr.startFarmerY, tr.endFarmerY, ease)
        const rig = farmer.userData.animation as {
          legs?: Array<{ pivot: THREE.Group; knee?: THREE.Group }>
        } | undefined
        if (tr.kind === 'seat') {
          const blend = tr.phase === 'entering' ? ease : 1 - ease
          rig?.legs?.forEach(({ pivot, knee }) => {
            pivot.rotation.x = -Math.PI * 0.48 * blend
            if (knee) knee.rotation.x = Math.PI * 0.48 * blend
          })
        }
      }

      if (t >= 1) {
        if (tr.phase === 'entering') {
          this.furnitureTransition = null
          this.oldPlayerPosition.copy(this.player.position)
        } else {
          this.finishStandUp()
        }
      }
    } else if (this.mountedAnimal && this.mountTransition) {
      const tr = this.mountTransition
      const m = this.mountedAnimal
      tr.elapsed = Math.min(tr.duration, tr.elapsed + dt)
      const t = tr.elapsed / tr.duration
      const ease = 1 - Math.pow(1 - t, 3)
      const arc = Math.sin(t * Math.PI) * tr.arcHeight
      this.player.position.lerpVectors(tr.startPos, tr.endPos, ease)
      this.player.position.y = THREE.MathUtils.lerp(tr.startPos.y, tr.endPos.y, ease) + arc
      let yawDiff = tr.endYaw - tr.startYaw
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
      this.player.rotation.y = tr.startYaw + yawDiff * ease

      // Subtle suspension/weight dip when landing on mount or stepping off
      m.object.rotation.z = Math.sin(t * Math.PI) * (tr.phase === 'mounting' ? -0.055 : 0.045)

      const farmer = this.getPlayerModel()
      if (farmer) {
        const seatBlend = tr.phase === 'mounting' ? ease : 1 - ease
        const spread = m.isVehicle ? 0.16 : 0.42
        const rig = farmer.userData.animation as {
          legs?: Array<{ pivot: THREE.Group; side?: number; knee?: THREE.Group }>
          arms?: Array<{ pivot: THREE.Group; side?: number; elbow?: THREE.Group }>
        } | undefined
        farmer.rotation.x = Math.sin(t * Math.PI) * 0.18
        rig?.legs?.forEach(({ pivot, side = 1, knee }) => {
          pivot.rotation.x = -Math.PI * 0.48 * seatBlend
          pivot.rotation.z = side * (spread * seatBlend + Math.sin(t * Math.PI) * 0.22)
          if (knee) knee.rotation.x = Math.PI * 0.42 * seatBlend
        })
        rig?.arms?.forEach(({ pivot, side = 1, elbow }) => {
          const targetX = m.isVehicle ? -1.05 : -0.82
          const targetZ = side * (m.isVehicle ? -0.14 : 0.12)
          pivot.rotation.x = targetX * seatBlend - Math.sin(t * Math.PI) * 0.35
          pivot.rotation.z = targetZ * seatBlend + side * 0.06 * (1 - seatBlend)
          if (elbow) elbow.rotation.x = (m.isVehicle ? 0.35 : 0.25) * seatBlend
        })
      }

      if (t >= 1) {
        m.object.rotation.z = 0
        if (farmer) farmer.rotation.x = 0
        if (tr.phase === 'mounting') {
          this.mountTransition = null
          this.oldPlayerPosition.copy(this.player.position)
        } else {
          this.finishDismount()
        }
      }
    } else if (this.mountedAnimal) {
      const m = this.mountedAnimal
      if (m.isVehicle) {
        const yaw = this.player.rotation.y
        const rumble = moving ? Math.sin(elapsed * 26) * 0.025 : Math.sin(elapsed * 12) * 0.008
        m.object.position.set(
          this.player.position.x - Math.sin(yaw) * m.seatOffsetZ,
          m.baseY,
          this.player.position.z - Math.cos(yaw) * m.seatOffsetZ,
        )
        m.object.rotation.y = yaw
        this.player.position.y = m.seatHeight + rumble
        if (moving && !this.mountTransition) {
          const wheels = m.object.userData.wheels as THREE.Object3D[] | undefined
          wheels?.forEach((w) => { w.rotation.x += dt * m.speedMult * 3.1 })
        }
      } else {
        const bounce = moving ? Math.abs(Math.sin(elapsed * 14)) * 0.14 : Math.sin(elapsed * 2.5) * 0.015
        m.object.position.set(this.player.position.x, m.baseY, this.player.position.z)
        m.object.rotation.y = this.player.rotation.y
        m.object.rotation.x = moving ? Math.sin(elapsed * 14) * 0.045 : 0
        this.player.position.y = m.seatHeight + bounce
        const mountAnim = m.object.userData?.animation as { update?: (d: number, mv?: boolean, r?: boolean) => void } | undefined
        mountAnim?.update?.(dt * (moving ? 1.8 : 1), moving, moving)
      }
    }
    const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
    if (streamer && streamer.update(this.player.position.x, this.player.position.z)) {
      this.onChunkStats?.(streamer.getStats())
    }
    const farmer = this.getPlayerModel()
    const animation = farmer?.userData.animation as {
      legs?: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group; ankle?: THREE.Group }>
      arms?: Array<{ pivot: THREE.Group; side: number; elbow?: THREE.Group; wrist?: THREE.Group }>
      animator?: { hasClipDriver?: boolean }
      update?: (delta: number, moving?: boolean, running?: boolean) => void
    } | undefined
    if (this.mountTransition || this.furnitureTransition) {
      // Pose is driven directly by the mount/dismount or furniture transition above.
    } else if (this.playerPosture === 'standing' && !this.mountedAnimal) {
      animation?.update?.(dt, moving, moving && (this.keys.has('shift') || this.touchSprint))
    } else if (this.mountedAnimal && farmer) {
      const rig = farmer.userData.animation as {
        legs?: Array<{ pivot: THREE.Group; side?: number; knee?: THREE.Group }>
        arms?: Array<{ pivot: THREE.Group; side?: number; elbow?: THREE.Group }>
      } | undefined
      const spread = this.mountedAnimal.isVehicle ? 0.16 : 0.42
      rig?.legs?.forEach(({ pivot, side = 1, knee }) => {
        pivot.rotation.x = -Math.PI * 0.48
        pivot.rotation.z = side * spread
        if (knee) knee.rotation.x = Math.PI * 0.42
      })
      if (this.mountedAnimal.isVehicle) {
        rig?.arms?.forEach(({ pivot, side = 1, elbow }) => {
          pivot.rotation.x = -1.05
          pivot.rotation.z = side * -0.14
          if (elbow) elbow.rotation.x = 0.35
        })
      } else {
        rig?.arms?.forEach(({ pivot, side = 1, elbow }) => {
          pivot.rotation.x = -0.82
          pivot.rotation.z = side * 0.12
          if (elbow) elbow.rotation.x = 0.25
        })
      }
    }
    if (this.activeInterior) {
      this.activeInterior.update(dt)
      this.updateCompanionPet(dt)
      this.updateFollowingNpc(dt)
      this.interactionFx.update(dt, this.player.position, this.companionObject, () => {
        if (this.companionObject) this.pettingFx.spawnHearts(this.companionObject, 3)
        this.onBallReturnedCb?.()
      })
      const interiorBodies: ActorBody[] = this.playerPosture === 'standing'
        ? [
            { object: this.player, kind: 'player', radius: 0.48, mass: 1.5, canHop: false, baseY: 0 },
            ...this.activeInterior.actors,
          ]
        : [...this.activeInterior.actors]
      if (this.companionObject) {
        interiorBodies.push({
          object: this.companionObject,
          kind: 'animal',
          radius: 0.34,
          mass: 0.55,
          canHop: true,
          baseY: 0,
        })
      }
      resolveActorInteractions(interiorBodies, dt)
      // Re-clamp EVERY interior body (player, NPCs, animals, companion) against walls & furniture colliders
      for (let i = 0; i < interiorBodies.length; i++) {
        const b = interiorBodies[i]!
        resolveWorldCollision(b.object.position, b.radius, this.activeInterior.obstacles)
      }
      // Keep seated legs nicely bent while sitting on chair/sofa
      if (this.playerPosture === 'sitting' && farmer) {
        const anim = farmer.userData.animation as { legs?: Array<{ pivot: THREE.Group; knee?: THREE.Group }> } | undefined
        anim?.legs?.forEach(({ pivot, knee }) => {
          pivot.rotation.x = -Math.PI * 0.45
          if (knee) knee.rotation.x = Math.PI * 0.45
        })
      }
      // Detect nearest chair, sofa, or bed when standing
      if (this.playerPosture === 'standing') {
        let bestSpot: InteriorInteractable | null = null
        let bestDist = Infinity
        for (const spot of this.activeInterior.interactables) {
          const d = Math.hypot(this.player.position.x - spot.x, this.player.position.z - spot.z)
          if (d <= spot.radius && d < bestDist) {
            bestSpot = spot
            bestDist = d
          }
        }
        if (bestSpot?.id !== this.nearbyFurniture?.id) {
          this.nearbyFurniture = bestSpot
          this.emitFurnitureState()
        }
      }
      this.updateNearbyTarget(interiorBodies, 3.0)
      this.updatePettingAndHearts(dt)
      if (lockedPov) {
        this.applyCameraPreset(this.cameraPreset === 'first_person' ? 1 : Math.min(1, dt * (moving ? 10 : 6)))
        this.lastCamFollowPos.copy(this.player.position)
      } else {
        this.followPlayerWithOrbitCamera()
      }
      this.controls.update()
      if (this.graphicsQuality === 'medium' && !this.scene.userData.isNight && (this.frameCounter & 1) === 0) {
      this.renderer.shadowMap.needsUpdate = true
    }
    this.renderer.render(this.scene, this.camera)
      return
    }

    this.updateCompanionPet(dt)
    this.updateFollowingNpc(dt)
    const nowNearWater = this.isNearWater()
    if (nowNearWater !== this.lastNearWater) {
      this.lastNearWater = nowNearWater
      this.emitSocialStatus()
    }
    const companionSp = this.companionObject ? this.getAnimalKey(this.companionObject) : ''
    const ballRetriever = (this.companionObject && (companionSp === 'dog' || companionSp === 'cat')
      ? this.companionObject
      : null) ?? this.getActiveAnimalsList().find((a) => {
      const sp = this.getAnimalKey(a)
      return sp === 'dog' || sp === 'cat'
    }) ?? null
    this.interactionFx.update(dt, this.player.position, ballRetriever, () => {
      if (ballRetriever) this.pettingFx.spawnHearts(ballRetriever, 3)
      this.onBallReturnedCb?.()
    })
    this.rainUmbrellaCheckTimer += dt
    if (this.rainUmbrellaCheckTimer >= 0.8) {
      this.rainUmbrellaCheckTimer = 0
      const rainingDay = !this.scene.userData.isNight && !this.activeInterior && this.atmosphere.getPhase() === 'rain'
      this.interactionFx.syncRainUmbrellas(rainingDay ? this.getActiveNpcsList() : [], rainingDay)
    }
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    zoneManager?.update(dt, this.player.position.x, this.player.position.z)
    const boundaryWalls = this.scene.userData.worldBoundaryWalls as THREE.Object3D[] | undefined
    if (boundaryWalls) {
      for (const wall of boundaryWalls) {
        const distance = Math.hypot(
          this.player.position.x - (wall.userData.boundaryX as number),
          this.player.position.z - (wall.userData.boundaryZ as number),
        )
        wall.visible = distance < 45
      }
    }
    const activeWildlife = zoneManager?.getActiveWildlife() ?? null
    this.hunting.update(dt, activeWildlife, WORLD_ZONE_MAP.forest.center)
    this.syncHeldHuntingWeapon()
    if (zoneManager?.getActiveZoneId() === 'forest' && !this.activeInterior && this.mode === 'explore') {
      const defeated = this.hunting.checkPredatorAttacks(
        dt,
        this.player.position,
        activeWildlife,
        WORLD_ZONE_MAP.forest.center,
      )
      if (defeated) {
        const [cx, cz] = WORLD_ZONE_MAP.forest.center
        const [ox, oz] = WORLD_ZONE_MAP.forest.spawnOffset
        this.player.position.set(cx + ox, 0, cz + oz)
        this.oldPlayerPosition.copy(this.player.position)
        this.movePath = []
      }
    }
    const activeZone = zoneManager?.getActiveZoneId() ?? 'farmstead'
    const inFarmstead = activeZone === 'farmstead'
    // Detect nearby enterable building doorway
    const nextDoor = this.mode === 'explore'
      ? findNearestDoor(activeZone, this.player.position.x, this.player.position.z)
      : null
    if (nextDoor?.id !== this.nearbyDoor?.id) {
      this.nearbyDoor = nextDoor
      this.onInteriorChange?.({ active: null, nearby: nextDoor })
    }
    const qualityProfile = QUALITY_PROFILES[this.graphicsQuality]
    this.frameCounter = (this.frameCounter + 1) & 3
    if (inFarmstead) npcs?.forEach((npc) => {
      if (isActorKnockedDown(npc)) return
      const routine = npc.userData.routineUpdate as ((delta: number) => void) | undefined
      const anim = npc.userData.animation as { update?: (delta: number, moving?: boolean) => void } | undefined
      if (!routine && !anim?.update) return
      const runNpc = (delta: number) => {
        if (routine) routine(delta)
        else anim?.update?.(delta, false)
      }
      const distSq = npc.position.distanceToSquared(this.camera.position)
      if (distSq > qualityProfile.npcThrottleDistSq) {
        const pending = ((npc.userData.pendingAnimDt as number | undefined) ?? 0) + dt
        if (this.frameCounter === 0) {
          runNpc(pending)
          npc.userData.pendingAnimDt = 0
        } else {
          npc.userData.pendingAnimDt = pending
        }
      } else {
        const pending = (npc.userData.pendingAnimDt as number | undefined) ?? 0
        npc.userData.pendingAnimDt = 0
        runNpc(dt + pending)
      }
    })

    // Resolve actor-to-actor collisions & reactions (player, mounted vehicle/animal, NPCs, animals)
    const activeBodies: ActorBody[] = this.mountedAnimal
      ? [
          {
            object: this.player,
            reactionObject: this.mountedAnimal.isVehicle ? this.mountedAnimal.object : undefined,
            kind: 'player',
            radius: this.mountedAnimal.colliderRadius,
            mass: this.mountedAnimal.isVehicle ? 14 : 6,
            canHop: false,
            baseY: 0,
            isMounted: true,
            isVehicleMount: this.mountedAnimal.isVehicle,
            vx: this.mountVelX,
            vz: this.mountVelZ,
          },
        ]
      : [
          {
            object: this.player,
            kind: 'player',
            radius: 0.5,
            mass: 1.6,
            canHop: false,
            baseY: 0,
          },
        ]
    if (inFarmstead) {
      npcs?.forEach((npc) => {
        activeBodies.push({
          object: npc,
          kind: 'npc',
          radius: 0.45,
          mass: 1.2,
          canHop: true,
          baseY: npc.userData.baseY as number | undefined ?? 0,
        })
      })
      animals?.forEach((animal) => {
        if (animal === this.mountedAnimal?.object) return
        const r = getAnimalCollisionRadius(animal)
        const isHeavy = r >= 0.85
        activeBodies.push({
          object: animal,
          kind: 'animal',
          radius: Math.max(0.32, r * 0.78),
          mass: getAnimalCollisionMass(isHeavy, Boolean(animal.userData.waterArea)),
          canHop: !isHeavy && !animal.userData.waterArea,
          baseY: animal.userData.baseY as number | undefined ?? animal.position.y,
        })
      })
    } else if (zoneManager) {
      const zoneBodies = zoneManager.getActiveActors()
      for (let i = 0; i < zoneBodies.length; i++) {
        activeBodies.push(zoneBodies[i]!)
      }
    }
    if (this.companionObject && !this.activeInterior) {
      activeBodies.push({
        object: this.companionObject,
        kind: 'animal',
        radius: 0.34,
        mass: 0.55,
        canHop: true,
        baseY: 0,
      })
    }
    resolveActorInteractions(activeBodies, dt)
    // Re-clamp player, NPCs, animals & companion against world obstacles so nobody gets pushed through walls/props
    if (!this.activeInterior) {
      const baseObs = this.scene.userData.obstacles as WorldObstacles | undefined
      if (baseObs) {
        const satObs = zoneManager?.getAllSatelliteObstacles()
        const wallObs: WorldObstacles = inFarmstead
          ? baseObs
          : { boxes: [...(satObs?.boxes ?? []), ...WORLD_BOUNDARY_OBSTACLES.boxes], circles: [...(satObs?.circles ?? [])] }
        for (let i = 0; i < activeBodies.length; i++) {
          const b = activeBodies[i]!
          if (b.object.userData.waterArea) continue
          if (b.offsetX || b.offsetZ) continue
          resolveWorldCollision(b.object.position, b.kind === 'player' ? 0.45 : b.radius, wallObs)
        }
      }
    }
    this.updateNearbyTarget(activeBodies, 3.4)
    // Detect nearest mountable vehicle or large animal (cow, buffalo, horse) when outdoors & not mounted
    if (!this.mountedAnimal && this.playerPosture === 'standing') {
      let bestMount: { object: THREE.Object3D; species: MountSpecies; label: string; isVehicle: boolean } | null = null
      let bestDist = Infinity
      const liveVehicles = (this.scene.userData.vehicles as THREE.Group[] | undefined) ?? []
      for (const v of liveVehicles) {
        if (!inFarmstead && v.parent !== this.scene) continue
        const d = Math.hypot(this.player.position.x - v.position.x, this.player.position.z - v.position.z)
        if (d <= 4.0 && d < bestDist) {
          bestDist = d
          bestMount = {
            object: v,
            species: (v.userData.vehicleKind as VehicleKind) ?? 'car',
            label: (v.userData.vehicleLabel as string) ?? 'Kendaraan',
            isVehicle: true,
          }
        }
      }
      for (const b of activeBodies) {
        if (b.kind !== 'animal') continue
        const sp = this.getMountSpecies(b.object)
        if (!sp) continue
        b.object.getWorldPosition(this.tmpVec)
        const d = Math.hypot(this.player.position.x - this.tmpVec.x, this.player.position.z - this.tmpVec.z)
        if (d <= 3.6 && d < bestDist) {
          bestDist = d
          bestMount = { object: b.object, species: sp, label: MOUNT_CONFIG[sp].label, isVehicle: false }
        }
      }
      if (bestMount?.object !== this.nearbyMount?.object) {
        this.nearbyMount = bestMount
        this.emitMountState()
      }
    }
    this.updatePettingAndHearts(dt)

    // Swingable pasture gates: push open naturally as player, NPC, or animal passes through
    const gates = this.scene.userData.gates as Array<{
      pivot: THREE.Group
      hingeX: number
      hingeZ: number
      side: 1 | -1
      angle: number
      targetAngle: number
    }> | undefined
    if (inFarmstead && gates?.length) {
      for (const gate of gates) {
        let openTarget = 0
        for (let i = 0; i < activeBodies.length; i++) {
          const b = activeBodies[i]!
          const bx = b.object.position.x + (b.offsetX ?? 0)
          const bz = b.object.position.z + (b.offsetZ ?? 0)
          if (Math.abs(bx - 3) < 2.2 && bz > -0.8 && bz < 4.8) {
            const pushDir = bx >= 3 ? -1 : 1
            openTarget = pushDir * gate.side * (Math.PI * 0.48)
            break
          }
        }
        gate.targetAngle = openTarget
        gate.angle += (gate.targetAngle - gate.angle) * Math.min(1, dt * (openTarget !== 0 ? 7.5 : 3.2))
        gate.pivot.rotation.y = gate.angle
      }
    }
    if (!animation?.animator?.hasClipDriver && this.playerPosture === 'standing' && !this.mountedAnimal) {
      const phase = elapsed * 10.2
      animation?.legs?.forEach(({ pivot, side, knee, ankle }) => {
        const swing = Math.sin(phase) * side
        pivot.rotation.x = moving ? swing * 0.72 : pivot.rotation.x * 0.82
        const bend = moving ? Math.max(0, -Math.cos(phase) * side) * 0.62 : 0
        if (knee) knee.rotation.x = moving ? bend : knee.rotation.x * 0.78
        if (ankle) ankle.rotation.x = moving ? -bend * 0.42 + Math.sin(phase) * side * 0.08 : ankle.rotation.x * 0.78
      })
      animation?.arms?.forEach(({ pivot, side, elbow, wrist }) => {
        const swing = -Math.sin(phase) * side
        pivot.rotation.x = moving ? swing * 0.62 : pivot.rotation.x * 0.82
        const bend = moving ? 0.14 + Math.max(0, -Math.cos(phase) * side) * 0.28 : 0
        if (elbow) elbow.rotation.x = moving ? bend : elbow.rotation.x * 0.78
        if (wrist) wrist.rotation.x = moving ? -bend * 0.25 : wrist.rotation.x * 0.78
      })
    }
    const isNightNow = Boolean(this.scene.userData.isNight)
    if (isNightNow && !this.activeInterior && inFarmstead && qualityProfile.maxNightLights > 0) {
      this.lightCullTimer += dt
      if (this.lightCullTimer >= 0.25) {
        this.lightCullTimer = 0
        this.updateNearestOutdoorLights(true)
      }
    }
    if (inFarmstead && animals) {
      updateAnimals(
        animals,
        dt,
        elapsed,
        this.scene.userData.obstacles as WorldObstacles | undefined,
        this.player.position,
        {
          cameraPosition: this.camera.position,
          throttleDistSq: qualityProfile.animalThrottleDistSq,
          frameCounter: this.frameCounter,
          separationPasses: qualityProfile.animalSeparationPasses,
          isNight: isNightNow,
          isRaining: !isNightNow && this.atmosphere.getPhase() === 'rain',
        },
      )
    }
    if (this.selectionRing.visible) this.syncSelectionRing()
    const blades = this.scene.userData.windmillBlades as THREE.Group | undefined
    if (inFarmstead && blades) blades.rotation.z += dt * 0.9
    const headlightOn = isNightNow && !this.activeInterior && Boolean(this.mountedAnimal?.isVehicle)
    const useHeadlightPoint = headlightOn && qualityProfile.maxNightLights > 0
    this.vehicleHeadlight.visible = useHeadlightPoint
    this.vehicleHeadlight.intensity = useHeadlightPoint ? 2.6 : 0
    this.vehicleHeadlightPool.visible = headlightOn
    const allowFireflies = !CROWDED_NO_FIREFLY_ZONES.has(activeZone)
    this.atmosphere.update(dt, elapsed, this.player.position, moving, isNightNow, Boolean(this.activeInterior), allowFireflies)
    // Blend thick dark clouds and dimmed sun during daytime overcast/rain
    const clouds = this.scene.userData.clouds as THREE.Group[] | undefined
    const cover = isNightNow ? 0 : this.atmosphere.getCloudCover()
    const cloudMat = this.scene.userData.cloudMaterial as THREE.MeshBasicMaterial | undefined
    if (cloudMat && !isNightNow) {
      cloudMat.color.copy(this.dayCloudColor).lerp(this.overcastCloudColor, cover)
      cloudMat.opacity = 0.88 + cover * 0.1
    }
    const cloudScale = 1 + cover * 0.65
    clouds?.forEach((cloud) => {
      cloud.scale.set(cloudScale, 1 + cover * 0.45, cloudScale)
    })
    const dayNightState = this.scene.userData.dayNight as DayNightState | undefined
    if (dayNightState && !isNightNow) {
      dayNightState.sun.intensity = 1.15 * (1 - cover * 0.72)
      dayNightState.hemisphere.intensity = 1.35 * (1 - cover * 0.32)
      if (dayNightState.fill) dayNightState.fill.intensity = 0.72 * (1 - cover * 0.2)
      this.renderer.toneMappingExposure = 0.96 - cover * 0.12
      if (dayNightState.skyUniforms) {
        dayNightState.skyUniforms.uTop.value.copy(this.daySkyTop).lerp(this.overcastSkyTop, cover)
        dayNightState.skyUniforms.uMid.value.copy(this.daySkyMid).lerp(this.overcastSkyMid, cover)
        dayNightState.skyUniforms.uHorizon.value.copy(this.daySkyHorizon).lerp(this.overcastSkyHorizon, cover)
        this.tmpColor.copy(dayNightState.skyUniforms.uHorizon.value)
        this.scene.background = this.tmpColor
        if (this.scene.fog) this.scene.fog.color.copy(this.tmpColor)
      }
    }
    clouds?.forEach((cloud) => { cloud.position.x += dt * 0.8; if (cloud.position.x > 100) cloud.position.x = -100 })
    if (this.timelineRunner) {
      const sample = this.timelineRunner.step(dt)
      this.camera.position.set(...sample.position)
      this.controls.target.set(...sample.target)
      this.lastCamFollowPos.copy(this.player.position)
      this.controls.update()
      if (sample.done) this.stopCameraTimeline()
    } else if (lockedPov) {
      this.applyCameraPreset(this.cameraPreset === 'first_person' ? 1 : Math.min(1, dt * (moving ? 10 : 6)))
      this.lastCamFollowPos.copy(this.player.position)
    } else {
      this.followPlayerWithOrbitCamera()
      this.controls.update()
    }
    if (this.graphicsQuality === 'medium' && !isNightNow && (this.frameCounter & 1) === 0) {
      this.renderer.shadowMap.needsUpdate = true
    }
    this.renderer.render(this.scene, this.camera)
  }

  /** Translates both camera and orbit target by player delta so free cameras never lag behind across maps. */
  private followPlayerWithOrbitCamera(): void {
    this.tmpVec.copy(this.player.position).sub(this.lastCamFollowPos)
    if (this.tmpVec.lengthSq() > 0) {
      this.controls.target.add(this.tmpVec)
      this.camera.position.add(this.tmpVec)
    }
    this.targetGoal.set(this.player.position.x, this.player.position.y + 1.25, this.player.position.z)
    const corrX = (this.targetGoal.x - this.controls.target.x) * 0.16
    const corrY = (this.targetGoal.y - this.controls.target.y) * 0.16
    const corrZ = (this.targetGoal.z - this.controls.target.z) * 0.16
    this.controls.target.x += corrX
    this.controls.target.y += corrY
    this.controls.target.z += corrZ
    this.camera.position.x += corrX
    this.camera.position.y += corrY
    this.camera.position.z += corrZ
    this.lastCamFollowPos.copy(this.player.position)
  }

  private setMoveTarget(event: PointerEvent): void {
    const down = this.pointerDown
    if (!down || event.pointerId !== down.id) return
    this.pointerDown = null
    if (event.button !== 0 || event.target !== this.renderer.domElement || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6 || performance.now() - down.t > 450) return
    // Ignore stray taps while steering with the touch joystick (e.g. during forest combat).
    if (this.mode === 'explore' && this.touchInput.lengthSq() > 0.01) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)

    if (this.mode === 'build') {
      if (this.armedAsset) {
        const point = new THREE.Vector3()
        if (this.raycaster.ray.intersectPlane(this.groundPlane, point)) {
          this.buildCallbacks.onPlace?.([
            Number(THREE.MathUtils.clamp(point.x, -120, 120).toFixed(2)),
            0,
            Number(THREE.MathUtils.clamp(point.z, -120, 120).toFixed(2)),
          ])
        }
        return
      }
      const ops = this.scene.userData.entityOps as EntityOpsLike | undefined
      const entitiesMap = this.scene.userData.entities as Map<string, THREE.Object3D> | undefined
      if (entitiesMap && ops) {
        const targets = [...entitiesMap.values()]
        const hits = this.raycaster.intersectObjects(targets, true)
        for (const hit of hits) {
          let cursor: THREE.Object3D | null = hit.object
          while (cursor) {
            const id = cursor.userData?.entityId
            if (typeof id === 'string' && entitiesMap.has(id)) {
              this.selectEntity(id)
              this.buildCallbacks.onSelect?.(id)
              return
            }
            cursor = cursor.parent
          }
        }
      }
      if (this.selectedEntityId) {
        const point = new THREE.Vector3()
        if (this.raycaster.ray.intersectPlane(this.groundPlane, point)) {
          this.buildCallbacks.onMove?.(this.selectedEntityId, [
            Number(THREE.MathUtils.clamp(point.x, -120, 120).toFixed(2)),
            0,
            Number(THREE.MathUtils.clamp(point.z, -120, 120).toFixed(2)),
          ])
        }
        return
      }
      this.selectEntity(null)
      this.buildCallbacks.onSelect?.(null)
      return
    }

    const point = new THREE.Vector3()
    if (this.raycaster.ray.intersectPlane(this.groundPlane, point)) {
      point.x = THREE.MathUtils.clamp(point.x, -290, 290); point.z = THREE.MathUtils.clamp(point.z, -290, 290)
      const obstacles = this.scene.userData.obstacles as WorldObstacles | undefined
      this.movePath = obstacles ? findWorldPath(this.player.position, point, obstacles, 0.45) : [point]
    }
  }
}
