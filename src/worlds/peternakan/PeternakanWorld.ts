import * as THREE from 'three'
import type { WorldEntity, WorldProject } from '../../domain/project'
import { createBarn } from './buildings/Barn'
import { createSilo } from './buildings/Silo'
import { createFarmhouse } from './buildings/Farmhouse'
import { createChickenCoop } from './buildings/ChickenCoop'
import { createWindmill } from './buildings/Windmill'
import {
  createCartoonBuffalo,
  createCartoonCat,
  createCartoonChick,
  createCartoonChicken,
  createCartoonCow,
  createCartoonDog,
  createCartoonDuck,
  createCartoonGoat,
  createCartoonGoose,
  createCartoonHorse,
  createCartoonRabbit,
  createCartoonRooster,
  createCartoonSheep,
} from '../../assets/animals'
import { createFarmer } from './characters/FarmerCharacter'
import { createFemaleVillager } from './characters/female-villager'
import { buildCharacterFactories } from '../characters/roster'
import { createCartoonVehicle } from '../../assets/vehicles/cartoon'
import { createInstancedGroup } from '../../assets/core'
import { getBrickMaterial } from '../../assets/buildings'
import { createTree, createTreeVariety } from './plants/Tree'
import { addPeternakanEnvironment } from './environment'
import { registerAnimal, type AnimalRuntimeData } from '../../engine/systems/AnimalSystem'
import { ChunkStreamer } from '../../engine/systems/ChunkSystem'
import { addWorldNetworkRoads, createZoneSilhouette, WORLD_BOUNDARY_OBSTACLES, WORLD_ZONE_MAP, ZoneManager } from '../zones'
import { PETERNAKAN_ENTITIES, PETERNAKAN_STATIC_OBSTACLES } from './manifest'

const syncAssetBuilders: Record<string, (entity: WorldEntity) => THREE.Object3D> = {
  'building.barn': () => createBarn(),
  'building.silo': () => createSilo(),
  'building.farmhouse': () => createFarmhouse(),
  'building.chicken-coop': () => createChickenCoop(),
  'building.windmill': () => createWindmill(),
  'plant.tree.farm': (e) => createTree(e.scale ?? 1, e.variant ?? 0),
  'plant.tree.oak': (e) => createTreeVariety('oak', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.apple': (e) => createTreeVariety('apple', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.orange': (e) => createTreeVariety('orange', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.mango': (e) => createTreeVariety('mango', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.palm': (e) => createTreeVariety('palm', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.sakura': (e) => createTreeVariety('sakura', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.autumn': (e) => createTreeVariety('autumn', e.scale ?? 1, e.variant ?? 0),
  'plant.tree.cypress': (e) => createTreeVariety('cypress', e.scale ?? 1, e.variant ?? 0),
  'plant.plant.bamboo': (e) => createTreeVariety('bamboo', e.scale ?? 1, e.variant ?? 0),
  'plant.plant.bush': (e) => createTreeVariety('bush', e.scale ?? 1, e.variant ?? 0),
  'plant.plant.flowers': (e) => createTreeVariety('flowers', e.scale ?? 1, e.variant ?? 0),
  'animal.cartoon.cow': (e) => createCartoonCow(e.seed ?? 1),
  'animal.cartoon.buffalo': (e) => createCartoonBuffalo(e.seed ?? 1),
  'animal.cartoon.sheep': (e) => createCartoonSheep(e.seed ?? 1),
  'animal.cartoon.chicken': (e) => createCartoonChicken(e.seed ?? 1),
  'animal.cartoon.rooster': (e) => createCartoonRooster(e.seed ?? 1),
  'animal.cartoon.chick': (e) => createCartoonChick(e.seed ?? 1),
  'animal.cartoon.duck': (e) => createCartoonDuck(e.seed ?? 0),
  'animal.cartoon.goose': (e) => createCartoonGoose(e.seed ?? 0),
  'animal.cartoon.horse': (e) => createCartoonHorse(e.seed ?? 42),
  'animal.cartoon.dog': (e) => createCartoonDog(e.seed ?? 71),
  'animal.cartoon.cat': (e) => createCartoonCat(e.seed ?? 72),
  'animal.cartoon.goat': (e) => createCartoonGoat(e.seed ?? 80),
  'animal.cartoon.rabbit': (e) => createCartoonRabbit(e.seed ?? 0),
  'vehicle.cartoon.tractor': (e) => createCartoonVehicle('tractor', e.data?.color),
  'vehicle.cartoon.car': (e) => createCartoonVehicle('car', e.data?.color),
  'vehicle.cartoon.pickup': (e) => createCartoonVehicle('pickup', e.data?.color),
  'vehicle.cartoon.scooter': (e) => createCartoonVehicle('scooter', e.data?.color),
  'vehicle.cartoon.atv': (e) => createCartoonVehicle('atv', e.data?.color),
}

interface EntityObstacleEntry {
  boxes: Array<[number, number, number, number]>
  circles: Array<[number, number, number]>
}

function applyTransform(object: THREE.Object3D, entity: WorldEntity): void {
  object.position.set(...entity.position)
  if (entity.rotationY !== undefined) object.rotation.y = entity.rotationY
  object.userData.entityId = entity.id
  object.userData.assetId = entity.asset
  if (entity.chunkId) object.userData.chunkId = entity.chunkId
}

function rebuildObstacles(scene: THREE.Scene, colliderMap: Map<string, EntityObstacleEntry>): void {
  const boxes = [...PETERNAKAN_STATIC_OBSTACLES.boxes]
  boxes.push(...WORLD_BOUNDARY_OBSTACLES.boxes)
  const circles = [...PETERNAKAN_STATIC_OBSTACLES.circles]
  for (const entry of colliderMap.values()) {
    boxes.push(...entry.boxes)
    circles.push(...entry.circles)
  }
  scene.userData.obstacles = { boxes, circles }
}

function recordEntityCollider(entity: WorldEntity, colliderMap: Map<string, EntityObstacleEntry>): void {
  // Vehicle colliders are computed dynamically from live vehicle positions in WorldRuntime
  if (entity.type === 'vehicle') {
    colliderMap.delete(entity.id)
    return
  }
  const col = entity.data?.collider
  if (!col) {
    colliderMap.delete(entity.id)
    return
  }
  if (col.kind === 'circle') {
    colliderMap.set(entity.id, { boxes: [], circles: [[entity.position[0], entity.position[2], col.radius]] })
  } else {
    const { halfW, halfD } = col
    colliderMap.set(entity.id, {
      boxes: [[
        entity.position[0] - halfW,
        entity.position[2] - halfD,
        entity.position[0] + halfW,
        entity.position[2] + halfD,
      ]],
      circles: [],
    })
  }
}

export interface WorldEntityOps {
  spawn: (entity: WorldEntity) => THREE.Object3D | null
  updateTransform: (entity: WorldEntity) => boolean
  remove: (entityId: string) => boolean
  getObject: (entityId: string) => THREE.Object3D | undefined
}

/**
 * Builds the Peternakan scene strictly from serializable WorldEntity records.
 * Exposes `scene.userData.entityOps` so Builder Mode can add/move/rotate/remove live.
 */
export function buildPeternakanWorld(scene: THREE.Scene, player: THREE.Group, project?: WorldProject): void {
  scene.background = new THREE.Color('#dff2fc')
  scene.fog = new THREE.Fog('#d2ebf9', 95, 310)
  const hemisphere = new THREE.HemisphereLight(0xe6f4ff, 0x8cc47d, 1.35)
  scene.add(hemisphere)
  const sun = new THREE.DirectionalLight(0xfff5e8, 1.15)
  sun.position.set(32, 52, 46)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 2.5
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 4, far: 160 })
  scene.add(sun)
  // Soft cool fill light from the opposite angle so character faces stay bright and clear
  const fill = new THREE.DirectionalLight(0xe2f0ff, 0.72)
  fill.position.set(-42, 26, -34)
  scene.add(fill)
  // Gradient sky dome matching calm daylight horizon
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x6baee0) },
    uMid: { value: new THREE.Color(0xa2d0ee) },
    uHorizon: { value: new THREE.Color(0xd6eaf5) },
  }
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(340, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.22, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  )
  skyDome.name = 'SkyDome'
  scene.add(skyDome)
  const lamp = new THREE.PointLight(0xffb35c, 0, 28)
  lamp.position.set(-5, 4, -9)
  lamp.visible = false
  scene.add(lamp)
  addPeternakanEnvironment(scene)
  addWorldNetworkRoads(scene)

  const wallHeight = 1.25
  const wallSides: Array<{ x: number; z: number; matrices: THREE.Matrix4[] }> = [
    { x: -272.5, z: 0, matrices: [] },
    { x: 272.5, z: 0, matrices: [] },
    { x: 0, z: -142.5, matrices: [] },
    { x: 0, z: 132.5, matrices: [] },
  ]
  const appendWall = (side: typeof wallSides[number], x: number, z: number, length: number, yaw: number): void => {
    const position = new THREE.Vector3(x, wallHeight / 2, z)
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0))
    side.matrices.push(new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(length, wallHeight, 1.1)))
  }
  // One world perimeter, aligned just inside the corresponding outer collision bounds.
  for (let z = -142.5; z <= 132.5; z += 7) {
    appendWall(wallSides[0]!, -272.5, z, 7, Math.PI / 2)
    appendWall(wallSides[1]!, 272.5, z, 7, Math.PI / 2)
  }
  for (let x = -272.5; x <= 272.5; x += 7) {
    appendWall(wallSides[2]!, x, -142.5, 7, 0)
    appendWall(wallSides[3]!, x, 132.5, 7, 0)
  }
  const wallGeometry = new THREE.BoxGeometry(1, 1, 1)
  const wallMaterial = getBrickMaterial(0x8e4232, 1, 0.6)
  const boundaryWalls = wallSides.map((side, index) => {
    const wall = createInstancedGroup(wallGeometry, wallMaterial, side.matrices, {
      name: `WorldBoundaryBrickWall_${index}`,
      castShadow: true,
      receiveShadow: true,
    })
    wall.userData.boundaryX = side.x
    wall.userData.boundaryZ = side.z
    scene.add(wall)
    return wall
  })
  scene.userData.worldBoundaryWalls = boundaryWalls

  const farmsteadDetail = new THREE.Group()
  farmsteadDetail.name = 'Zone_Farmstead'
  scene.add(farmsteadDetail)
  const farmDef = WORLD_ZONE_MAP.farmstead
  const farmsteadSilhouette = createZoneSilhouette('farmstead', farmDef.silhouetteColor, [
    { size: [8, 6.2, 10], pos: [-12, 3.1, -9] },
    { kind: 'cyl', size: [4, 10.5, 4], pos: [-19, 5.25, -13] },
    { size: [6.2, 4.4, 7.2], pos: [-22, 2.2, 6] },
    { kind: 'cyl', size: [2.8, 10.5, 2.8], pos: [-3, 5.25, -22] },
  ])

  const entities = project?.entities.length ? project.entities : PETERNAKAN_ENTITIES
  const entityIndex = new Map<string, THREE.Object3D>()
  const colliderMap = new Map<string, EntityObstacleEntry>()
  const animals: THREE.Group[] = []
  const npcs: THREE.Group[] = []
  const vehicles: THREE.Group[] = []

  const spawn = (entity: WorldEntity): THREE.Object3D | null => {
    if (entityIndex.has(entity.id)) return entityIndex.get(entity.id) ?? null
    const builder = syncAssetBuilders[entity.asset]
    if (!builder) return null
    const object = builder(entity)
    applyTransform(object, entity)
    if (entity.asset === 'building.windmill' && object.userData.animation?.blades) {
      scene.userData.windmillBlades = object.userData.animation.blades
    }
    recordEntityCollider(entity, colliderMap)
    if (entity.type === 'animal' && object instanceof THREE.Group) {
      if (entity.data?.waterArea) object.userData.waterArea = entity.data.waterArea
      if (entity.data?.baseY !== undefined) object.userData.baseY = entity.data.baseY
      const region = entity.data?.region ?? [
        entity.position[0] - 6,
        entity.position[0] + 6,
        entity.position[2] - 6,
        entity.position[2] + 6,
      ]
      registerAnimal(object, region, entity.data?.speed ?? 0.9, entity.data?.hop ?? false, entity.seed ?? 1)
      animals.push(object)
    }
    if (entity.type === 'vehicle' && object instanceof THREE.Group) {
      vehicles.push(object)
    }
    farmsteadDetail.add(object)
    entityIndex.set(entity.id, object)
    rebuildObstacles(scene, colliderMap)
    return object
  }

  const updateTransform = (entity: WorldEntity): boolean => {
    const object = entityIndex.get(entity.id)
    if (!object) return false
    applyTransform(object, entity)
    recordEntityCollider(entity, colliderMap)
    if (entity.type === 'animal') {
      const ai = object.userData.animalAI as AnimalRuntimeData | undefined
      if (ai) {
        if (entity.data?.region) ai.region = [...entity.data.region] as [number, number, number, number]
        ai.target.set(entity.position[0], entity.position[2])
      }
      if (entity.data?.waterArea) object.userData.waterArea = entity.data.waterArea
      else delete object.userData.waterArea
    }
    rebuildObstacles(scene, colliderMap)
    return true
  }

  const remove = (entityId: string): boolean => {
    const object = entityIndex.get(entityId)
    if (!object) return false
    if (object.userData.animation?.blades && scene.userData.windmillBlades === object.userData.animation.blades) {
      delete scene.userData.windmillBlades
    }
    farmsteadDetail.remove(object)
    scene.remove(object)
    entityIndex.delete(entityId)
    colliderMap.delete(entityId)
    const aIdx = animals.indexOf(object as THREE.Group)
    if (aIdx >= 0) animals.splice(aIdx, 1)
    const nIdx = npcs.indexOf(object as THREE.Group)
    if (nIdx >= 0) npcs.splice(nIdx, 1)
    const vIdx = vehicles.indexOf(object as THREE.Group)
    if (vIdx >= 0) vehicles.splice(vIdx, 1)
    ;(object.userData.dispose as (() => void) | undefined)?.()
    rebuildObstacles(scene, colliderMap)
    return true
  }

  const chunkStreamer = new ChunkStreamer(
    entities.filter((e) => e.type !== 'npc'),
    {
      loadEntity: (entity) => { spawn(entity) },
      unloadEntity: (entityId) => {
        const obj = entityIndex.get(entityId)
        if (obj?.userData.__isMounted) return
        remove(entityId)
      },
    },
    { loadRadius: 1, unloadRadius: 2 },
  )

  scene.userData.chunkStreamer = chunkStreamer
  scene.userData.entityOps = {
    spawn: (entity: WorldEntity) => {
      const obj = spawn(entity)
      if (obj) chunkStreamer.registerEntity(entity, true)
      return obj
    },
    updateTransform: (entity: WorldEntity) => {
      const ok = updateTransform(entity)
      if (ok) chunkStreamer.moveEntity(entity)
      return ok
    },
    remove: (entityId: string) => {
      const ok = remove(entityId)
      chunkStreamer.unregisterEntity(entityId)
      return ok
    },
    getObject: (id: string) => entityIndex.get(id),
  } satisfies WorldEntityOps

  const npcEntities = entities.filter((e) => e.type === 'npc')
  const assetTotal = npcEntities.length + 1
  const reportAssetProgress = scene.userData.reportAssetProgress as
    | ((progress: { loaded: number; total: number; label: string; failed?: number }) => void)
    | undefined
  let assetsLoaded = 0
  let assetsFailed = 0
  const assetCompleted = (label: string, failed = false) => {
    assetsLoaded++
    if (failed) assetsFailed++
    reportAssetProgress?.({ loaded: assetsLoaded, total: assetTotal, label, failed: assetsFailed })
  }
  reportAssetProgress?.({ loaded: 0, total: assetTotal, label: 'Menyiapkan karakter' })
  const humanProgress = (label: string) => reportAssetProgress?.({ loaded: assetsLoaded, total: assetTotal, label })

  // Initial chunk streaming pass centered at the player spawn position.
  chunkStreamer.update(player.position.x, player.position.z, true)
  rebuildObstacles(scene, colliderMap)

  for (const npcEntity of npcEntities) {
    void createFemaleVillager((label) => humanProgress(`Warga: ${label}`)).then((villager) => {
      if (scene.userData.disposed) {
        (villager.userData.dispose as (() => void) | undefined)?.()
        return
      }
      applyTransform(villager, npcEntity)
      // Give the farmstead female farmer a lively daily farm routine
      const waypoints: Array<[number, number, 'working' | 'greet' | 'explain' | 'laugh' | 'idle']> = [
        [npcEntity.position[0], npcEntity.position[2], 'working'],
        [-2.8, 9.2, 'greet'],
        [1.2, 6.2, 'working'],
        [-4.2, 4.4, 'explain'],
        [-9.8, 8.2, 'laugh'],
      ]
      let wpIndex = 0
      let waitTimer = 1.6
      let routinePhase = 0
      const baseY = npcEntity.position[1]
      const playAction = villager.userData.playAction as ((pose: string) => boolean) | undefined
      const baseAnim = villager.userData.animation as { update?: (delta: number, moving?: boolean) => void } | undefined
      villager.userData.routineUpdate = (delta: number) => {
        const dt = Math.min(delta, 0.05)
        routinePhase += dt
        const isNight = Boolean(scene.userData.isNight)
        // Night routine: rest calmly near the farmhouse porch lantern
        if (isNight) {
          const [tx, tz] = [-4.2, 4.4]
          const dx = tx - villager.position.x
          const dz = tz - villager.position.z
          const dist = Math.hypot(dx, dz)
          if (dist > 0.25) {
            const step = Math.min(dist, 1.15 * dt)
            villager.position.x += (dx / dist) * step
            villager.position.z += (dz / dist) * step
            villager.position.y = baseY
            const targetYaw = Math.atan2(dx, dz)
            let diff = targetYaw - villager.rotation.y
            while (diff > Math.PI) diff -= Math.PI * 2
            while (diff < -Math.PI) diff += Math.PI * 2
            villager.rotation.y += diff * Math.min(1, dt * 6)
            baseAnim?.update?.(dt, true)
          } else {
            playAction?.('idle')
            baseAnim?.update?.(dt, false)
          }
          return
        }
        let isMoving = false
        if (waitTimer > 0) {
          waitTimer -= dt
          if (waitTimer <= 0) {
            wpIndex = (wpIndex + 1) % waypoints.length
          }
        } else {
          const [tx, tz, stopPose] = waypoints[wpIndex]!
          const dx = tx - villager.position.x
          const dz = tz - villager.position.z
          const dist = Math.hypot(dx, dz)
          if (dist < 0.2) {
            waitTimer = 2.6 + Math.abs(Math.sin(routinePhase * 1.4)) * 2.8
            playAction?.(stopPose)
          } else {
            isMoving = true
            const step = Math.min(dist, 1.35 * dt)
            villager.position.x += (dx / dist) * step
            villager.position.z += (dz / dist) * step
            villager.position.y = baseY
            const targetYaw = Math.atan2(dx, dz)
            let diff = targetYaw - villager.rotation.y
            while (diff > Math.PI) diff -= Math.PI * 2
            while (diff < -Math.PI) diff += Math.PI * 2
            villager.rotation.y += diff * Math.min(1, dt * 6)
          }
        }
        baseAnim?.update?.(dt, isMoving)
      }
      farmsteadDetail.add(villager)
      npcs.push(villager)
      entityIndex.set(npcEntity.id, villager)
      assetCompleted('Memuat warga perempuan')
    }).catch((error: unknown) => {
      console.error(`Could not build NPC '${npcEntity.id}'.`, error)
      assetCompleted('Gagal memuat warga perempuan', true)
    })
  }

  scene.userData.characterFactories = buildCharacterFactories()
  void createFarmer((label) => humanProgress(`Petani: ${label}`)).then((farmer) => {
    if (scene.userData.disposed) {
      (farmer.userData.dispose as (() => void) | undefined)?.()
      return
    }
    farmer.name = 'farmer'
    farmer.userData.entityId = 'player.farmer'
    player.add(farmer)
    assetCompleted('Memuat petani')
  }).catch((error: unknown) => {
    console.error('Could not build farmer.', error)
    assetCompleted('Gagal memuat petani', true)
  })

  scene.userData.animals = animals
  scene.userData.npcs = npcs
  scene.userData.vehicles = vehicles
  scene.userData.entities = entityIndex
  scene.userData.dayNight = { sun, hemisphere, lamp, fill, skyUniforms }
  scene.userData.zoneManager = new ZoneManager(scene, {
    id: 'farmstead',
    detail: farmsteadDetail,
    silhouette: farmsteadSilhouette,
  })

  const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  const sharedCloudGeo = new THREE.SphereGeometry(1, 8, 6)
  const clouds: THREE.Group[] = []
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group()
    for (let j = 0; j < 5; j++) {
      const r = 3 + ((i * 13 + j * 7) % 25) / 10
      const puff = new THREE.Mesh(sharedCloudGeo, cloudMaterial)
      puff.position.set(j * 3.2 - 6, ((i * j) % 15) / 10, (i + j * 3) % 3)
      puff.scale.set(r, r * 0.6, r)
      cloud.add(puff)
    }
    cloud.position.set(-90 + i * 23, 32 + ((i * 7) % 12), -70 + ((i * 19) % 140))
    scene.add(cloud)
    clouds.push(cloud)
  }
  scene.userData.clouds = clouds
  scene.userData.cloudMaterial = cloudMaterial
}
