import * as THREE from 'three'
import {
  addCartoonBox,
  createCartoonBuffalo,
  createCartoonCat,
  createCartoonChicken,
  createCartoonDog,
  createCartoonDuck,
  createCartoonGoat,
  createCartoonGoose,
  createCartoonRabbit,
  solidMat,
} from '../../assets/animals/cartoon'
import { createRosterCharacter } from '../characters/roster'
import { createTree } from '../peternakan/plants/Tree'
import type { WorldObstacles } from '../../engine/systems/CollisionSystem'
import { createZoneSilhouette } from './silhouette'
import type { WorldZoneDef, ZoneRuntimeEntry } from './types'

type ZonePose = 'idle' | 'greet' | 'explain' | 'working' | 'laugh'

interface ZoneActorConfig {
  /** Local [x, z] waypoints the actor moves between */
  waypoints?: Array<[number, number]>
  /** Movement speed in units/sec */
  speed?: number
  /** Min/max wait duration at each waypoint */
  waitRange?: [number, number]
  /** Fixed or rotating poses to play while paused (NPCs) */
  poses?: ZonePose[]
  /** Optional constant Y height (for water/terrace actors) */
  baseY?: number
  /** Gentle bobbing amplitude (swimming ducks/geese) */
  bobAmp?: number
  /** Gentle bobbing speed */
  bobSpeed?: number
  /** Grazing/resting animation when paused (animals) */
  grazingWhenPaused?: boolean
  /** Deterministic starting phase index */
  startIndex?: number
  /** Optional facing angle when paused with no movement */
  faceAtStop?: number
}

interface ZoneActor {
  object: THREE.Object3D
  grazing?: boolean
  waypoints: Array<[number, number]>
  wpIndex: number
  speed: number
  waitRange: [number, number]
  waitTimer: number
  poses: ZonePose[]
  poseIndex: number
  baseY: number
  bobAmp: number
  bobSpeed: number
  phase: number
  grazingWhenPaused: boolean
  faceAtStop?: number
  isMoving: boolean
}

function addZoneNpc(
  parent: THREE.Object3D,
  actors: ZoneActor[],
  id: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  config: ZoneActorConfig = {},
): void {
  const npc = createRosterCharacter(id)
  npc.position.set(x, y, z)
  npc.rotation.y = rotY
  parent.add(npc)
  const waypoints = config.waypoints ?? [[x, z]]
  const startIdx = (config.startIndex ?? 0) % waypoints.length
  const waitRange = config.waitRange ?? [2.5, 5.5]
  const poses = config.poses ?? ['idle']
  const firstPose = poses[0]
  if (firstPose && firstPose !== 'idle') {
    (npc.userData.playAction as ((pose: string) => boolean) | undefined)?.(firstPose)
  }
  actors.push({
    object: npc,
    waypoints,
    wpIndex: startIdx,
    speed: config.speed ?? 1.45,
    waitRange,
    waitTimer: 0.6 + ((actors.length * 1.13) % 3.0),
    poses,
    poseIndex: 0,
    baseY: config.baseY ?? y,
    bobAmp: 0,
    bobSpeed: 0,
    phase: actors.length * 0.9,
    grazingWhenPaused: false,
    faceAtStop: config.faceAtStop,
    isMoving: false,
  })
}

function addZoneAnimal(
  parent: THREE.Object3D,
  actors: ZoneActor[],
  animal: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  grazing = false,
  config: ZoneActorConfig = {},
): void {
  animal.position.set(x, y, z)
  animal.rotation.y = rotY
  parent.add(animal)
  const waypoints = config.waypoints ?? [[x, z]]
  const startIdx = (config.startIndex ?? 0) % waypoints.length
  actors.push({
    object: animal,
    grazing,
    waypoints,
    wpIndex: startIdx,
    speed: config.speed ?? 0.9,
    waitRange: config.waitRange ?? [1.8, 4.8],
    waitTimer: 0.4 + ((actors.length * 0.97) % 2.6),
    poses: [],
    poseIndex: 0,
    baseY: config.baseY ?? y,
    bobAmp: config.bobAmp ?? 0,
    bobSpeed: config.bobSpeed ?? 2.4,
    phase: actors.length * 1.37,
    grazingWhenPaused: config.grazingWhenPaused ?? grazing,
    faceAtStop: config.faceAtStop,
    isMoving: false,
  })
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

function makeActorUpdater(actors: ZoneActor[], extra?: (delta: number) => void): (delta: number) => void {
  return (delta: number) => {
    const dt = Math.min(delta, 0.05)
    extra?.(dt)
    for (const actor of actors) {
      actor.phase += dt
      const anim = actor.object.userData.animation as { update?: (d: number, m: boolean, g?: boolean) => void } | undefined
      const playAction = actor.object.userData.playAction as ((pose: string) => boolean) | undefined

      let moving = false
      if (actor.waypoints.length > 1) {
        if (actor.waitTimer > 0) {
          actor.waitTimer -= dt
          if (actor.waitTimer <= 0) {
            actor.wpIndex = (actor.wpIndex + 1) % actor.waypoints.length
            actor.isMoving = true
          }
        } else {
          const [tx, tz] = actor.waypoints[actor.wpIndex]!
          const dx = tx - actor.object.position.x
          const dz = tz - actor.object.position.z
          const dist = Math.hypot(dx, dz)
          if (dist < 0.18) {
            const [minW, maxW] = actor.waitRange
            actor.waitTimer = minW + Math.abs(Math.sin(actor.phase * 1.7 + actor.wpIndex)) * (maxW - minW)
            actor.isMoving = false
            if (actor.poses.length > 0) {
              const nextPose = actor.poses[actor.poseIndex % actor.poses.length]!
              actor.poseIndex = (actor.poseIndex + 1) % actor.poses.length
              playAction?.(nextPose)
            }
          } else {
            moving = true
            const step = Math.min(dist, actor.speed * dt)
            actor.object.position.x += (dx / dist) * step
            actor.object.position.z += (dz / dist) * step
            const targetYaw = Math.atan2(dx, dz)
            actor.object.rotation.y = lerpAngle(actor.object.rotation.y, targetYaw, Math.min(1, dt * 6))
          }
        }
      } else if (actor.poses.length > 1) {
        actor.waitTimer -= dt
        if (actor.waitTimer <= 0) {
          const [minW, maxW] = actor.waitRange
          actor.waitTimer = minW + Math.abs(Math.cos(actor.phase * 1.3)) * (maxW - minW)
          const nextPose = actor.poses[actor.poseIndex % actor.poses.length]!
          actor.poseIndex = (actor.poseIndex + 1) % actor.poses.length
          playAction?.(nextPose)
        }
      }

      if (actor.bobAmp > 0) {
        actor.object.position.y = actor.baseY + Math.sin(actor.phase * actor.bobSpeed) * actor.bobAmp
      } else {
        actor.object.position.y = actor.baseY
      }

      const activeGrazing = !moving && actor.grazingWhenPaused
      anim?.update?.(dt, moving, activeGrazing)
    }
  }
}

function addPad(parent: THREE.Object3D, w: number, d: number, color: string): void {
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), solidMat(color, 0.68))
  pad.position.set(0, 0.07, 0)
  pad.receiveShadow = true
  parent.add(pad)
}

function addToyTruck(parent: THREE.Object3D, x: number, z: number, rotY: number, bodyColor: string, cargoColor?: string): void {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = rotY
  parent.add(g)
  const cab = solidMat(bodyColor, 0.46)
  const glass = solidMat('#9ad8f5', 0.22)
  const wheel = solidMat('#2c3238', 0.6)
  const bed = solidMat('#8d6e53', 0.6)
  // Chassis & wheels
  addCartoonBox(g, 1.9, 0.4, 4.1, 1, 0.08, solidMat('#4b535c', 0.56), 0, 0.55, 0)
  for (const [wx, wz] of [[-0.95, 1.2], [0.95, 1.2], [-0.95, -1.2], [0.95, -1.2]] as const) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), wheel)
    w.rotation.z = Math.PI / 2
    w.position.set(wx, 0.42, wz)
    w.castShadow = true
    g.add(w)
  }
  // Cab + windshield
  addCartoonBox(g, 1.85, 1.25, 1.55, 1, 0.12, cab, 0, 1.32, 1.05)
  addCartoonBox(g, 1.58, 0.56, 0.12, 1, 0.04, glass, 0, 1.52, 1.8, false, false)
  // Cargo bed
  addCartoonBox(g, 1.95, 0.62, 2.35, 1, 0.08, bed, 0, 1.02, -0.92)
  if (cargoColor) {
    addCartoonBox(g, 1.55, 0.52, 1.75, 1, 0.12, solidMat(cargoColor, 0.62), 0, 1.48, -0.92)
  }
}

function addPalmTree(parent: THREE.Object3D, x: number, z: number, height = 5.2): void {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  parent.add(g)
  const trunkMat = solidMat('#9c6b3d', 0.66)
  const leafMat = solidMat('#2ecc71', 0.56)
  addCartoonBox(g, 0.48, height, 0.48, 1, 0.1, trunkMat, 0, height * 0.5, 0)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const frond = addCartoonBox(g, 2.4, 0.22, 0.72, 1, 0.08, leafMat, Math.cos(a) * 1.15, height - 0.1, Math.sin(a) * 1.15)
    frond.rotation.y = -a
    frond.rotation.z = -0.35
  }
}

function offsetObstacles(center: [number, number], local: WorldObstacles): WorldObstacles {
  const [cx, cz] = center
  return {
    boxes: local.boxes.map(([x0, z0, x1, z1]) => [x0 + cx, z0 + cz, x1 + cx, z1 + cz]),
    circles: local.circles.map(([x, z, r]) => [x + cx, z + cz, r]),
  }
}

/** 1. Sawah Terasering (Terraced Rice Fields). */
export function createTerracesZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Terraces'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#55c768')

  const waterMat = solidMat('#3db2ea', 0.16, 0.2)
  const bundMat = solidMat('#82c85b', 0.68)
  const riceMat = solidMat('#2ecc71', 0.58)
  const goldMat = solidMat('#f1c40f', 0.58)

  // 3 stepped rice terraces flowing down toward +Z
  for (let i = 0; i < 3; i++) {
    const y = (2 - i) * 0.75 + 0.35
    const z = -6.5 + i * 6.5
    const w = 19 - i * 1.5
    addCartoonBox(detail, w, y, 6.2, 1, 0.14, bundMat, 0, y * 0.5, z, false, true)
    const water = new THREE.Mesh(new THREE.BoxGeometry(w - 1.4, 0.1, 4.8), waterMat)
    water.position.set(0, y + 0.02, z)
    detail.add(water)
    const tuftMat = i === 0 ? goldMat : riceMat
    for (let rx = -w / 2 + 2.2; rx < w / 2 - 1.8; rx += 2.2) {
      addCartoonBox(detail, 0.48, 0.58, 0.48, 1, 0.12, tuftMat, rx, y + 0.32, z - 0.9, false, false)
      addCartoonBox(detail, 0.48, 0.58, 0.48, 1, 0.12, tuftMat, rx + 0.8, y + 0.32, z + 0.9, false, false)
    }
    if (i < 2) {
      // Cascading water spill connecting terraces
      const spill = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.5), waterMat)
      spill.position.set(0, y - 0.35, z + 3.2)
      detail.add(spill)
    }
  }

  // Wooden bamboo Gubuk / Saung hut on the left upper bank
  const gubuk = new THREE.Group()
  gubuk.position.set(-10, 0.1, -6.5)
  detail.add(gubuk)
  const wood = solidMat('#b9844e', 0.62)
  const roof = solidMat('#d49e45', 0.66)
  for (const [px, pz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) {
    addCartoonBox(gubuk, 0.24, 3.0, 0.24, 1, 0.05, wood, px, 1.5, pz)
  }
  addCartoonBox(gubuk, 3.8, 0.28, 3.8, 1, 0.06, wood, 0, 1.0, 0)
  const thatch = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), roof)
  thatch.rotation.y = Math.PI / 4
  thatch.position.set(0, 3.8, 0)
  thatch.castShadow = true
  gubuk.add(thatch)

  // Scarecrow & palm trees
  addCartoonBox(detail, 0.16, 2.4, 0.16, 1, 0.04, wood, 0, 2.9, -6.5)
  addCartoonBox(detail, 1.6, 0.16, 0.16, 1, 0.04, wood, 0, 3.4, -6.5)
  addCartoonBox(detail, 0.72, 0.85, 0.45, 1, 0.08, solidMat('#e67e22', 0.56), 0, 3.3, -6.5)
  addCartoonBox(detail, 0.52, 0.52, 0.52, 1, 0.12, solidMat('#f1c40f', 0.56), 0, 4.0, -6.5)

  addPalmTree(detail, -11.5, 5.5, 5.4)
  addPalmTree(detail, 11.2, -7.2, 5.8)
  addPalmTree(detail, 11.5, 4.8, 4.8)

  // Living zone cast: 4 workers tending terraces, resting at gubuk, herding buffaloes & swimming ducks
  const actors: ZoneActor[] = []
  addZoneNpc(detail, actors, 'rice_farmer', -6.8, 0.14, 1.5, Math.PI * 0.35, {
    waypoints: [[-6.8, 1.5], [-4.5, 4.2], [-2.5, 8.8], [-7.5, 7.2]],
    speed: 1.3,
    waitRange: [2.2, 4.6],
    poses: ['working', 'working', 'idle'],
  })
  addZoneNpc(detail, actors, 'villager', -2.5, 0.14, 9.6, -Math.PI * 0.15, {
    waypoints: [[-2.5, 9.6], [1.8, 9.8], [4.2, 8.0], [0.5, 9.2]],
    speed: 1.2,
    waitRange: [2.4, 5.0],
    poses: ['working', 'explain', 'greet'],
  })
  addZoneNpc(detail, actors, 'farmer', -10.0, 0.14, -1.8, 0.4, {
    waypoints: [[-10.0, -1.8], [-9.2, -3.2], [-7.6, -1.4]],
    speed: 1.15,
    waitRange: [3.0, 6.0],
    poses: ['greet', 'explain', 'laugh'],
  })
  addZoneNpc(detail, actors, 'gardener', 9.2, 0.14, 0.5, -Math.PI * 0.5, {
    waypoints: [[9.2, 0.5], [9.5, 5.5], [8.6, 8.5], [9.8, 3.2]],
    speed: 1.25,
    waitRange: [2.0, 4.5],
    poses: ['working', 'idle'],
  })
  addZoneAnimal(detail, actors, createCartoonBuffalo(3), 6.5, 0.14, 9.2, -Math.PI * 0.35, true, {
    waypoints: [[6.5, 9.2], [4.2, 10.6], [7.8, 10.5]],
    speed: 0.55,
    waitRange: [3.5, 7.0],
  })
  addZoneAnimal(detail, actors, createCartoonBuffalo(7), -7.2, 0.14, 9.8, Math.PI * 0.4, true, {
    waypoints: [[-7.2, 9.8], [-4.8, 10.8], [-8.4, 10.6]],
    speed: 0.5,
    waitRange: [3.5, 7.5],
  })
  addZoneAnimal(detail, actors, createCartoonDuck(0), -3.2, 0.45, 6.2, 0.5, false, {
    waypoints: [[-3.2, 6.2], [-0.5, 7.0], [2.8, 6.1], [0.2, 5.2]],
    speed: 0.85,
    waitRange: [0.3, 1.2],
    bobAmp: 0.03,
    bobSpeed: 3.1,
  })
  addZoneAnimal(detail, actors, createCartoonDuck(1), 2.4, 0.45, 5.8, -1.2, false, {
    waypoints: [[2.4, 5.8], [4.8, 6.6], [1.2, 7.2], [-1.8, 6.0]],
    speed: 0.78,
    waitRange: [0.2, 1.0],
    bobAmp: 0.03,
    bobSpeed: 2.8,
  })
  addZoneAnimal(detail, actors, createCartoonDuck(2), 0.2, 1.15, 0.1, 2.0, false, {
    waypoints: [[0.2, 0.1], [3.5, -0.8], [2.8, 1.0], [-2.5, 0.8], [-3.8, -0.9]],
    speed: 0.72,
    waitRange: [0.3, 1.1],
    bobAmp: 0.025,
    bobSpeed: 3.4,
  })
  addZoneAnimal(detail, actors, createCartoonDuck(4), -2.2, 1.88, -6.2, 0.2, false, {
    waypoints: [[-2.2, -6.2], [2.6, -6.0], [3.4, -7.2], [-3.6, -7.2]],
    speed: 0.68,
    waitRange: [0.4, 1.2],
    bobAmp: 0.025,
    bobSpeed: 3.0,
  })
  addZoneAnimal(detail, actors, createCartoonChicken(1), -9.2, 0.14, -2.5, 0.8, true, {
    waypoints: [[-9.2, -2.5], [-7.8, -1.5], [-9.8, -0.6]],
    speed: 0.75,
    waitRange: [1.5, 3.8],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(2), -8.0, 0.14, -1.8, -0.4, true, {
    waypoints: [[-8.0, -1.8], [-6.8, -2.8], [-8.8, -3.2]],
    speed: 0.8,
    waitRange: [1.4, 3.6],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(3), 10.5, 0.14, 7.8, 1.9, true, {
    waypoints: [[10.5, 7.8], [9.2, 9.2], [11.2, 8.8]],
    speed: 0.72,
    waitRange: [1.5, 3.5],
  })
  addZoneAnimal(detail, actors, createCartoonGoat(1), 10.8, 0.14, 2.2, -1.1, true, {
    waypoints: [[10.8, 2.2], [10.0, 4.4], [11.6, 3.5]],
    speed: 0.68,
    waitRange: [2.2, 5.0],
  })

  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { size: [18, 2.0, 6], pos: [0, 1.0, -6.5] },
    { size: [16, 1.3, 6], pos: [0, 0.65, 0] },
    { size: [5, 3.6, 5], pos: [-10, 1.8, -6.5] },
    { kind: 'cone', size: [6.4, 2.2, 6.4], pos: [-10, 4.4, -6.5] },
    { kind: 'cyl', size: [1.1, 5.6, 1.1], pos: [11, 2.8, -7] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[-12, -8.5, -8, -4.5]],
      circles: [[6.5, 9.2, 1.1], [-7.2, 9.8, 1.1]],
    }),
    update: makeActorUpdater(actors),
  }
}

/** 3. Kebun Sayur & Buah (Vegetable & Fruit Orchards). */
export function createOrchardZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Orchard'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#55c768')

  // Glass greenhouse
  const gh = new THREE.Group()
  gh.position.set(6, 0, -5)
  detail.add(gh)
  const frameMat = solidMat('#eef4f7', 0.45)
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa6e5fb,
    roughness: 0.14,
    transparent: true,
    opacity: 0.68,
  })
  addCartoonBox(gh, 8.2, 0.5, 6.2, 1, 0.08, solidMat('#b4bac0', 0.58), 0, 0.25, 0)
  const glassBody = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.0, 5.8), glassMat)
  glassBody.position.set(0, 2.0, 0)
  gh.add(glassBody)
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 8.0, 4), glassMat)
  roof.rotation.z = Math.PI / 2
  roof.rotation.x = Math.PI / 4
  roof.position.set(0, 3.65, 0)
  gh.add(roof)
  for (const x of [-3.9, 0, 3.9]) {
    addCartoonBox(gh, 0.18, 3.2, 6.0, 1, 0.04, frameMat, x, 2.0, 0, false, false)
  }

  // Wooden garden shed
  const shed = new THREE.Group()
  shed.position.set(-8.5, 0, -6.5)
  detail.add(shed)
  addCartoonBox(shed, 4.8, 3.1, 4.0, 1, 0.08, solidMat('#c9864c', 0.6), 0, 1.55, 0)
  const shedRoof = addCartoonBox(shed, 5.4, 0.45, 4.8, 1, 0.08, solidMat('#8d4f28', 0.58), 0, 3.25, 0)
  shedRoof.rotation.x = 0.06
  addCartoonBox(shed, 1.3, 2.1, 0.12, 1, 0.04, solidMat('#7a4b26', 0.62), 0, 1.1, 2.02)

  // Raised vegetable beds (carrots, cabbage, pumpkins, corn)
  const soilMat = solidMat('#7a5130', 0.78)
  const bedWood = solidMat('#a97343', 0.64)
  const beds: Array<{ x: number; z: number; cropColor: string; size: [number, number, number] }> = [
    { x: -6, z: 3, cropColor: '#e67e22', size: [0.42, 0.38, 0.42] },    // carrots
    { x: -6, z: 8, cropColor: '#2ecc71', size: [0.62, 0.44, 0.62] },    // cabbage
    { x: 1.5, z: 3, cropColor: '#f39c12', size: [0.66, 0.52, 0.66] },   // pumpkins
    { x: 1.5, z: 8, cropColor: '#f1c40f', size: [0.34, 1.15, 0.34] },   // corn
  ]
  for (const bed of beds) {
    addCartoonBox(detail, 5.4, 0.52, 3.2, 1, 0.08, bedWood, bed.x, 0.26, bed.z)
    addCartoonBox(detail, 4.9, 0.2, 2.7, 1, 0.04, soilMat, bed.x, 0.48, bed.z, false, true)
    const cropMat = solidMat(bed.cropColor, 0.52)
    for (let cx = -1.6; cx <= 1.61; cx += 1.6) {
      for (let cz = -0.65; cz <= 0.66; cz += 1.3) {
        addCartoonBox(detail, bed.size[0], bed.size[1], bed.size[2], 1, 0.1, cropMat, bed.x + cx, 0.58 + bed.size[1] * 0.45, bed.z + cz)
      }
    }
  }

  // Apiary beehive boxes
  const hiveMat = solidMat('#f1c40f', 0.52)
  addCartoonBox(detail, 1.4, 1.5, 1.2, 1, 0.08, hiveMat, 9.5, 0.9, 4.5)
  addCartoonBox(detail, 1.58, 0.22, 1.38, 1, 0.05, solidMat('#b9770e', 0.56), 9.5, 1.72, 4.5)

  // Fruit trees with red/orange fruits
  for (const [tx, tz, fruitColor] of [[-10.5, 1.5, '#e74c3c'], [10.5, 0, '#f39c12'], [9.5, 9.5, '#e74c3c']] as const) {
    const t = createTree(0.95, 2)
    t.position.set(tx, 0, tz)
    const fm = solidMat(fruitColor, 0.42)
    for (const [fx, fy, fz] of [[-0.9, 3.4, 0.6], [0.95, 3.6, 0.4], [0.2, 4.2, -0.7]] as const) {
      addCartoonBox(t, 0.34, 0.34, 0.34, 1, 0.14, fm, fx, fy, fz, false, false)
    }
    detail.add(t)
  }

  // Living zone cast: 4 busy orchard NPCs + roaming rabbits, cat, dog & chickens
  const actors: ZoneActor[] = []
  addZoneNpc(detail, actors, 'gardener', -2.2, 0.14, 4.8, -Math.PI * 0.35, {
    waypoints: [[-2.2, 4.8], [-2.2, 8.2], [-2.2, 2.4], [-4.5, 0.4]],
    speed: 1.35,
    waitRange: [2.4, 4.8],
    poses: ['working', 'working', 'idle'],
  })
  addZoneNpc(detail, actors, 'beekeeper', 7.4, 0.14, 4.2, Math.PI * 0.45, {
    waypoints: [[7.4, 4.2], [7.8, 6.5], [8.8, 2.2], [6.2, 3.2]],
    speed: 1.25,
    waitRange: [2.6, 5.0],
    poses: ['working', 'greet', 'explain'],
  })
  addZoneNpc(detail, actors, 'villager', -5.8, 0.14, -1.8, 0.4, {
    waypoints: [[-5.8, -1.8], [-3.2, -0.8], [-7.5, -2.6], [-4.2, 0.2]],
    speed: 1.2,
    waitRange: [2.5, 4.8],
    poses: ['working', 'laugh', 'greet'],
  })
  addZoneNpc(detail, actors, 'buyer', 2.6, 0.14, 0.4, -0.3, {
    waypoints: [[2.6, 0.4], [4.8, 2.8], [5.8, 7.2], [1.6, 10.6]],
    speed: 1.3,
    waitRange: [2.0, 4.2],
    poses: ['explain', 'greet', 'idle'],
  })
  addZoneAnimal(detail, actors, createCartoonRabbit(0), -9.6, 0.14, 5.2, 0.8, false, {
    waypoints: [[-9.6, 5.2], [-8.8, 3.4], [-10.6, 4.2]],
    speed: 1.15,
    waitRange: [1.2, 2.8],
  })
  addZoneAnimal(detail, actors, createCartoonRabbit(1), -9.0, 0.14, 6.4, -0.5, true, {
    waypoints: [[-9.0, 6.4], [-10.4, 7.8], [-8.6, 8.6]],
    speed: 1.1,
    waitRange: [1.4, 3.2],
  })
  addZoneAnimal(detail, actors, createCartoonRabbit(2), 5.6, 0.14, 8.2, -2.0, false, {
    waypoints: [[5.6, 8.2], [7.2, 9.6], [5.2, 10.2]],
    speed: 1.2,
    waitRange: [1.2, 2.8],
  })
  addZoneAnimal(detail, actors, createCartoonRabbit(4), 6.2, 0.14, 1.2, 1.1, true, {
    waypoints: [[6.2, 1.2], [7.8, 0.6], [6.8, -0.4]],
    speed: 1.15,
    waitRange: [1.4, 3.0],
  })
  addZoneAnimal(detail, actors, createCartoonCat(3), -6.5, 0.14, -3.5, 0.3, false, {
    waypoints: [[-6.5, -3.5], [-4.8, -3.2], [-7.2, -1.8]],
    speed: 0.9,
    waitRange: [2.8, 6.0],
  })
  addZoneAnimal(detail, actors, createCartoonDog(2), 0.2, 0.14, -3.2, 0.6, false, {
    waypoints: [[0.2, -3.2], [1.8, -0.5], [-1.5, -1.2], [3.5, -1.5]],
    speed: 1.35,
    waitRange: [1.8, 3.6],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(4), -1.5, 0.14, -2.8, 1.1, true, {
    waypoints: [[-1.5, -2.8], [-0.4, -4.0], [-2.4, -4.2]],
    speed: 0.78,
    waitRange: [1.3, 3.2],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(5), 0.2, 0.14, -2.2, -0.8, true, {
    waypoints: [[0.2, -2.2], [1.4, -3.6], [-0.6, -2.8]],
    speed: 0.75,
    waitRange: [1.4, 3.4],
  })

  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { size: [8.4, 4.2, 6.4], pos: [6, 2.1, -5] },
    { size: [5, 3.4, 4.2], pos: [-8.5, 1.7, -6.5] },
    { kind: 'cone', size: [4.2, 3.8, 4.2], pos: [10, 4.2, 0] },
    { kind: 'cone', size: [4.2, 3.8, 4.2], pos: [-10.5, 4.2, 1.5] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[1.9, -8.1, 10.1, -1.9], [-11, -8.6, -6, -4.4]],
      circles: [[-10.5, 1.5, 0.6], [10.5, 0, 0.6], [9.5, 9.5, 0.6]],
    }),
    update: makeActorUpdater(actors),
  }
}

/** 4. Gudang & Penggilingan (Barn, Twin Silos & Rice Mill). */
export function createMillZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Mill'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#d4b483')

  // Red warehouse / rice mill barn
  const mill = new THREE.Group()
  mill.position.set(-5.5, 0, -4.5)
  detail.add(mill)
  addCartoonBox(mill, 9.4, 5.2, 7.6, 1, 0.12, solidMat('#c0392b', 0.56), 0, 2.6, 0)
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 10.2, 3), solidMat('#5d6b75', 0.48))
  roof.rotation.z = Math.PI / 2
  roof.rotation.x = Math.PI / 6
  roof.position.set(0, 6.2, 0)
  roof.castShadow = true
  mill.add(roof)
  addCartoonBox(mill, 3.0, 3.4, 0.18, 1, 0.05, solidMat('#fffaf0', 0.54), 0, 1.7, 3.82)
  addCartoonBox(mill, 2.6, 3.1, 0.16, 1, 0.04, solidMat('#7a4b26', 0.6), 0, 1.55, 3.86)

  // Twin galvanized steel silos
  for (const sx of [2.5, 7.2]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 8.6, 18), solidMat('#d8e4ec', 0.38, 0.42))
    cyl.position.set(sx, 4.3, -5.5)
    cyl.castShadow = true
    detail.add(cyl)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2.02, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), solidMat('#3498db', 0.36, 0.3))
    cap.position.set(sx, 8.6, -5.5)
    detail.add(cap)
  }

  // Golden rice drying mats (jemuran padi)
  const matFrame = solidMat('#9c6b3d', 0.64)
  const grainMat = solidMat('#f1c40f', 0.62)
  for (const [mx, mz] of [[-7.2, 5.5], [-1.8, 5.5], [-7.2, 9.8], [-1.8, 9.8]] as const) {
    addCartoonBox(detail, 4.4, 0.16, 3.4, 1, 0.04, matFrame, mx, 0.16, mz, false, true)
    addCartoonBox(detail, 3.9, 0.14, 2.9, 1, 0.04, grainMat, mx, 0.24, mz, false, true)
  }

  // Stacked rice sacks
  const sackMat = solidMat('#d7be8f', 0.72)
  for (const [sx, sy, sz] of [[3.5, 0.45, 2.5], [4.7, 0.45, 2.5], [4.1, 1.05, 2.5]] as const) {
    addCartoonBox(detail, 1.1, 0.65, 0.85, 1, 0.18, sackMat, sx, sy, sz)
  }

  // Delivery pickup truck
  addToyTruck(detail, 8.0, 5.5, -Math.PI * 0.15, '#6d7f58', '#e67e22')

  // Living zone cast: 4 busy mill & logistics workers + roaming dog, cat, goat & chickens
  const actors: ZoneActor[] = []
  addZoneNpc(detail, actors, 'miller', -5.2, 0.14, 1.2, 0.15, {
    waypoints: [[-5.2, 1.2], [-1.8, 2.2], [-4.5, 3.2], [-7.8, 1.8]],
    speed: 1.35,
    waitRange: [2.0, 4.5],
    poses: ['working', 'explain', 'idle'],
  })
  addZoneNpc(detail, actors, 'driver', 5.2, 0.14, 6.2, Math.PI * 0.5, {
    waypoints: [[5.2, 6.2], [4.2, 4.0], [5.8, 2.4], [6.2, 8.2]],
    speed: 1.45,
    waitRange: [2.0, 4.0],
    poses: ['working', 'greet', 'explain'],
  })
  addZoneNpc(detail, actors, 'farmer', -4.2, 0.14, 7.6, 0.8, {
    waypoints: [[-4.2, 7.6], [-1.5, 7.8], [-6.8, 7.8], [-4.5, 11.2]],
    speed: 1.25,
    waitRange: [2.5, 4.8],
    poses: ['working', 'idle'],
  })
  addZoneNpc(detail, actors, 'rice_farmer', 1.5, 0.14, 3.8, -0.6, {
    waypoints: [[1.5, 3.8], [2.4, 1.8], [0.8, 5.2], [2.8, 7.2]],
    speed: 1.3,
    waitRange: [2.2, 4.4],
    poses: ['working', 'laugh', 'greet'],
  })
  addZoneAnimal(detail, actors, createCartoonCat(1), 3.6, 0.14, 3.8, 0.7, false, {
    waypoints: [[3.6, 3.8], [2.0, 2.2], [4.8, 1.5]],
    speed: 0.9,
    waitRange: [2.6, 5.8],
  })
  addZoneAnimal(detail, actors, createCartoonDog(4), 1.8, 0.14, 0.4, -0.3, false, {
    waypoints: [[1.8, 0.4], [-2.5, 0.8], [0.8, -1.8], [4.5, 0.2]],
    speed: 1.45,
    waitRange: [1.6, 3.4],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(6), -10.5, 0.14, 3.2, 1.2, true, {
    waypoints: [[-10.5, 3.2], [-9.6, 5.4], [-11.0, 7.2]],
    speed: 0.8,
    waitRange: [1.2, 3.2],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(7), -9.4, 0.14, 4.0, -0.6, true, {
    waypoints: [[-9.4, 4.0], [-10.8, 2.2], [-9.8, 6.2]],
    speed: 0.76,
    waitRange: [1.4, 3.4],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(8), -10.2, 0.14, 8.8, 0.5, true, {
    waypoints: [[-10.2, 8.8], [-8.8, 11.4], [-11.2, 10.6]],
    speed: 0.78,
    waitRange: [1.2, 3.0],
  })
  addZoneAnimal(detail, actors, createCartoonGoat(3), 10.6, 0.14, -2.5, -1.4, true, {
    waypoints: [[10.6, -2.5], [10.8, 1.2], [9.6, -0.5]],
    speed: 0.7,
    waitRange: [2.5, 5.2],
  })

  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { size: [9.5, 5.6, 7.6], pos: [-5.5, 2.8, -4.5] },
    { kind: 'cyl', size: [4.2, 9.2, 4.2], pos: [2.5, 4.6, -5.5] },
    { kind: 'cyl', size: [4.2, 9.2, 4.2], pos: [7.2, 4.6, -5.5] },
    { size: [2.2, 2.0, 4.4], pos: [8, 1.0, 5.5] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[-10.3, -8.3, -0.7, -0.7], [6.5, 3.2, 9.5, 7.8]],
      circles: [[2.5, -5.5, 2.1], [7.2, -5.5, 2.1]],
    }),
    update: makeActorUpdater(actors),
  }
}

/** 5. Pasar Tani & Distribusi (Farmer's Market & Loading Bay). */
export function createMarketZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Market'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#c7b8a1')

  const addStall = (x: number, z: number, rotY: number, awningColor: string, goodsColor: string) => {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    g.rotation.y = rotY
    detail.add(g)
    const wood = solidMat('#9e6b3d', 0.62)
    addCartoonBox(g, 5.0, 1.15, 2.2, 1, 0.08, wood, 0, 0.58, 0)
    for (const px of [-2.3, 2.3]) {
      for (const pz of [-0.95, 0.95]) {
        addCartoonBox(g, 0.16, 3.1, 0.16, 1, 0.04, wood, px, 1.55, pz)
      }
    }
    const awning = addCartoonBox(g, 5.4, 0.24, 3.2, 1, 0.06, solidMat(awningColor, 0.52), 0, 3.2, 0.15)
    awning.rotation.x = 0.2
    // Stripes
    const stripeMat = solidMat('#fffdf7', 0.56)
    for (const sx of [-1.5, 0, 1.5]) {
      const s = addCartoonBox(g, 0.55, 0.26, 3.24, 1, 0.04, stripeMat, sx, 3.22, 0.15, false, false)
      s.rotation.x = 0.2
    }
    // Produce crates on counter
    for (const cx of [-1.5, 0, 1.5]) {
      addCartoonBox(g, 1.1, 0.42, 0.95, 1, 0.06, solidMat(goodsColor, 0.52), cx, 1.35, 0.1)
    }
  }

  addStall(-6.5, -6.5, 0.35, '#27ae60', '#e74c3c')
  addStall(0.5, -7.8, 0, '#e74c3c', '#f1c40f')
  addStall(7.5, -6.0, -0.35, '#3498db', '#2ecc71')
  addStall(7.8, 2.5, -Math.PI * 0.5, '#e67e22', '#f39c12')

  // Market trees & produce trucks
  const t1 = createTree(0.85, 2)
  t1.position.set(-11, 0, 0)
  detail.add(t1)
  const t2 = createTree(0.85, 5)
  t2.position.set(11.5, 0, -10.5)
  detail.add(t2)

  addToyTruck(detail, -5.5, 7.2, Math.PI * 0.45, '#ecf0f1', '#2ecc71')
  addToyTruck(detail, 4.5, 7.5, -Math.PI * 0.35, '#f1c40f', '#e74c3c')

  // Living zone cast: bustling market (6 NPCs chatting, shopping, loading) + pets & chickens
  const actors: ZoneActor[] = []
  addZoneNpc(detail, actors, 'vendor', 0.4, 0.14, -5.2, 0.05, {
    waypoints: [[0.4, -5.2], [2.0, -5.0], [-1.2, -5.0]],
    speed: 1.0,
    waitRange: [2.8, 5.5],
    poses: ['explain', 'greet', 'laugh'],
  })
  addZoneNpc(detail, actors, 'buyer', -1.8, 0.14, -2.5, 0.85, {
    waypoints: [[-1.8, -2.5], [-5.2, -3.5], [0.4, -3.6], [5.8, -3.2], [4.2, 2.2]],
    speed: 1.35,
    waitRange: [2.0, 4.2],
    poses: ['explain', 'idle', 'laugh'],
  })
  addZoneNpc(detail, actors, 'driver', 1.6, 0.14, 5.2, Math.PI * 0.4, {
    waypoints: [[1.6, 5.2], [-2.2, 5.6], [2.2, 8.8], [5.8, 4.4]],
    speed: 1.5,
    waitRange: [1.8, 3.6],
    poses: ['working', 'greet'],
  })
  addZoneNpc(detail, actors, 'villager', -5.4, 0.14, -3.8, -0.4, {
    waypoints: [[-5.4, -3.8], [-3.8, -2.0], [-6.8, -1.8], [-4.5, 1.5]],
    speed: 1.2,
    waitRange: [2.2, 4.5],
    poses: ['greet', 'explain', 'laugh'],
  })
  addZoneNpc(detail, actors, 'beekeeper', 5.8, 0.14, -3.2, 0.3, {
    waypoints: [[5.8, -3.2], [4.8, 1.6], [5.2, 3.6], [3.5, -1.8]],
    speed: 1.15,
    waitRange: [2.5, 4.8],
    poses: ['explain', 'greet', 'idle'],
  })
  addZoneNpc(detail, actors, 'engineer', -2.8, 0.14, 2.5, -0.8, {
    waypoints: [[-2.8, 2.5], [-0.4, 0.8], [2.2, 0.2], [-1.2, 4.4]],
    speed: 1.3,
    waitRange: [2.2, 4.4],
    poses: ['greet', 'explain', 'laugh'],
  })
  addZoneAnimal(detail, actors, createCartoonDog(8), -9.6, 0.14, 1.8, 0.4, false, {
    waypoints: [[-9.6, 1.8], [-7.5, 3.8], [-9.2, 6.2], [-8.0, 2.0]],
    speed: 1.3,
    waitRange: [1.6, 3.4],
  })
  addZoneAnimal(detail, actors, createCartoonCat(2), 5.0, 0.14, -2.8, -0.9, false, {
    waypoints: [[5.0, -2.8], [3.2, -1.5], [6.2, -1.0]],
    speed: 0.85,
    waitRange: [2.6, 5.5],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(9), -9.2, 0.14, 4.2, 1.5, true, {
    waypoints: [[-9.2, 4.2], [-10.4, 5.6], [-8.2, 5.2]],
    speed: 0.78,
    waitRange: [1.2, 3.0],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(3), 9.6, 0.14, 8.2, -1.2, true, {
    waypoints: [[9.6, 8.2], [8.2, 9.6], [10.8, 9.2]],
    speed: 0.75,
    waitRange: [1.4, 3.4],
  })
  addZoneAnimal(detail, actors, createCartoonRabbit(5), -8.8, 0.14, -1.8, 0.7, true, {
    waypoints: [[-8.8, -1.8], [-10.2, -2.8], [-8.6, -3.6]],
    speed: 1.15,
    waitRange: [1.3, 2.9],
  })

  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { size: [5.4, 3.4, 3.2], pos: [-6.5, 1.7, -6.5] },
    { size: [5.4, 3.4, 3.2], pos: [0.5, 1.7, -7.8] },
    { size: [5.4, 3.4, 3.2], pos: [7.5, 1.7, -6.0] },
    { size: [2.2, 2.0, 4.4], pos: [-5.5, 1.0, 7.2] },
    { size: [2.2, 2.0, 4.4], pos: [4.5, 1.0, 7.5] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[-9.2, -8, -3.8, -5], [-2.2, -9.2, 3.2, -6.4], [4.8, -7.5, 10.2, -4.5], [6.2, -0.2, 9.4, 5.2]],
      circles: [[-11, 0, 0.55], [11.5, -10.5, 0.55]],
    }),
    update: makeActorUpdater(actors),
  }
}

/** 6. Area Irigasi & Sungai (River, Waterwheel, Bridge & Pump House). */
export function createIrrigationZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Irrigation'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#55c768')

  const waterMat = solidMat('#3498db', 0.14, 0.24)
  const wood = solidMat('#8f5d32', 0.62)

  // River / irrigation canal sweeping diagonally across the zone
  const river = new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.12, 6.2), waterMat)
  river.position.set(0, 0.12, 2.0)
  river.rotation.y = 0.25
  detail.add(river)

  // Arched wooden footbridge spanning the canal
  const bridge = new THREE.Group()
  bridge.position.set(0, 0.2, 2.0)
  bridge.rotation.y = 0.25
  detail.add(bridge)
  addCartoonBox(bridge, 3.4, 0.28, 8.0, 1, 0.08, wood, 0, 0.72, 0)
  for (const sx of [-1.55, 1.55]) {
    addCartoonBox(bridge, 0.18, 0.9, 7.6, 1, 0.04, wood, sx, 1.25, 0)
  }

  // Pump house & raised water tank
  const pumpHouse = new THREE.Group()
  pumpHouse.position.set(5.5, 0, -7.2)
  detail.add(pumpHouse)
  addCartoonBox(pumpHouse, 4.6, 3.4, 4.2, 1, 0.08, solidMat('#fff4dc', 0.54), 0, 1.7, 0)
  const pRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.8, 4), solidMat('#d35400', 0.52))
  pRoof.rotation.y = Math.PI / 4
  pRoof.position.set(0, 4.3, 0)
  pRoof.castShadow = true
  pumpHouse.add(pRoof)
  // Blue water tank
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.2, 14), solidMat('#3498db', 0.4, 0.2))
  tank.position.set(4.2, 2.4, 0)
  tank.castShadow = true
  pumpHouse.add(tank)
  addCartoonBox(pumpHouse, 2.0, 1.3, 2.0, 1, 0.08, solidMat('#9aa4ad', 0.54), 4.2, 0.65, 0)

  // Rotating wooden waterwheel beside the river
  const wheel = new THREE.Group()
  wheel.position.set(-7.5, 1.9, 1.8)
  wheel.rotation.y = 0.25
  detail.add(wheel)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.18, 6, 16), wood)
  rim.rotation.y = Math.PI / 2
  rim.castShadow = true
  wheel.add(rim)
  for (let i = 0; i < 8; i++) {
    const paddle = addCartoonBox(wheel, 0.8, 3.8, 0.18, 1, 0.04, wood, 0, 0, 0, false, false)
    paddle.rotation.x = (i * Math.PI) / 4
  }

  // Irrigated rice bed + wooden pier + swimming duck
  addCartoonBox(detail, 5.2, 0.28, 4.0, 1, 0.06, solidMat('#7a5130', 0.72), -6.5, 0.2, -6.5, false, true)
  for (let rx = -8.2; rx <= -4.8; rx += 1.7) {
    for (let rz = -7.6; rz <= -5.4; rz += 1.4) {
      addCartoonBox(detail, 0.45, 0.72, 0.45, 1, 0.1, solidMat('#2ecc71', 0.58), rx, 0.62, rz, false, false)
    }
  }
  addCartoonBox(detail, 2.6, 0.24, 3.6, 1, 0.05, wood, 7.2, 0.42, 4.8)
  // Living zone cast: 4 NPCs inspecting pump/bridge/pier + swimming ducks/geese & grazing animals
  const actors: ZoneActor[] = []
  addZoneNpc(detail, actors, 'engineer', 2.4, 0.14, -4.5, -Math.PI * 0.35, {
    waypoints: [[2.4, -4.5], [1.2, -2.5], [3.5, -3.8], [-2.8, -4.2]],
    speed: 1.35,
    waitRange: [2.2, 4.5],
    poses: ['working', 'explain', 'idle'],
  })
  addZoneNpc(detail, actors, 'rice_farmer', 7.2, 0.54, 4.8, -Math.PI * 0.8, {
    poses: ['working', 'greet', 'explain'],
    waitRange: [3.0, 5.5],
  })
  addZoneNpc(detail, actors, 'miller', -5.2, 0.14, -3.5, 0.5, {
    waypoints: [[-5.2, -3.5], [-8.8, -3.5], [-6.8, -2.5], [-3.8, -3.2]],
    speed: 1.25,
    waitRange: [2.4, 4.6],
    poses: ['working', 'idle'],
  })
  addZoneNpc(detail, actors, 'farmer', 1.2, 0.14, 7.6, -0.2, {
    waypoints: [[1.2, 7.6], [-2.8, 8.2], [4.6, 7.8], [1.5, 9.6]],
    speed: 1.3,
    waitRange: [2.4, 4.8],
    poses: ['greet', 'laugh', 'idle'],
  })
  addZoneAnimal(detail, actors, createCartoonDuck(0), 5.2, 0.04, 1.8, 0.3, false, {
    waypoints: [[5.2, 1.8], [8.8, 0.6], [9.5, -0.8], [3.6, 2.2]],
    speed: 0.9,
    waitRange: [0.3, 1.1],
    bobAmp: 0.035,
    bobSpeed: 3.1,
  })
  addZoneAnimal(detail, actors, createCartoonDuck(1), 3.4, 0.04, 2.8, -1.0, false, {
    waypoints: [[3.4, 2.8], [6.4, 1.2], [2.4, 3.0], [1.0, 1.8]],
    speed: 0.82,
    waitRange: [0.3, 1.0],
    bobAmp: 0.03,
    bobSpeed: 2.9,
  })
  addZoneAnimal(detail, actors, createCartoonDuck(2), -3.8, 0.04, 3.4, 0.9, false, {
    waypoints: [[-3.8, 3.4], [-1.5, 2.8], [-5.2, 3.8], [-6.8, 2.5]],
    speed: 0.85,
    waitRange: [0.2, 1.0],
    bobAmp: 0.03,
    bobSpeed: 3.3,
  })
  addZoneAnimal(detail, actors, createCartoonGoose(0), -2.4, 0.04, 1.5, -0.4, false, {
    waypoints: [[-2.4, 1.5], [-5.8, 2.4], [-4.2, 4.2], [-1.8, 2.8]],
    speed: 0.72,
    waitRange: [0.4, 1.3],
    bobAmp: 0.03,
    bobSpeed: 2.5,
  })
  addZoneAnimal(detail, actors, createCartoonGoose(1), 8.2, 0.04, -0.2, 1.8, false, {
    waypoints: [[8.2, -0.2], [4.8, 0.8], [6.5, 2.4], [9.8, 0.6]],
    speed: 0.75,
    waitRange: [0.3, 1.2],
    bobAmp: 0.03,
    bobSpeed: 2.7,
  })
  addZoneAnimal(detail, actors, createCartoonGoat(2), -8.8, 0.14, -9.5, 0.6, true, {
    waypoints: [[-8.8, -9.5], [-6.2, -10.5], [-10.2, -8.5]],
    speed: 0.68,
    waitRange: [2.4, 5.2],
  })
  addZoneAnimal(detail, actors, createCartoonBuffalo(5), -4.8, 0.14, 9.2, -0.6, true, {
    waypoints: [[-4.8, 9.2], [-2.2, 10.6], [-6.8, 10.2]],
    speed: 0.52,
    waitRange: [3.5, 7.2],
  })
  addZoneAnimal(detail, actors, createCartoonDog(6), 3.6, 0.14, 8.8, -0.4, false, {
    waypoints: [[3.6, 8.8], [6.2, 9.2], [1.2, 9.6]],
    speed: 1.4,
    waitRange: [1.8, 3.6],
  })
  addZoneAnimal(detail, actors, createCartoonChicken(2), -10.2, 0.14, -5.2, 0.8, true, {
    waypoints: [[-10.2, -5.2], [-9.2, -6.8], [-11.0, -6.2]],
    speed: 0.78,
    waitRange: [1.3, 3.2],
  })

  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { size: [4.8, 3.8, 4.2], pos: [5.5, 1.9, -7.2] },
    { kind: 'cyl', size: [2.4, 3.6, 2.4], pos: [9.7, 1.8, -7.2] },
    { kind: 'cyl', size: [3.8, 1.2, 3.8], pos: [-7.5, 1.9, 1.8] },
    { size: [3.6, 1.6, 7.8], pos: [0, 0.8, 2.0] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[3.2, -9.3, 11, -5.0]],
      circles: [[-7.5, 1.8, 2.0], [-4.8, 9.2, 1.1]],
    }),
    update: makeActorUpdater(actors, (delta) => {
      wheel.rotation.x += delta * 1.15
    }),
  }
}

export function createSatelliteZoneEntry(def: WorldZoneDef): ZoneRuntimeEntry | null {
  switch (def.id) {
    case 'terraces': return createTerracesZone(def)
    case 'orchard': return createOrchardZone(def)
    case 'mill': return createMillZone(def)
    case 'market': return createMarketZone(def)
    case 'irrigation': return createIrrigationZone(def)
    default: return null
  }
}
