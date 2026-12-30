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
import { addFakeLampGlow } from '../../assets/core'
import { addGableWall, addPitchedRoof, addWindow, getRoofMaterial, getWoodSidingMaterial } from '../../assets/buildings'
import {
  addCanopyClusters,
  createBushCluster,
  createDenseCornPatch,
  createDenseRicePatch,
  createFlaredTrunk,
  createPalmTree,
  type CropPatchHandle,
} from '../../assets/plants'
import { createDirtTexture, createGrassTextures } from '../../assets/environment'
import { makeFabricMaterial } from '../../assets/humanoid'
import { isActorKnockedDown, type ActorBody, type WorldObstacles } from '../../engine/systems/CollisionSystem'
import { createZoneSilhouette } from './silhouette'
import { createCityZone } from './city'
import { createForestZone } from './forest'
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

function toActorBodies(def: WorldZoneDef, actors: ZoneActor[]): ActorBody[] {
  const [ox, oz] = def.center
  return actors.map((actor) => {
    const isNpc = Boolean(actor.object.userData?.face)
    const isWater = actor.bobAmp > 0
    const isHeavy = /buffalo|cow|horse/i.test(actor.object.name)
    return {
      object: actor.object,
      offsetX: ox,
      offsetZ: oz,
      kind: isNpc ? 'npc' : 'animal',
      radius: isNpc ? 0.45 : isHeavy ? 0.92 : isWater ? 0.36 : 0.42,
      mass: isNpc ? 1.2 : isHeavy ? 3.5 : isWater ? 0.5 : 0.65,
      canHop: !isWater,
      baseY: actor.baseY,
    }
  })
}

function makeActorUpdater(actors: ZoneActor[], extra?: (delta: number) => void): (delta: number) => void {
  return (delta: number) => {
    const dt = Math.min(delta, 0.05)
    extra?.(dt)
    for (const actor of actors) {
      if (isActorKnockedDown(actor.object)) continue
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
        const bump = actor.object.userData.__bumpState as { hopOffset?: number } | undefined
        actor.object.position.y = actor.baseY + (bump?.hopOffset ?? 0)
      }

      const activeGrazing = !moving && actor.grazingWhenPaused
      anim?.update?.(dt, moving, activeGrazing)
    }
  }
}

let cachedOuterGrassMat: THREE.MeshStandardMaterial | null = null

function getOuterGrassMat(): THREE.MeshStandardMaterial {
  if (!cachedOuterGrassMat) {
    const pair = createGrassTextures(9, 9)
    cachedOuterGrassMat = new THREE.MeshStandardMaterial({
      color: '#8ee09a',
      map: pair.map,
      bumpMap: pair.bumpMap,
      bumpScale: 0.02,
      roughness: 0.9,
    })
  }
  return cachedOuterGrassMat
}

function createOrganicShapeGeo(radiusX: number, radiusZ: number, seed: number, depth = 0.08): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const points = 24
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2
    // Asymmetrical multi-lobe natural silhouette (never a rectangle/circle)
    const wobble =
      1 +
      0.16 * Math.sin(a * 2 + seed * 1.7) +
      0.12 * Math.cos(a * 3 - seed * 2.1) +
      0.07 * Math.sin(a * 5 + seed * 0.9)
    const x = Math.cos(a) * radiusX * wobble
    const y = Math.sin(a) * radiusZ * wobble
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  // Normalize UVs to world-meter scale so grass/dirt textures tile evenly
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.09, pos.getZ(i) * 0.09)
  }
  uv.needsUpdate = true
  return geo
}

function addPad(parent: THREE.Object3D, _w: number, _d: number, color: string, kind: 'grass' | 'dirt' = 'grass', seed = 1): void {
  // Organic asymmetrical outer meadow matching farmstead exploration scale
  const outer = new THREE.Mesh(createOrganicShapeGeo(30, 27, seed, 0.07), getOuterGrassMat())
  outer.position.set(0, 0, 0)
  outer.receiveShadow = true
  parent.add(outer)

  // Asymmetrical inner ground clearing tailored per zone
  const mat = kind === 'grass'
    ? new THREE.MeshStandardMaterial({
        color,
        map: createGrassTextures(2, 2).map,
        bumpMap: createGrassTextures(2, 2).bumpMap,
        bumpScale: 0.025,
        roughness: 0.88,
      })
    : new THREE.MeshStandardMaterial({
        color,
        map: createDirtTexture(2, 2),
        roughness: 0.9,
      })
  const pad = new THREE.Mesh(createOrganicShapeGeo(17.5, 15.8, seed + 4.3, 0.09), mat)
  pad.position.set(0, 0.03, 0)
  pad.receiveShadow = true
  parent.add(pad)
}

function addWoodenCart(parent: THREE.Object3D, x: number, z: number, rotY = 0, cargoColor = '#f1c40f'): void {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = rotY
  parent.add(g)
  const wood = solidMat('#9c6b3d', 0.72)
  const darkWood = solidMat('#5d3a1f', 0.76)
  const wheelMat = solidMat('#3a2c22', 0.74)
  addCartoonBox(g, 1.5, 0.14, 2.2, 1, 0.03, wood, 0, 0.56, 0)
  for (const sx of [-0.72, 0.72]) {
    addCartoonBox(g, 0.1, 0.42, 2.2, 1, 0.02, wood, sx, 0.8, 0)
  }
  addCartoonBox(g, 1.5, 0.42, 0.1, 1, 0.02, wood, 0, 0.8, -1.06)
  addCartoonBox(g, 1.15, 0.42, 1.45, 1, 0.1, solidMat(cargoColor, 0.68), 0, 0.86, -0.1)
  // Front pull handles
  for (const sx of [-0.48, 0.48]) {
    addCartoonBox(g, 0.08, 0.08, 1.1, 1, 0.02, darkWood, sx, 0.58, 1.55)
  }
  for (const sx of [-0.82, 0.82]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12), wheelMat)
    w.rotation.z = Math.PI / 2
    w.position.set(sx, 0.42, 0.15)
    w.castShadow = true
    g.add(w)
  }
}

function addWoodenBench(parent: THREE.Object3D, x: number, z: number, rotY = 0): void {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = rotY
  parent.add(g)
  const wood = solidMat('#a97343', 0.7)
  const darkWood = solidMat('#694526', 0.76)
  addCartoonBox(g, 1.9, 0.1, 0.58, 1, 0.02, wood, 0, 0.48, 0)
  addCartoonBox(g, 1.9, 0.46, 0.08, 1, 0.02, wood, 0, 0.78, -0.25)
  for (const lx of [-0.75, 0.75]) {
    addCartoonBox(g, 0.12, 0.48, 0.48, 1, 0.02, darkWood, lx, 0.24, 0)
  }
}

function addBarrelCluster(parent: THREE.Object3D, x: number, z: number): void {
  const wood = solidMat('#8f5d32', 0.72)
  const hoop = solidMat('#3e464d', 0.45, 0.45)
  for (const [ox, oz] of [[0, 0], [0.72, 0.22], [0.22, -0.68]] as const) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.88, 10), wood)
    barrel.position.set(x + ox, 0.44, z + oz)
    barrel.castShadow = true
    parent.add(barrel)
    for (const hy of [0.2, 0.68]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 5, 10), hoop)
      band.rotation.x = Math.PI / 2
      band.position.set(x + ox, hy, z + oz)
      parent.add(band)
    }
  }
}

function addWoodenBoat(parent: THREE.Object3D, x: number, y: number, z: number, rotY = 0): void {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = rotY
  parent.add(g)
  const hull = solidMat('#8d5524', 0.7)
  const seat = solidMat('#c48a4f', 0.74)
  addCartoonBox(g, 1.35, 0.38, 3.2, 1, 0.12, hull, 0, 0.18, 0)
  for (const sx of [-0.62, 0.62]) {
    addCartoonBox(g, 0.12, 0.48, 3.1, 1, 0.04, hull, sx, 0.36, 0)
  }
  addCartoonBox(g, 1.24, 0.1, 0.34, 1, 0.02, seat, 0, 0.42, 0)
  addCartoonBox(g, 1.24, 0.1, 0.34, 1, 0.02, seat, 0, 0.42, -0.95)
}

function addOuterPerimeterDecor(
  parent: THREE.Object3D,
  style: 'palm' | 'fruit' | 'broadleaf',
  seed: number,
): Array<[number, number, number]> {
  const treeColliders: Array<[number, number, number]> = []
  // Trees placed STRICTLY along the outer rim following the organic boundary
  const count = 14
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seed * 0.25
    const wobble =
      1 +
      0.16 * Math.sin(a * 2 + seed * 1.7) +
      0.12 * Math.cos(a * 3 - seed * 2.1) +
      0.07 * Math.sin(a * 5 + seed * 0.9)
    const jx = Math.cos(a) * 26.8 * wobble
    const jz = Math.sin(a) * 24.0 * wobble
    if (style === 'palm' && i % 2 === 0) {
      addPalmTree(parent, jx, jz, 4.9 + (i % 3) * 0.6)
    } else if (style === 'fruit') {
      const fruitCol = i % 3 === 0 ? '#e74c3c' : i % 3 === 1 ? '#f39c12' : '#f1c40f'
      addBroadleafTree(parent, jx, jz, 0.94 + (i % 3) * 0.14, fruitCol)
    } else {
      addBroadleafTree(parent, jx, jz, 0.96 + (i % 3) * 0.16)
    }
    treeColliders.push([jx, jz, 0.58])

    if (i % 2 === 1) {
      addBushCluster(parent, jx * 0.92, jz * 0.92, 0.95 + (i % 2) * 0.18)
    }
    if (i % 3 === 0) {
      addRockCluster(parent, jx * 0.94, jz * 0.94 + 1.1, 0.85 + (i % 3) * 0.16)
    }
  }
  return treeColliders
}

function addFenceRun(parent: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, posts = 4, color = '#8d623b'): void {
  const wood = solidMat(color, 0.72)
  const dx = x1 - x0
  const dz = z1 - z0
  const len = Math.hypot(dx, dz)
  const yaw = Math.atan2(dx, dz)
  for (let i = 0; i <= posts; i++) {
    const t = i / posts
    addCartoonBox(parent, 0.16, 1.05, 0.16, 1, 0.03, wood, x0 + dx * t, 0.6, z0 + dz * t)
  }
  for (const ry of [0.42, 0.82]) {
    const rail = addCartoonBox(parent, 0.1, 0.1, len, 1, 0.02, wood, (x0 + x1) * 0.5, ry, (z0 + z1) * 0.5)
    rail.rotation.y = yaw
  }
}

function addRockCluster(parent: THREE.Object3D, x: number, z: number, scale = 1): void {
  const rockMat = solidMat('#7c8791', 0.84)
  const darkRock = solidMat('#5f6973', 0.88)
  const r1 = addCartoonBox(parent, 0.9 * scale, 0.52 * scale, 0.78 * scale, 2, 0.2 * scale, rockMat, x, 0.26 * scale, z)
  r1.rotation.y = 0.4
  const r2 = addCartoonBox(parent, 0.55 * scale, 0.36 * scale, 0.52 * scale, 2, 0.14 * scale, darkRock, x + 0.48 * scale, 0.18 * scale, z + 0.3 * scale)
  r2.rotation.y = -0.6
}

function addBushCluster(parent: THREE.Object3D, x: number, z: number, scale = 1, color = '#2f9e52'): void {
  const bush = createBushCluster(scale, color)
  bush.position.set(x, 0, z)
  parent.add(bush)
}

function addLanternPost(parent: THREE.Object3D, x: number, z: number): void {
  const wood = solidMat('#5b3a24', 0.72)
  const bulb = new THREE.MeshStandardMaterial({ color: '#ffe599', emissive: '#f5b041', emissiveIntensity: 0.7, roughness: 0.3 })
  addCartoonBox(parent, 0.16, 2.7, 0.16, 1, 0.03, wood, x, 1.4, z)
  addCartoonBox(parent, 0.65, 0.12, 0.14, 1, 0.03, wood, x + 0.28, 2.65, z)
  addCartoonBox(parent, 0.28, 0.32, 0.28, 1, 0.08, bulb, x + 0.52, 2.42, z, false, false)
  addFakeLampGlow(parent, x + 0.52, 2.42, z, {
    groundY: 0.04,
    poolRadius: 4.2,
    haloScale: 1.75,
    visible: false,
  })
}

function addBroadleafTree(parent: THREE.Object3D, x: number, z: number, scale = 1, fruitColor?: string): void {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.scale.setScalar(scale)
  parent.add(g)
  const bark = solidMat('#6d4c34', 0.84)
  g.add(createFlaredTrunk(2.7, 0.19, 0.34, bark))
  const leafDark = solidMat('#2b8a47', 0.74)
  const leafLight = solidMat('#42b35d', 0.72)
  addCanopyClusters(g, [
    { pos: [0, 3.6, 0], scale: [1.45, 1.15, 1.35], matIndex: 0 },
    { pos: [-0.95, 3.15, 0.55], scale: [0.95, 0.82, 0.92], matIndex: 1 },
    { pos: [0.95, 3.2, -0.45], scale: [1.0, 0.85, 0.95], matIndex: 1 },
    { pos: [0.15, 4.35, -0.15], scale: [0.92, 0.78, 0.88], matIndex: 1 },
    { pos: [-0.4, 3.0, -0.85], scale: [0.82, 0.7, 0.8], matIndex: 0 },
  ], [leafDark, leafLight])
  if (fruitColor) {
    const fm = solidMat(fruitColor, 0.42)
    for (const [fx, fy, fz] of [[-0.95, 3.3, 0.85], [0.88, 3.55, 0.55], [0.15, 4.2, 0.65], [-0.25, 3.7, -0.95]] as const) {
      addCartoonBox(g, 0.28, 0.28, 0.28, 2, 0.12, fm, fx, fy, fz, false, false)
    }
  }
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
  const palm = createPalmTree(height)
  palm.position.set(x, 0, z)
  parent.add(palm)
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

  addPad(detail, 28, 28, '#95e29e', 'grass', 1)

  const waterMat = solidMat('#3db2ea', 0.16, 0.2)
  const bundMat = solidMat('#82c85b', 0.68)
  const cropPatches: CropPatchHandle[] = []

  // 3 stepped rice terraces flowing down toward +Z with dense instanced rice blades & panicles
  for (let i = 0; i < 3; i++) {
    const y = (2 - i) * 0.75 + 0.35
    const z = -6.5 + i * 6.5
    const w = 19 - i * 1.5
    addCartoonBox(detail, w, y, 6.2, 1, 0.14, bundMat, 0, y * 0.5, z, false, true)
    const water = new THREE.Mesh(new THREE.BoxGeometry(w - 1.4, 0.1, 4.8), waterMat)
    water.position.set(0, y + 0.02, z)
    detail.add(water)
    const initialGrowth = i === 0 ? 1.0 : i === 1 ? 0.72 : 0.45
    const ricePatch = createDenseRicePatch(0, z, w - 1.8, 4.4, y + 0.06, initialGrowth, 10 + i * 7, 75)
    detail.add(ricePatch.group)
    cropPatches.push(ricePatch)
    if (i < 2) {
      // Cascading water spill connecting terraces
      const spill = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.5), waterMat)
      spill.position.set(0, y - 0.35, z + 3.2)
      detail.add(spill)
    }
  }

  // Wooden bamboo Gubuk / Saung hut with woven straw roof, railing, ladder & warm lantern
  const gubuk = new THREE.Group()
  gubuk.position.set(-10, 0.1, -6.5)
  detail.add(gubuk)
  const wood = solidMat('#9c6b3d', 0.72)
  const bamboo = solidMat('#c9a459', 0.68)
  const thatchMat = makeFabricMaterial('straw', '#cfa14b')
  for (const [px, pz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) {
    addCartoonBox(gubuk, 0.24, 3.1, 0.24, 1, 0.05, wood, px, 1.55, pz)
  }
  // Raised deck platform & railing
  addCartoonBox(gubuk, 3.9, 0.26, 3.9, 1, 0.05, bamboo, 0, 1.0, 0)
  for (const rx of [-1.6, 1.6]) {
    addCartoonBox(gubuk, 0.1, 0.1, 3.3, 1, 0.02, bamboo, rx, 1.65, 0)
  }
  addCartoonBox(gubuk, 3.3, 0.1, 0.1, 1, 0.02, bamboo, 0, 1.65, -1.6)
  // Front wooden ladder
  for (const lx of [-0.45, 0.45]) {
    const rail = addCartoonBox(gubuk, 0.1, 1.25, 0.1, 1, 0.02, wood, lx, 0.56, 2.05)
    rail.rotation.x = -0.35
  }
  for (const ly of [0.3, 0.6, 0.88]) {
    addCartoonBox(gubuk, 0.9, 0.08, 0.1, 1, 0.02, bamboo, 0, ly, 2.15 - ly * 0.25)
  }
  // Woven pyramidal straw roof with overhang & ridge cap
  const thatch = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.1, 4), thatchMat)
  thatch.rotation.y = Math.PI / 4
  thatch.position.set(0, 3.9, 0)
  thatch.castShadow = true
  gubuk.add(thatch)
  addCartoonBox(gubuk, 0.42, 0.3, 0.42, 1, 0.08, wood, 0, 4.95, 0)

  // Scarecrow & bamboo water spouts + natural rocks/bushes
  addCartoonBox(detail, 0.16, 2.4, 0.16, 1, 0.04, wood, 0, 2.9, -6.5)
  addCartoonBox(detail, 1.6, 0.16, 0.16, 1, 0.04, wood, 0, 3.4, -6.5)
  addCartoonBox(detail, 0.72, 0.85, 0.45, 1, 0.08, solidMat('#e67e22', 0.56), 0, 3.3, -6.5)
  addCartoonBox(detail, 0.52, 0.52, 0.52, 1, 0.12, solidMat('#f1c40f', 0.56), 0, 4.0, -6.5)

  addPalmTree(detail, -11.5, 5.5, 5.4)
  addPalmTree(detail, 11.2, -7.2, 5.8)
  addPalmTree(detail, 11.5, 4.8, 4.8)
  addBushCluster(detail, -10.8, 2.2, 1.0)
  addBushCluster(detail, 10.6, -2.5, 0.9)
  addRockCluster(detail, -8.5, 11.2, 0.95)
  addRockCluster(detail, 9.2, 10.4, 0.85)
  addLanternPost(detail, -6.5, -5.0)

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

  // Expanded side plots: dense green/ripe rice paddies on the east + dense ripe corn field on the west
  const sideConfigs: Array<{ px: number; pz: number; pw: number; pd: number; kind: 'rice' | 'corn'; growth: number; seed: number }> = [
    { px: 15.8, pz: -4.5, pw: 8.2, pd: 6.2, kind: 'rice', growth: 0.78, seed: 31 },
    { px: 16.2, pz: 3.4, pw: 7.6, pd: 5.6, kind: 'rice', growth: 1.0, seed: 47 },
    { px: -16.4, pz: 1.8, pw: 7.2, pd: 7.0, kind: 'corn', growth: 1.0, seed: 63 },
  ]
  const soilMat = solidMat('#7c5a3a', 0.92)
  for (const cfg of sideConfigs) {
    addCartoonBox(detail, cfg.pw, 0.42, cfg.pd, 1, 0.1, bundMat, cfg.px, 0.21, cfg.pz, false, true)
    const bedTop = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.pw - 1.1, 0.08, cfg.pd - 1.1),
      cfg.kind === 'rice' ? waterMat : soilMat,
    )
    bedTop.position.set(cfg.px, 0.44, cfg.pz)
    detail.add(bedTop)
    const patch = cfg.kind === 'rice'
      ? createDenseRicePatch(cfg.px, cfg.pz, cfg.pw - 1.5, cfg.pd - 1.5, 0.46, cfg.growth, cfg.seed, 75)
      : createDenseCornPatch(cfg.px, cfg.pz, cfg.pw - 1.5, cfg.pd - 1.5, 0.46, cfg.growth, cfg.seed, 85)
    detail.add(patch.group)
    cropPatches.push(patch)
  }
  detail.userData.cropPatches = cropPatches
  let cropClock = 0
  addWoodenCart(detail, -14.2, -10.5, 0.5, '#f1c40f')
  addWoodenBench(detail, -6.2, -11.4, 0)
  addCartoonBox(detail, 1.5, 0.8, 0.95, 1, 0.14, solidMat('#e6be4c', 0.84), -14.6, 0.42, -5.6)
  addCartoonBox(detail, 1.4, 0.75, 0.88, 1, 0.14, solidMat('#e6be4c', 0.84), -14.4, 1.14, -5.4)

  const outerCircles = addOuterPerimeterDecor(detail, 'palm', 1)
  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [
        [-12.0, -8.5, -8.0, -4.5], // Gubuk platform & pillars
        [-9.5, -9.6, 9.5, -3.4],   // Upper rice terrace (i=0, w=19, z=-6.5, d=6.2)
        [-8.75, -3.1, 8.75, 3.1],  // Middle rice terrace (i=1, w=17.5, z=0, d=6.2)
        [-8.0, 3.4, 8.0, 9.6],     // Lower rice terrace (i=2, w=16, z=6.5, d=6.2)
        [11.7, -7.6, 19.9, -1.4],  // East upper side rice plot
        [12.4, 0.6, 20.0, 6.2],    // East lower side rice plot
        [-20.0, -1.7, -12.8, 5.3], // West side rice plot
      ],
      circles: [
        [6.5, 9.2, 1.1],
        [-7.2, 9.8, 1.1],
        [-11.5, 5.5, 0.55],        // Palm tree
        [11.2, -7.2, 0.55],        // Palm tree
        [11.5, 4.8, 0.55],         // Palm tree
        [-6.5, -5.0, 0.35],        // Lantern post
        ...outerCircles,
      ],
    }),
    actors: toActorBodies(def, actors),
    update: makeActorUpdater(actors, (dt) => {
      cropClock += dt
      for (const patch of cropPatches) {
        patch.update(dt, cropClock)
      }
    }),
  }
}

/** 3. Kebun Sayur & Buah (Vegetable & Fruit Orchards). */
export function createOrchardZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Orchard'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#95e29e', 'grass', 2)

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

  // Wooden garden shed with textured wood siding, gable roof & shuttered window
  const shed = new THREE.Group()
  shed.position.set(-8.5, 0, -6.5)
  detail.add(shed)
  const shedWood = getWoodSidingMaterial(0xc07e44, 2, 1, true)
  const shedTrim = solidMat('#f2ece0', 0.72)
  const shedRoofMat = getRoofMaterial('shingle', 0x8d4f28, 3, 2)
  addCartoonBox(shed, 4.8, 3.0, 4.0, 1, 0.06, shedWood, 0, 1.5, 0)
  addGableWall(shed, [[-2.4, 0], [2.4, 0], [0, 1.35]], 4.0, 3.0, shedWood)
  addPitchedRoof(shed, {
    halfSpan: 2.4,
    rise: 1.35,
    depth: 4.0,
    yBase: 3.0,
    overhangX: 0.35,
    overhangZ: 0.42,
    roofMat: shedRoofMat,
    fasciaMat: shedTrim,
    ridgeMat: solidMat('#5e3319', 0.72),
  })
  addCartoonBox(shed, 1.32, 2.05, 0.14, 1, 0.04, solidMat('#6f4321', 0.68), 0, 1.05, 2.02)
  addWindow(shed, 0.95, 0.9, [2.43, 1.75, 0], Math.PI / 2, 0xf2ece0, 0x3b6e4c)
  addWindow(shed, 0.95, 0.9, [-2.43, 1.75, 0], -Math.PI / 2, 0xf2ece0, 0x3b6e4c)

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

  // Fruit trees upgraded with flared trunks, multi-cluster canopies & visible fruit
  addBroadleafTree(detail, -10.5, 1.5, 1.0, '#e74c3c')
  addBroadleafTree(detail, 10.5, 0, 1.05, '#f39c12')
  addBroadleafTree(detail, 9.5, 9.5, 0.95, '#e74c3c')
  addFenceRun(detail, -12, 11.5, -3.5, 11.5, 4)
  addFenceRun(detail, 4.5, 11.5, 12, 11.5, 4)
  addBushCluster(detail, -10.8, 8.2, 0.95)
  addBushCluster(detail, 11.2, 5.2, 0.85)
  addRockCluster(detail, -4.5, -8.5, 0.8)
  addLanternPost(detail, -4.2, -3.2)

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

  // Expanded orchard plots (extra veggie beds, beehives, harvest cart, crates & bench)
  for (const [bx, bz, cColor] of [
    [-15.2, -1.2, '#e74c3c'], // tomatoes
    [-15.2, 4.4, '#27ae60'],  // lettuce
    [15.4, -2.5, '#f1c40f'],  // sunflowers
    [15.4, 3.8, '#e84393'],   // strawberries
  ] as const) {
    addCartoonBox(detail, 5.2, 0.5, 3.4, 1, 0.08, bedWood, bx, 0.25, bz)
    addCartoonBox(detail, 4.7, 0.2, 2.9, 1, 0.04, soilMat, bx, 0.46, bz, false, true)
    const cMat = solidMat(cColor, 0.55)
    for (const cx of [-1.4, 0, 1.4]) {
      for (const cz of [-0.7, 0.7]) {
        addCartoonBox(detail, 0.46, 0.52, 0.46, 2, 0.14, cMat, bx + cx, 0.74, bz + cz)
      }
    }
  }
  addWoodenCart(detail, -12.6, -11.2, 0.8, '#e67e22')
  addBarrelCluster(detail, 13.8, 9.6)
  addWoodenBench(detail, 1.8, -11.8, 0)
  addCartoonBox(detail, 1.4, 1.5, 1.2, 1, 0.08, hiveMat, 12.2, 0.9, 4.5)
  addCartoonBox(detail, 1.58, 0.22, 1.38, 1, 0.05, solidMat('#b9770e', 0.56), 12.2, 1.72, 4.5)

  const outerCircles = addOuterPerimeterDecor(detail, 'fruit', 2)
  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[1.9, -8.1, 10.1, -1.9], [-11, -8.6, -6, -4.4]],
      circles: [[-10.5, 1.5, 0.6], [10.5, 0, 0.6], [9.5, 9.5, 0.6], ...outerCircles],
    }),
    actors: toActorBodies(def, actors),
    update: makeActorUpdater(actors),
  }
}

/** 4. Gudang & Penggilingan (Barn, Twin Silos & Rice Mill). */
export function createMillZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Mill'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#e3cfa6', 'dirt', 3)

  // Red warehouse / rice mill barn with wood siding, gable wall, metal roof & barn windows
  const mill = new THREE.Group()
  mill.position.set(-5.5, 0, -4.5)
  detail.add(mill)
  const millWall = getWoodSidingMaterial(0xb9382c, 3, 2, true)
  const millTrim = solidMat('#f5efe6', 0.68)
  const millRoof = getRoofMaterial('metal', 0x4e5c68, 4, 2)
  addCartoonBox(mill, 9.4, 5.0, 7.6, 1, 0.08, millWall, 0, 2.5, 0)
  addGableWall(mill, [[-4.7, 0], [4.7, 0], [0, 2.35]], 7.6, 5.0, millWall)
  addPitchedRoof(mill, {
    halfSpan: 4.7,
    rise: 2.35,
    depth: 7.6,
    yBase: 5.0,
    overhangX: 0.45,
    overhangZ: 0.52,
    roofMat: millRoof,
    fasciaMat: millTrim,
    ridgeMat: solidMat('#36414a', 0.62),
  })
  addCartoonBox(mill, 3.2, 3.5, 0.18, 1, 0.05, millTrim, 0, 1.75, 3.82)
  addCartoonBox(mill, 2.75, 3.2, 0.16, 1, 0.04, solidMat('#6f4321', 0.68), 0, 1.6, 3.88)
  for (const rz of [0.65, -0.65]) {
    const brace = addCartoonBox(mill, 0.14, 3.3, 0.06, 1, 0.02, millTrim, 0, 1.6, 3.98)
    brace.rotation.z = rz
  }
  addWindow(mill, 1.35, 1.15, [-2.9, 3.1, 3.84], 0, 0xf5efe6)
  addWindow(mill, 1.35, 1.15, [2.9, 3.1, 3.84], 0, 0xf5efe6)
  addWindow(mill, 1.35, 1.15, [4.74, 3.1, 0], Math.PI / 2, 0xf5efe6)

  // Twin galvanized steel silos with seam rings & side ladder
  const ringMat = solidMat('#9aaab8', 0.45, 0.55)
  for (const sx of [2.5, 7.2]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 8.6, 18), solidMat('#d8e4ec', 0.38, 0.42))
    cyl.position.set(sx, 4.3, -5.5)
    cyl.castShadow = true
    detail.add(cyl)
    for (const ry of [2.0, 4.2, 6.4, 8.3]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.06, 6, 18), ringMat)
      band.rotation.x = Math.PI / 2
      band.position.set(sx, ry, -5.5)
      detail.add(band)
    }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2.02, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), solidMat('#2e86c1', 0.36, 0.3))
    cap.position.set(sx, 8.6, -5.5)
    detail.add(cap)
    // Vertical service ladder rail
    addCartoonBox(detail, 0.38, 8.4, 0.12, 1, 0.02, ringMat, sx - 0.1, 4.2, -3.45, false, false)
  }
  addLanternPost(detail, -10.8, 1.5)
  addFenceRun(detail, -12, -11, 11.5, -11, 6, '#7a5838')
  addRockCluster(detail, 11.0, -2.8, 0.9)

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

  // Expanded mill yard: extra rice drying mats, cargo cart, stacked barrels & grain sacks
  for (const [mx, mz] of [[-15.2, 4.2], [-15.2, 9.2], [14.8, -2.5]] as const) {
    addCartoonBox(detail, 4.4, 0.16, 3.4, 1, 0.04, matFrame, mx, 0.16, mz, false, true)
    addCartoonBox(detail, 3.9, 0.14, 2.9, 1, 0.04, grainMat, mx, 0.24, mz, false, true)
  }
  addWoodenCart(detail, 13.2, 6.4, -0.6, '#d7be8f')
  addBarrelCluster(detail, -12.6, -5.8)
  addWoodenBench(detail, 1.8, 11.4, Math.PI)
  addToyTruck(detail, 13.8, -8.2, Math.PI * 0.48, '#2e86c1', '#f1c40f')

  const outerCircles = addOuterPerimeterDecor(detail, 'broadleaf', 3)
  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[-10.3, -8.3, -0.7, -0.7], [6.5, 3.2, 9.5, 7.8]],
      circles: [[2.5, -5.5, 2.1], [7.2, -5.5, 2.1], ...outerCircles],
    }),
    actors: toActorBodies(def, actors),
    update: makeActorUpdater(actors),
  }
}

/** 5. Pasar Tani & Distribusi (Farmer's Market & Loading Bay). */
export function createMarketZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Market'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#ddd0bc', 'dirt', 4)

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

  // Market shade trees upgraded with flared trunks, planters & warm street lanterns
  addBroadleafTree(detail, -11, 0, 0.92)
  addBroadleafTree(detail, 11.5, -10.5, 0.95)
  addLanternPost(detail, -3.2, -3.2)
  addLanternPost(detail, 4.2, -3.2)
  addBushCluster(detail, -10.6, 8.5, 0.9, '#2e9e54')
  addBushCluster(detail, 10.6, 8.5, 0.85, '#3aa85e')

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

  // Expanded market plaza: extra wing stalls, outdoor café tables, benches & produce carts
  addStall(-14.2, -1.5, Math.PI * 0.5, '#9b59b6', '#f1c40f')
  addStall(14.5, -5.0, -Math.PI * 0.5, '#1abc9c', '#e74c3c')
  addWoodenBench(detail, -10.8, 9.2, 0.2)
  addWoodenBench(detail, 10.6, 8.8, -0.25)
  addWoodenCart(detail, -14.0, 6.4, 0.4, '#2ecc71')
  addBarrelCluster(detail, 13.8, 3.2)

  const outerCircles = addOuterPerimeterDecor(detail, 'broadleaf', 4)
  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[-9.2, -8, -3.8, -5], [-2.2, -9.2, 3.2, -6.4], [4.8, -7.5, 10.2, -4.5], [6.2, -0.2, 9.4, 5.2]],
      circles: [[-11, 0, 0.55], [11.5, -10.5, 0.55], ...outerCircles],
    }),
    actors: toActorBodies(def, actors),
    update: makeActorUpdater(actors),
  }
}

/** 6. Area Irigasi & Sungai (River, Waterwheel, Bridge & Pump House). */
export function createIrrigationZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_Irrigation'
  detail.position.set(def.center[0], 0, def.center[1])

  addPad(detail, 28, 28, '#95e29e', 'grass', 5)

  const waterMat = solidMat('#3498db', 0.14, 0.24)
  const wood = solidMat('#8f5d32', 0.62)

  // River / irrigation canal sweeping diagonally across the zone
  const river = new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.12, 6.2), waterMat)
  river.position.set(0, 0.12, 2.0)
  river.rotation.y = 0.25
  detail.add(river)

  // Arched wooden footbridge with deck planks, vertical posts & side rails
  const bridge = new THREE.Group()
  bridge.position.set(0, 0.2, 2.0)
  bridge.rotation.y = 0.25
  detail.add(bridge)
  for (let pz = -3.6; pz <= 3.61; pz += 0.6) {
    addCartoonBox(bridge, 3.4, 0.18, 0.5, 1, 0.04, wood, 0, 0.72 + Math.cos(pz * 0.35) * 0.12, pz)
  }
  for (const sx of [-1.55, 1.55]) {
    addCartoonBox(bridge, 0.16, 0.14, 7.6, 1, 0.04, wood, sx, 1.38, 0)
    for (const pz of [-3.4, -1.7, 0, 1.7, 3.4]) {
      addCartoonBox(bridge, 0.16, 0.85, 0.16, 1, 0.03, wood, sx, 1.02, pz)
    }
  }

  // Pump house with textured plaster/wood trim, terracotta shingle roof, shuttered windows & water pipe
  const pumpHouse = new THREE.Group()
  pumpHouse.position.set(5.5, 0, -7.2)
  detail.add(pumpHouse)
  const plaster = solidMat('#f3e8d0', 0.78)
  const pRoofMat = getRoofMaterial('shingle', 0xc95224, 3, 2)
  addCartoonBox(pumpHouse, 4.6, 3.2, 4.2, 1, 0.06, plaster, 0, 1.6, 0)
  addGableWall(pumpHouse, [[-2.3, 0], [2.3, 0], [0, 1.45]], 4.2, 3.2, plaster)
  addPitchedRoof(pumpHouse, {
    halfSpan: 2.3,
    rise: 1.45,
    depth: 4.2,
    yBase: 3.2,
    overhangX: 0.38,
    overhangZ: 0.42,
    roofMat: pRoofMat,
    fasciaMat: solidMat('#f5efe6', 0.7),
    ridgeMat: solidMat('#8c3818', 0.7),
  })
  addCartoonBox(pumpHouse, 1.25, 2.0, 0.14, 1, 0.04, solidMat('#6f4321', 0.68), 0, 1.02, 2.12)
  addWindow(pumpHouse, 0.92, 0.86, [-1.45, 1.85, 2.13], 0, 0xf5efe6, 0x2e86c1)
  addWindow(pumpHouse, 0.92, 0.86, [2.33, 1.85, 0], Math.PI / 2, 0xf5efe6, 0x2e86c1)
  // Blue water tank + steel stand + pipe
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.2, 16), solidMat('#2e86c1', 0.38, 0.28))
  tank.position.set(4.2, 2.4, 0)
  tank.castShadow = true
  pumpHouse.add(tank)
  addCartoonBox(pumpHouse, 2.0, 1.3, 2.0, 1, 0.08, solidMat('#8f9aa5', 0.58), 4.2, 0.65, 0)
  addCartoonBox(pumpHouse, 1.9, 0.22, 0.22, 1, 0.06, solidMat('#6d7c8a', 0.44, 0.5), 3.1, 1.8, 0)

  // Riverbank rocks, bushes & curved palms
  addRockCluster(detail, -10.5, 4.2, 1.0)
  addRockCluster(detail, 10.6, 2.8, 0.9)
  addBushCluster(detail, -10.2, -2.5, 0.95)
  addBushCluster(detail, 10.2, -3.5, 0.85)
  addPalmTree(detail, -11.2, 7.8, 5.2)
  addBroadleafTree(detail, 11.2, 8.2, 0.88)
  addLanternPost(detail, -2.6, -2.8)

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

  // Expanded irrigation area: west wooden dock, moored rowboat, extra rice plot & water barrels
  addCartoonBox(detail, 3.2, 0.24, 4.2, 1, 0.05, wood, -13.2, 0.42, 4.8)
  addWoodenBoat(detail, -10.2, 0.14, 3.2, 0.28)
  addWoodenBench(detail, 3.2, 8.8, Math.PI * 0.9)
  addBarrelCluster(detail, 11.8, -5.6)
  addWoodenCart(detail, -12.6, -6.2, 0.45, '#2ecc71')
  addCartoonBox(detail, 6.2, 0.28, 4.2, 1, 0.06, solidMat('#7a5130', 0.72), 14.2, 0.2, 7.6, false, true)
  for (let rx = 12.2; rx <= 16.2; rx += 2.0) {
    for (let rz = 6.4; rz <= 8.8; rz += 1.6) {
      addCartoonBox(detail, 0.45, 0.72, 0.45, 1, 0.1, solidMat('#2ecc71', 0.58), rx, 0.62, rz, false, false)
    }
  }

  const outerCircles = addOuterPerimeterDecor(detail, 'palm', 5)
  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: offsetObstacles(def.center, {
      boxes: [[3.2, -9.3, 11, -5.0]],
      circles: [[-7.5, 1.8, 2.0], [-4.8, 9.2, 1.1], ...outerCircles],
    }),
    actors: toActorBodies(def, actors),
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
    case 'city': return createCityZone(def)
    case 'forest': return createForestZone(def)
    default: return null
  }
}
