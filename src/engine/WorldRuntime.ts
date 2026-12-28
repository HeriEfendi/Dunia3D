import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { WorldEntity, WorldLocation, WorldProject } from '../domain/project'
import { getAnimalCollisionRadius, getAnimalWorldPosition, updateAnimals } from './systems/AnimalSystem'
import { updateDayNight, type DayNightState } from './systems/DayNightCycle'
import { resolveActorInteractions, resolveWorldCollision, type ActorBody, type WorldObstacles } from './systems/CollisionSystem'
import { findWorldPath } from './systems/NavigationSystem'
import type { ChunkStreamer, ChunkStreamStats } from './systems/ChunkSystem'
import type { WorldZoneId, ZoneManager } from '../worlds/zones'
import { buildInteriorRoom, findNearestDoor, getInteriorDef, type BuildingInteriorDef, type BuiltInterior } from '../worlds/interiors'
import { getAnimalPetReaction, getNpcDialogueProfile, type AnimalPetReaction, type NpcDialogueChoice, type NpcDialogueProfile } from '../worlds/interactions'
import { createCartoonCat, createCartoonDog, createCartoonRabbit } from '../assets/animals/cartoon'

export type CompanionPetKind = 'none' | 'dog' | 'cat' | 'rabbit'

export type CameraPreset =
  | 'first_person'
  | 'follow'
  | 'near'
  | 'medium'
  | 'far'
  | 'top'
  | 'selfie'

export interface NearbyInteractionTarget {
  kind: 'npc' | 'animal'
  key: string
  label: string
  speciesKey?: string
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

export class WorldRuntime {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1200)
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
  private pointerDown: [number, number, number] | null = null
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private readonly upAxis = new THREE.Vector3(0, 1, 0)
  private readonly moveDirection = new THREE.Vector3()
  private readonly cameraForward = new THREE.Vector3()
  private readonly cameraRight = new THREE.Vector3()
  private readonly oldPlayerPosition = new THREE.Vector3()
  private readonly targetGoal = new THREE.Vector3()
  private frameCounter = 0
  private onChunkStats?: (stats: ChunkStreamStats) => void
  private onZoneChange?: (zoneId: WorldZoneId) => void
  private onInteriorChange?: (state: { active: BuildingInteriorDef | null; nearby: BuildingInteriorDef | null }) => void
  private onInteractTargetChange?: (target: NearbyInteractionTarget | null) => void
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
  private readonly desiredCamPos = new THREE.Vector3()
  private readonly desiredCamTarget = new THREE.Vector3()
  private onCameraPresetChange?: (preset: CameraPreset) => void
  private readonly onPointerDown = (event: PointerEvent) => { this.pointerDown = [event.clientX, event.clientY, performance.now()] }
  private readonly onPointerUp = (event: PointerEvent) => this.setMoveTarget(event)
  private readonly onKeyDown = (event: KeyboardEvent) => this.keys.add(event.key.toLowerCase())
  private readonly onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase())
  private readonly onResize = () => this.resize()

  constructor(
    private readonly host: HTMLElement,
    buildWorld: (scene: THREE.Scene, player: THREE.Group, project?: WorldProject) => void,
    onAssetProgress?: (progress: WorldAssetProgress) => void,
    project?: WorldProject,
  ) {
    this.scene.background = new THREE.Color('#b8d7d2')
    this.scene.fog = new THREE.Fog('#b8d7d2', 90, 360)
    this.camera.position.set(14, 12, 18)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    host.appendChild(this.renderer.domElement)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.minDistance = 4
    this.controls.maxDistance = 60
    this.controls.maxPolarAngle = Math.PI / 2.03
    this.controls.target.set(0, 1.5, 0)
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
    buildWorld(this.scene, this.player, project)
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp)
    this.scene.add(this.player)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('resize', this.onResize)
    this.setTime(this.currentTime)
    this.resize()
    this.animate()
  }

  teleport(location: WorldLocation): void {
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
    if (zoneManager) {
      if (['farmstead', 'terraces', 'orchard', 'mill', 'market', 'irrigation', 'city'].includes(location.id)) {
        zoneManager.setActiveZone(location.id as WorldZoneId)
      } else if (location.id === 'pond' || location.id === 'windmill') {
        zoneManager.setActiveZone('farmstead')
      }
    }
    const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
    if (streamer?.update(this.player.position.x, this.player.position.z)) {
      this.onChunkStats?.(streamer.getStats())
    }
    this.target.set(location.position[0], 1.2, location.position[2])
    this.camera.position.set(location.position[0] + 14, 12, location.position[2] + 18)
    this.controls.target.copy(this.target)
    this.controls.update()
  }

  setZoneChangeCallback(cb: (zoneId: WorldZoneId) => void): void {
    this.onZoneChange = cb
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    if (zoneManager) {
      zoneManager.setOnChange((zoneId) => this.onZoneChange?.(zoneId))
      cb(zoneManager.getActiveZoneId())
    }
  }

  setInteriorChangeCallback(cb: (state: { active: BuildingInteriorDef | null; nearby: BuildingInteriorDef | null }) => void): void {
    this.onInteriorChange = cb
  }

  setInteractionTargetCallback(cb: (target: NearbyInteractionTarget | null) => void): void {
    this.onInteractTargetChange = cb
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
      const key = `animal:${best.object.uuid}`
      if (this.nearbyTarget?.key !== key) {
        this.nearbyTarget = { kind: 'animal', key, label: reaction.label, speciesKey }
        this.nearbyTargetObject = best.object
        this.onInteractTargetChange?.(this.nearbyTarget)
      }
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

    this.turnActorTowardPlayer(obj)
    if (target.kind === 'npc') {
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

    const pet = getAnimalPetReaction(target.speciesKey ?? 'animal')
    const bump = obj.userData?.__bumpState as { hopVel?: number; tiltX?: number; tiltZ?: number } | undefined
    if (bump && pet.hopVelocity > 0 && !obj.userData?.waterArea) {
      bump.hopVel = Math.max(bump.hopVel ?? 0, pet.hopVelocity)
    }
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

  triggerPlayerEmote(emote: { pose: string; expression: string; talkStyle?: string }): void {
    const character = this.player.children[0]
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
    this.renderer.render(this.scene, this.camera)
    return this.renderer.domElement.toDataURL('image/png')
  }

  enterInterior(id: string): boolean {
    if (this.activeInterior) return false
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
    this.activeInterior = built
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
    this.controls.update()
    this.onInteriorChange?.({ active: def, nearby: null })
    return true
  }

  exitInterior(): boolean {
    if (!this.activeInterior) return false
    const def = this.activeInterior.def
    this.scene.remove(this.activeInterior.group)
    for (const child of this.hiddenForInterior) {
      child.visible = true
    }
    this.hiddenForInterior = []
    if (this.savedOutdoorBg) this.scene.background = this.savedOutdoorBg
    this.scene.fog = this.savedOutdoorFog
    this.activeInterior = null
    this.player.position.set(def.exitPos[0], 0, def.exitPos[1])
    this.oldPlayerPosition.copy(this.player.position)
    this.player.rotation.y = 0
    if (this.companionObject) {
      this.companionObject.position.set(def.exitPos[0] + 1.2, 0, def.exitPos[1] + 0.8)
    }
    this.movePath = []
    this.controls.target.set(def.exitPos[0], 1.5, def.exitPos[1])
    this.camera.position.set(def.exitPos[0] + 10, 10, def.exitPos[1] + 13)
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
  }

  private updateCompanionPet(dt: number): void {
    const pet = this.companionObject
    if (!pet) return
    const sideOffset = 0.85
    const backDist = 1.65
    const targetX = this.player.position.x - Math.sin(this.player.rotation.y) * backDist + Math.cos(this.player.rotation.y) * sideOffset
    const targetZ = this.player.position.z - Math.cos(this.player.rotation.y) * backDist - Math.sin(this.player.rotation.y) * sideOffset
    const dx = targetX - pet.position.x
    const dz = targetZ - pet.position.z
    const dist = Math.hypot(dx, dz)

    if (dist > 16) {
      pet.position.set(targetX, 0, targetZ)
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

    const anim = pet.userData?.animation as { update?: (d: number, m?: boolean, g?: boolean) => void } | undefined
    anim?.update?.(dt, isMoving, false)
  }

  setTime(hour: number): void {
    this.currentTime = ((hour % 24) + 24) % 24
    const isNight = this.currentTime < 6 || this.currentTime >= 18.5
    this.scene.userData.isNight = isNight
    const dayNight = this.scene.userData.dayNight as DayNightState | undefined
    const cloudMaterial = this.scene.userData.cloudMaterial as THREE.MeshBasicMaterial | undefined
    if (dayNight && cloudMaterial) updateDayNight(this.scene, this.renderer, { ...dayNight, cloudMaterial }, this.currentTime)
    // Brighten warm lantern bulbs at dusk/night across all zones
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      const mat = obj.material
      if (mat instanceof THREE.MeshStandardMaterial && mat.emissive.getHex() === 0xf5b041) {
        mat.emissiveIntensity = isNight ? 1.85 : 0.45
      }
    })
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

  getCameraPreset(): CameraPreset {
    return this.cameraPreset
  }

  setCameraPreset(preset: CameraPreset, instant = false): void {
    this.cameraPreset = preset
    this.player.visible = preset !== 'first_person'
    if (preset === 'first_person') {
      this.controls.minDistance = 0.5
      this.controls.maxDistance = 4
    } else if (preset === 'follow' || preset === 'selfie') {
      this.controls.minDistance = 2.0
      this.controls.maxDistance = 20
    } else {
      this.controls.minDistance = 3.5
      this.controls.maxDistance = 85
    }
    this.applyCameraPreset(instant ? 1 : 0.65)
    this.onCameraPresetChange?.(preset)
  }

  private applyCameraPreset(alpha: number): void {
    const px = this.player.position.x
    const pz = this.player.position.z
    const yaw = this.player.rotation.y
    const fx = Math.sin(yaw)
    const fz = Math.cos(yaw)
    const indoorScale = this.activeInterior ? 0.65 : 1

    switch (this.cameraPreset) {
      case 'first_person':
        this.desiredCamPos.set(px + fx * 0.16, 1.62, pz + fz * 0.16)
        this.desiredCamTarget.set(px + fx * 3.2, 1.5, pz + fz * 3.2)
        break
      case 'follow': {
        const dist = 5.2 * indoorScale
        const height = 2.8 * indoorScale + 0.3
        this.desiredCamPos.set(px - fx * dist, height, pz - fz * dist)
        this.desiredCamTarget.set(px + fx * 1.4, 1.35, pz + fz * 1.4)
        break
      }
      case 'selfie': {
        const dist = 3.2
        this.desiredCamPos.set(px + fx * dist, 1.68, pz + fz * dist)
        this.desiredCamTarget.set(px, 1.32, pz)
        break
      }
      case 'near': {
        const off = this.camera.position.clone().sub(this.controls.target)
        off.y = 0
        if (off.lengthSq() < 0.01) off.set(1, 0, 1)
        off.normalize().multiplyScalar(5.8 * indoorScale)
        this.desiredCamTarget.set(px, 1.35, pz)
        this.desiredCamPos.set(px + off.x, 3.8 * indoorScale + 0.4, pz + off.z)
        break
      }
      case 'medium': {
        const off = this.camera.position.clone().sub(this.controls.target)
        off.y = 0
        if (off.lengthSq() < 0.01) off.set(10, 0, 13)
        off.normalize().multiplyScalar(14.5 * indoorScale)
        this.desiredCamTarget.set(px, 1.45, pz)
        this.desiredCamPos.set(px + off.x, 10.0 * indoorScale + 0.8, pz + off.z)
        break
      }
      case 'far': {
        const off = this.camera.position.clone().sub(this.controls.target)
        off.y = 0
        if (off.lengthSq() < 0.01) off.set(18, 0, 22)
        off.normalize().multiplyScalar(32.0 * indoorScale)
        this.desiredCamTarget.set(px, 1.2, pz)
        this.desiredCamPos.set(px + off.x, 22.0 * indoorScale + 2.0, pz + off.z)
        break
      }
      case 'top': {
        const off = this.camera.position.clone().sub(this.controls.target)
        off.y = 0
        if (off.lengthSq() < 0.01) off.set(0.1, 0, 1)
        off.normalize().multiplyScalar(16.0 * indoorScale)
        this.desiredCamTarget.set(px, 0.8, pz)
        this.desiredCamPos.set(px + off.x, 38.0 * indoorScale + 3.0, pz + off.z)
        break
      }
    }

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
      const previous = this.player.children[0]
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
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)
    this.scene.traverse((object) => {
      if (object.userData?.dispose && typeof object.userData.dispose === 'function') object.userData.dispose()
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      }
    })
    this.endDialogue()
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
    this.frame = requestAnimationFrame(this.animate)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const elapsed = this.clock.elapsedTime
    const animals = this.scene.userData.animals as THREE.Group[] | undefined
    const npcs = this.scene.userData.npcs as THREE.Group[] | undefined
    const forward = Number(this.keys.has('w') || this.keys.has('arrowup')) - Number(this.keys.has('s') || this.keys.has('arrowdown')) + this.touchInput.y
    const sideways = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft')) + this.touchInput.x
    const direction = this.moveDirection.set(0, 0, 0)
    if (forward || sideways) {
      this.camera.getWorldDirection(this.cameraForward); this.cameraForward.y = 0; this.cameraForward.normalize()
      this.cameraRight.crossVectors(this.cameraForward, this.upAxis).normalize()
      direction.addScaledVector(this.cameraForward, forward).addScaledVector(this.cameraRight, sideways).normalize()
      this.movePath = []
    } else if (this.movePath.length) {
      const waypoint = this.movePath[0]!
      direction.set(waypoint.x - this.player.position.x, 0, waypoint.z - this.player.position.z)
      if (direction.length() < 0.3) { this.movePath.shift(); direction.set(0, 0, 0) } else direction.normalize()
    }
    const moving = direction.lengthSq() > 0
    if (moving) {
      this.oldPlayerPosition.copy(this.player.position)
      this.player.position.addScaledVector(direction, dt * ((this.keys.has('shift') || this.touchSprint) ? 4 : 2.6))
      const baseObstacles = this.scene.userData.obstacles as WorldObstacles | undefined
      const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
      const activeZone = zoneManager?.getActiveZoneId() ?? 'farmstead'
      if (this.activeInterior) {
        resolveWorldCollision(this.player.position, 0.45, this.activeInterior.obstacles)
      } else if (baseObstacles) {
        const satObs = zoneManager?.getAllSatelliteObstacles()
        const dynamic: WorldObstacles = activeZone === 'farmstead'
          ? {
              boxes: baseObstacles.boxes,
              circles: [
                ...baseObstacles.circles,
                ...(animals ?? []).map((animal) => {
                  const pos = getAnimalWorldPosition(animal)
                  return [pos.x, pos.z, getAnimalCollisionRadius(animal)] as [number, number, number]
                }),
              ],
            }
          : {
              boxes: [...(satObs?.boxes ?? [])],
              circles: [...(satObs?.circles ?? [])],
            }
        resolveWorldCollision(this.player.position, 0.45, dynamic)
      }
      const playerMoved = this.player.position.distanceTo(this.oldPlayerPosition) > 0.002
      if (!playerMoved && this.movePath.length) this.movePath = []
      this.player.rotation.y = Math.atan2(direction.x, direction.z)
    }
    this.player.position.x = THREE.MathUtils.clamp(this.player.position.x, -290, 290)
    this.player.position.z = THREE.MathUtils.clamp(this.player.position.z, -290, 290)
    const streamer = this.scene.userData.chunkStreamer as ChunkStreamer | undefined
    if (streamer && streamer.update(this.player.position.x, this.player.position.z)) {
      this.onChunkStats?.(streamer.getStats())
    }
    const farmer = this.player.children[0] as THREE.Group | undefined
    const animation = farmer?.userData.animation as {
      legs?: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group; ankle?: THREE.Group }>
      arms?: Array<{ pivot: THREE.Group; side: number; elbow?: THREE.Group; wrist?: THREE.Group }>
      animator?: { hasClipDriver?: boolean }
      update?: (delta: number, moving?: boolean, running?: boolean) => void
    } | undefined
    animation?.update?.(dt, moving, moving && (this.keys.has('shift') || this.touchSprint))
    if (this.activeInterior) {
      this.activeInterior.update(dt)
      this.updateCompanionPet(dt)
      const interiorBodies: ActorBody[] = [
        { object: this.player, kind: 'player', radius: 0.48, mass: 1.5, canHop: false, baseY: 0 },
        ...this.activeInterior.actors,
      ]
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
      this.updateNearbyTarget(interiorBodies, 3.0)
      resolveWorldCollision(this.player.position, 0.45, this.activeInterior.obstacles)
      if (this.cameraPreset === 'first_person' || this.cameraPreset === 'follow' || this.cameraPreset === 'selfie') {
        this.applyCameraPreset(Math.min(1, dt * (moving ? 9 : 5)))
      } else if (moving) {
        const deltaPos = this.player.position.clone().sub(this.oldPlayerPosition)
        this.controls.target.add(deltaPos)
        this.camera.position.add(deltaPos)
        this.oldPlayerPosition.copy(this.player.position)
      }
      this.controls.update()
      this.renderer.render(this.scene, this.camera)
      return
    }

    this.updateCompanionPet(dt)
    const zoneManager = this.scene.userData.zoneManager as ZoneManager | undefined
    zoneManager?.update(dt, this.player.position.x, this.player.position.z)
    const inFarmstead = !zoneManager || zoneManager.getActiveZoneId() === 'farmstead'
    // Detect nearby enterable building doorway
    const nextDoor = this.mode === 'explore'
      ? findNearestDoor(zoneManager?.getActiveZoneId() ?? 'farmstead', this.player.position.x, this.player.position.z)
      : null
    if (nextDoor?.id !== this.nearbyDoor?.id) {
      this.nearbyDoor = nextDoor
      this.onInteriorChange?.({ active: null, nearby: nextDoor })
    }
    this.frameCounter = (this.frameCounter + 1) & 3
    if (inFarmstead) npcs?.forEach((npc) => {
      const routine = npc.userData.routineUpdate as ((delta: number) => void) | undefined
      const anim = npc.userData.animation as { update?: (delta: number, moving?: boolean) => void } | undefined
      if (!routine && !anim?.update) return
      const runNpc = (delta: number) => {
        if (routine) routine(delta)
        else anim?.update?.(delta, false)
      }
      const distSq = npc.position.distanceToSquared(this.camera.position)
      if (distSq > 784) {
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

    // Resolve actor-to-actor collisions & reactions (player, NPCs, animals, stationary actors)
    const activeBodies: ActorBody[] = [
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
        const r = getAnimalCollisionRadius(animal)
        const isHeavy = r >= 0.85
        const isSmall = r <= 0.42
        activeBodies.push({
          object: animal,
          kind: 'animal',
          radius: Math.max(0.32, r * 0.78),
          mass: isHeavy ? 3.5 : isSmall ? 0.5 : 1.0,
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
    // Re-clamp player against world obstacles so NPC/animal bumps can never push player through walls
    if (!this.activeInterior) {
      const baseObs = this.scene.userData.obstacles as WorldObstacles | undefined
      if (baseObs) {
        const satObs = zoneManager?.getAllSatelliteObstacles()
        const wallObs: WorldObstacles = inFarmstead
          ? baseObs
          : { boxes: [...(satObs?.boxes ?? [])], circles: [...(satObs?.circles ?? [])] }
        resolveWorldCollision(this.player.position, 0.45, wallObs)
      }
    }
    this.updateNearbyTarget(activeBodies, 3.4)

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
    if (!animation?.animator?.hasClipDriver) {
      const phase = elapsed * 8
      animation?.legs?.forEach(({ pivot, side, knee, ankle }) => {
        const swing = Math.sin(phase) * side
        pivot.rotation.x = moving ? swing * 0.48 : pivot.rotation.x * 0.82
        const bend = moving ? Math.max(0, Math.cos(phase) * side) * 0.52 : 0
        if (knee) knee.rotation.x = moving ? bend : knee.rotation.x * 0.78
        if (ankle) ankle.rotation.x = moving ? -bend * 0.42 + Math.sin(phase) * side * 0.08 : ankle.rotation.x * 0.78
      })
      animation?.arms?.forEach(({ pivot, side, elbow, wrist }) => {
        const swing = -Math.sin(phase) * side
        pivot.rotation.x = moving ? swing * 0.42 : pivot.rotation.x * 0.82
        const bend = moving ? 0.14 + Math.max(0, Math.cos(phase) * side) * 0.26 : 0
        if (elbow) elbow.rotation.x = moving ? bend : elbow.rotation.x * 0.78
        if (wrist) wrist.rotation.x = moving ? -bend * 0.25 : wrist.rotation.x * 0.78
      })
    }
    if (inFarmstead && animals) updateAnimals(animals, dt, elapsed, this.scene.userData.obstacles as WorldObstacles | undefined, this.player.position)
    if (this.selectionRing.visible) this.syncSelectionRing()
    const blades = this.scene.userData.windmillBlades as THREE.Group | undefined
    if (inFarmstead && blades) blades.rotation.z += dt * 0.9
    const clouds = this.scene.userData.clouds as THREE.Group[] | undefined
    clouds?.forEach((cloud) => { cloud.position.x += dt * 0.8; if (cloud.position.x > 100) cloud.position.x = -100 })
    if (this.cameraPreset === 'first_person' || this.cameraPreset === 'follow' || this.cameraPreset === 'selfie') {
      this.applyCameraPreset(Math.min(1, dt * (moving ? 9 : 5)))
    } else {
      this.targetGoal.set(this.player.position.x, this.player.position.y + 1.2, this.player.position.z)
      this.controls.target.lerp(this.targetGoal, 0.08)
      this.controls.update()
    }
    this.renderer.render(this.scene, this.camera)
  }

  private setMoveTarget(event: PointerEvent): void {
    const down = this.pointerDown; this.pointerDown = null
    if (!down || event.button !== 0 || event.target !== this.renderer.domElement || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6 || performance.now() - down[2] > 450) return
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
