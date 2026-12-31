import * as THREE from 'three'
import type { CartoonAnimalRig } from '../../assets/animals'
import { isActorKnockedDown, resolveWorldCollision, type WorldObstacles } from './CollisionSystem'

export interface WaterArea {
  x: number
  z: number
  radius: number
}

export type AnimalInteractionKind = 'none' | 'pet' | 'feed' | 'bath' | 'drink' | 'harvest' | 'play'

export interface AnimalRuntimeData {
  region: [number, number, number, number]
  speed: number
  hop: boolean
  target: THREE.Vector2
  wait: number
  phase: number
  playerWasNear: boolean
  startleCooldown: number
  startleTimer: number
  sheepFleeTimer: number
  sheepJumpTimer: number
  isEating: boolean
  eatTimer: number
  eatCooldown: number
  eatQueueOrder: number
  napTimer: number
  napCooldown: number
  interactTimer?: number
  interactKind?: AnimalInteractionKind
  interactFaceX?: number
  interactFaceZ?: number
  hasInteractFace?: boolean
}

/**
 * Pause an animal's wandering AI so it faces the player/target and responds
 * appropriately to petting, feeding, bathing, drinking, harvesting, or play.
 */
export function engageAnimalInteraction(
  animal: THREE.Object3D,
  kind: Exclude<AnimalInteractionKind, 'none'>,
  duration: number,
  faceTarget?: { x: number; z: number } | null,
): void {
  const ai = animal.userData?.animalAI as AnimalRuntimeData | undefined
  if (!ai) return
  ai.napTimer = 0
  ai.startleTimer = 0
  ai.sheepFleeTimer = 0
  ai.sheepJumpTimer = 0
  ai.interactKind = kind
  ai.interactTimer = Math.max(ai.interactTimer ?? 0, duration)
  ai.wait = Math.max(ai.wait, ai.interactTimer)
  if (kind === 'feed' || kind === 'drink') {
    ai.isEating = true
    ai.eatTimer = Math.max(ai.eatTimer, ai.interactTimer)
  } else {
    ai.isEating = false
    ai.eatTimer = 0
    ai.eatQueueOrder = -1
  }
  if (faceTarget) {
    ai.interactFaceX = faceTarget.x
    ai.interactFaceZ = faceTarget.z
    ai.hasInteractFace = true
  } else {
    ai.hasInteractFace = false
  }
}

const CHICKEN_STARTLE_RADIUS = 2.1
const CHICKEN_STARTLE_COOLDOWN = 2.4
const CHICKEN_JUMP_DURATION = 0.78
const CHICKEN_JUMP_HEIGHT = 0.32
const SHEEP_FLEE_DURATION = 3.2
const SHEEP_JUMP_DURATION = 0.72
const SHEEP_STARTLE_RADIUS = 2.15
const MAX_RUMINANT_EATERS = 4
const RUMINANT_EAT_DURATION_MIN = 3.5
const RUMINANT_EAT_DURATION_RANGE = 2.5

const scratchAway = new THREE.Vector2()
const scratchBefore = new THREE.Vector3()
const scratchDynObstacles: WorldObstacles = { boxes: [], circles: [] }
let nextEatQueueOrder = 0

export function getAnimalWorldPosition(animal: THREE.Group): THREE.Vector3 {
  return animal.position
}

export function getAnimalCollisionRadius(animal: THREE.Group): number {
  switch (animal.userData.species) {
    case 'buffalo':
      return 0.9
    case 'cow':
    case 'horse':
      return 0.85
    case 'sheep':
      return 0.5
    case 'goat':
      return 0.48
    case 'dog':
      return 0.42
    case 'goose':
      return 0.34
    case 'cat':
      return 0.32
    case 'rabbit':
      return 0.24
    case 'chick':
      return 0.18
    default:
      return 0.3
  }
}

function rand(seed: number): number {
  return (Math.sin(seed * 127.1 + 311.7) * 43758.5453) % 1
}

function clampToRegion(pos: THREE.Vector3, region: [number, number, number, number], pad: number): boolean {
  const minX = Math.min(region[0] + pad, (region[0] + region[1]) * 0.5)
  const maxX = Math.max(region[1] - pad, (region[0] + region[1]) * 0.5)
  const minZ = Math.min(region[2] + pad, (region[2] + region[3]) * 0.5)
  const maxZ = Math.max(region[3] - pad, (region[2] + region[3]) * 0.5)
  const nx = THREE.MathUtils.clamp(pos.x, minX, maxX)
  const nz = THREE.MathUtils.clamp(pos.z, minZ, maxZ)
  if (nx !== pos.x || nz !== pos.z) {
    pos.x = nx
    pos.z = nz
    return true
  }
  return false
}

function clampToWaterArea(pos: THREE.Vector3, waterArea: WaterArea, pad: number): void {
  const maxR = Math.max(0.2, waterArea.radius - pad)
  const dx = pos.x - waterArea.x
  const dz = pos.z - waterArea.z
  const dist = Math.hypot(dx, dz)
  if (dist > maxR && dist > 1e-5) {
    pos.x = waterArea.x + (dx / dist) * maxR
    pos.z = waterArea.z + (dz / dist) * maxR
  }
}

function pickRegionTarget(ai: AnimalRuntimeData, pad: number, seed: number): void {
  const minX = Math.min(ai.region[0] + pad, (ai.region[0] + ai.region[1]) * 0.5)
  const maxX = Math.max(ai.region[1] - pad, (ai.region[0] + ai.region[1]) * 0.5)
  const minZ = Math.min(ai.region[2] + pad, (ai.region[2] + ai.region[3]) * 0.5)
  const maxZ = Math.max(ai.region[3] - pad, (ai.region[2] + ai.region[3]) * 0.5)
  ai.target.set(
    minX + Math.abs(rand(seed)) * (maxX - minX),
    minZ + Math.abs(rand(seed * 1.37)) * (maxZ - minZ),
  )
}

function fillDynamicObstacles(
  animals: THREE.Group[],
  self: THREE.Group,
  obstacles?: WorldObstacles,
  playerPosition?: THREE.Vector3,
  skipPond?: WaterArea,
): WorldObstacles {
  const circles = scratchDynObstacles.circles
  circles.length = 0
  if (obstacles) {
    const src = obstacles.circles
    for (let i = 0; i < src.length; i++) {
      const circle = src[i]!
      if (skipPond) {
        const dx = circle[0] - skipPond.x
        const dz = circle[1] - skipPond.z
        if (dx * dx + dz * dz < 0.25) continue
      }
      circles.push(circle)
    }
  }
  for (let i = 0; i < animals.length; i++) {
    const other = animals[i]!
    if (other === self) continue
    circles.push([other.position.x, other.position.z, getAnimalCollisionRadius(other)])
  }
  if (playerPosition) {
    circles.push([playerPosition.x, playerPosition.z, 0.5])
  }
  scratchDynObstacles.boxes = obstacles ? obstacles.boxes : []
  return scratchDynObstacles
}

export function registerAnimal(
  animal: THREE.Group,
  region: [number, number, number, number],
  speed: number,
  hop = false,
  seed = 1,
): void {
  animal.userData.animalAI = {
    region,
    speed,
    hop,
    target: new THREE.Vector2(animal.position.x, animal.position.z),
    wait: (seed * 0.73) % 3,
    phase: (seed * 1.91) % 6,
    playerWasNear: false,
    startleCooldown: 0,
    startleTimer: 0,
    sheepFleeTimer: 0,
    sheepJumpTimer: 0,
    isEating: false,
    eatTimer: 0,
    eatCooldown: 0,
    eatQueueOrder: -1,
    napTimer: 0,
    napCooldown: 12 + Math.abs(rand(seed * 3.1)) * 22,
  } satisfies AnimalRuntimeData
}

function allocateRuminantEatingSlots(animals: THREE.Group[], dt: number, time: number): void {
  const ruminants: Array<{ animal: THREE.Group; ai: AnimalRuntimeData }> = []
  for (const animal of animals) {
    const species = animal.userData.species
    if (species !== 'cow' && species !== 'sheep') continue
    const ai = animal.userData.animalAI as AnimalRuntimeData | undefined
    if (!ai) continue
    ruminants.push({ animal, ai })
    ai.eatCooldown = Math.max(0, ai.eatCooldown - dt)
    if (ai.isEating && (ai.eatTimer <= dt || ai.wait <= dt || ai.sheepFleeTimer > 0)) {
      ai.isEating = false
      ai.eatTimer = 0
      ai.eatCooldown = 4 + Math.abs(rand(time + animal.id * 7)) * 4
      ai.eatQueueOrder = -1
    } else if (ai.isEating) {
      ai.eatTimer -= dt
    }
    if (!ai.isEating) {
      const canWaitToEat = ai.wait > dt && ai.sheepFleeTimer <= 0
      if (canWaitToEat && ai.eatCooldown <= 0) {
        if (ai.eatQueueOrder < 0) ai.eatQueueOrder = nextEatQueueOrder++
      } else {
        ai.eatQueueOrder = -1
      }
    }
  }

  let slotsUsed = ruminants.filter(({ ai }) => ai.isEating).length
  const waiters = ruminants
    .filter(({ ai }) => !ai.isEating && ai.eatQueueOrder >= 0)
    .sort((a, b) => a.ai.eatQueueOrder - b.ai.eatQueueOrder)
  for (const { animal, ai } of waiters) {
    if (slotsUsed >= MAX_RUMINANT_EATERS) break
    ai.isEating = true
    ai.eatTimer = RUMINANT_EAT_DURATION_MIN + Math.abs(rand(time + animal.id * 13)) * RUMINANT_EAT_DURATION_RANGE
    ai.eatQueueOrder = -1
    slotsUsed++
  }
}

export interface AnimalUpdateOptions {
  cameraPosition?: THREE.Vector3
  throttleDistSq?: number
  frameCounter?: number
  separationPasses?: number
  isNight?: boolean
  isRaining?: boolean
}

export function updateAnimals(
  animals: THREE.Group[],
  dt: number,
  time: number,
  obstacles?: WorldObstacles,
  playerPosition?: THREE.Vector3,
  options?: AnimalUpdateOptions,
): void {
  const isNight = Boolean(options?.isNight)
  const isRaining = Boolean(options?.isRaining) && !isNight
  if (!isNight) allocateRuminantEatingSlots(animals, dt, time)
  const camPos = options?.cameraPosition
  const throttleDistSq = options?.throttleDistSq ?? 784
  const frameCounter = options?.frameCounter ?? 0
  const separationPasses = Math.max(1, Math.min(3, options?.separationPasses ?? 2))
  for (const animal of animals) {
    if (animal.userData.__isMounted || isActorKnockedDown(animal)) continue
    const ai = animal.userData.animalAI as AnimalRuntimeData | undefined
    const rig = animal.userData.animation as Partial<CartoonAnimalRig> | undefined
    if (!ai) continue

    if (isNight) {
      ai.isEating = false
      ai.eatTimer = 0
      ai.eatQueueOrder = -1
      ai.sheepFleeTimer = 0
      ai.sheepJumpTimer = 0
      ai.startleTimer = 0
      ai.napTimer = 0
      animal.userData.pendingAnimDt = 0
      const baseY = (animal.userData.baseY as number | undefined) ?? 0
      animal.position.y = baseY
      rig?.update?.(dt, false, false, false, false, true)
      continue
    }

    const farFromCam = camPos ? animal.position.distanceToSquared(camPos) > throttleDistSq : false
    const skipHeavyThisFrame = farFromCam && (frameCounter & 3) !== (animal.id & 3)

    const isChicken = animal.userData.species === 'chicken'
    const isSheep = animal.userData.species === 'sheep'
    const radius = getAnimalCollisionRadius(animal)
    const waterArea = animal.userData.waterArea as WaterArea | undefined

    ai.startleCooldown = Math.max(0, ai.startleCooldown - dt)
    ai.napCooldown = Math.max(0, ai.napCooldown - dt)

    // Hold animal in place and play a responsive reaction while interacting with the player
    if ((ai.interactTimer ?? 0) > 0) {
      ai.interactTimer = Math.max(0, (ai.interactTimer ?? 0) - dt)
      ai.wait = Math.max(ai.wait, ai.interactTimer)
      ai.startleTimer = 0
      ai.sheepFleeTimer = 0
      ai.sheepJumpTimer = 0
      ai.napTimer = 0
      const kind = ai.interactKind ?? 'none'
      if (ai.hasInteractFace && ai.interactFaceX !== undefined && ai.interactFaceZ !== undefined) {
        const dx = ai.interactFaceX - animal.position.x
        const dz = ai.interactFaceZ - animal.position.z
        if (dx * dx + dz * dz > 0.01) {
          const desired = Math.atan2(dx, dz)
          const delta = Math.atan2(Math.sin(desired - animal.rotation.y), Math.cos(desired - animal.rotation.y))
          animal.rotation.y += delta * Math.min(1, dt * 6.5)
        }
      }
      const isConsuming = kind === 'feed' || kind === 'drink'
      const baseY = (animal.userData.baseY as number | undefined) ?? 0
      let reactHop = 0
      if (kind === 'bath') {
        animal.rotation.z = Math.sin(time * 9.5 + animal.id * 1.7) * 0.08
      } else if (kind === 'play') {
        animal.rotation.z = Math.sin(time * 12 + animal.id) * 0.07
        reactHop = waterArea ? 0 : Math.abs(Math.sin(time * 6.2 + animal.id)) * 0.14
      } else if (kind === 'pet') {
        animal.rotation.z = Math.sin(time * 8 + animal.id) * 0.06
        reactHop = waterArea ? 0 : Math.abs(Math.sin(time * 4.2 + animal.id)) * 0.06
      } else if (kind === 'feed' || kind === 'drink') {
        animal.rotation.z = Math.sin(time * 4.5 + animal.id) * 0.025
      } else {
        animal.rotation.z *= Math.max(0, 1 - dt * 10)
      }
      rig?.update?.(dt, false, isConsuming, kind === 'play', false, false)
      animal.position.y = baseY + reactHop
      if (ai.interactTimer === 0) {
        ai.interactKind = 'none'
        ai.hasInteractFace = false
        animal.rotation.z = 0
        if (isConsuming) {
          ai.isEating = false
          ai.eatTimer = 0
        }
      }
      continue
    }

    if (ai.napTimer > 0) {
      ai.napTimer = Math.max(0, ai.napTimer - dt)
      if (ai.napTimer === 0) {
        ai.napCooldown = 28 + Math.abs(rand(time + animal.id * 5.7)) * 20
        ai.wait = Math.max(ai.wait, 2.2)
      }
    }
    if ((isChicken || isSheep) && playerPosition) {
      const playerDistance = Math.hypot(playerPosition.x - animal.position.x, playerPosition.z - animal.position.z)
      const playerIsNear = playerDistance <= (isChicken ? CHICKEN_STARTLE_RADIUS : SHEEP_STARTLE_RADIUS)
      if (playerIsNear && !ai.playerWasNear && ai.startleCooldown <= 0) {
        ai.napTimer = 0
        if (isChicken) {
          ai.startleTimer = CHICKEN_JUMP_DURATION
          ai.startleCooldown = CHICKEN_STARTLE_COOLDOWN
        } else {
          ai.startleCooldown = 4
          ai.sheepFleeTimer = SHEEP_FLEE_DURATION
          ai.sheepJumpTimer = SHEEP_JUMP_DURATION
          ai.isEating = false
          ai.eatTimer = 0
          ai.eatQueueOrder = -1
          ai.wait = 0
          scratchAway.set(animal.position.x - playerPosition.x, animal.position.z - playerPosition.z)
          if (scratchAway.lengthSq() < 1e-5) scratchAway.set(animal.id % 2 ? 1 : -1, 0.4)
          scratchAway.normalize()
          ai.target.set(
            THREE.MathUtils.clamp(animal.position.x + scratchAway.x * 3.2, ai.region[0] + radius, ai.region[1] - radius),
            THREE.MathUtils.clamp(animal.position.z + scratchAway.y * 3.2, ai.region[2] + radius, ai.region[3] - radius),
          )
        }
      }
      ai.playerWasNear = playerIsNear
    } else {
      ai.playerWasNear = false
    }

    let moving = false
    if (ai.napTimer > 0) {
      ai.isEating = false
      ai.eatTimer = 0
      ai.eatQueueOrder = -1
    } else if (ai.wait > 0) ai.wait -= dt
    else {
      const dx = ai.target.x - animal.position.x
      const dz = ai.target.y - animal.position.z
      if (Math.hypot(dx, dz) < 0.35) {
        ai.wait = 2 + Math.abs(rand(time + animal.id)) * 5
        // Occasional cozy daytime nap (~28% chance when resting & off cooldown)
        if (!waterArea && ai.napCooldown <= 0 && ai.wait > 3.5 && Math.abs(rand(time * 1.7 + animal.id * 11.3)) < 0.28) {
          ai.napTimer = 6 + Math.abs(rand(time * 0.9 + animal.id * 7.1)) * 5
          ai.wait = ai.napTimer + 2.0
        }
        if (waterArea) {
          const angle = Math.abs(rand(time + animal.id * 2)) * Math.PI * 2
          const dist = Math.sqrt(Math.abs(rand(time + animal.id * 3))) * Math.max(0.4, waterArea.radius - radius)
          ai.target.set(waterArea.x + Math.cos(angle) * dist, waterArea.z + Math.sin(angle) * dist)
        } else if (isRaining) {
          // Seek sheltered corner of region when it rains
          const shelterX = ai.region[0] + Math.min(2.2, (ai.region[1] - ai.region[0]) * 0.25)
          const shelterZ = ai.region[2] + Math.min(2.2, (ai.region[3] - ai.region[2]) * 0.25)
          ai.target.set(
            shelterX + (Math.abs(rand(animal.id * 5.3)) - 0.5) * 1.4,
            shelterZ + (Math.abs(rand(animal.id * 7.9)) - 0.5) * 1.4,
          )
        } else {
          pickRegionTarget(ai, radius, time + animal.id * 2)
        }
      } else {
        const desired = Math.atan2(dx, dz)
        const delta = Math.atan2(Math.sin(desired - animal.rotation.y), Math.cos(desired - animal.rotation.y))
        animal.rotation.y += delta * Math.min(1, dt * 3)
        if (Math.abs(delta) < 1) {
          scratchBefore.copy(animal.position)
          const speed = ai.speed * (isSheep && ai.sheepFleeTimer > 0 ? 2.1 : isRaining ? 0.72 : 1)
          animal.position.x += Math.sin(animal.rotation.y) * speed * dt
          animal.position.z += Math.cos(animal.rotation.y) * speed * dt
          if (waterArea) clampToWaterArea(animal.position, waterArea, radius)
          else clampToRegion(animal.position, ai.region, radius)
          if (obstacles && !skipHeavyThisFrame) {
            const dynamic = fillDynamicObstacles(animals, animal, obstacles, playerPosition, waterArea)
            resolveWorldCollision(animal.position, radius, dynamic)
          }
          moving = animal.position.distanceTo(scratchBefore) > 0.001
        }
      }
    }

    if (ai.startleTimer > 0) ai.startleTimer = Math.max(0, ai.startleTimer - dt)
    if (ai.sheepFleeTimer > 0) ai.sheepFleeTimer = Math.max(0, ai.sheepFleeTimer - dt)
    if (ai.sheepJumpTimer > 0) ai.sheepJumpTimer = Math.max(0, ai.sheepJumpTimer - dt)

    // Subtle rain reactions: shiver/shake off water periodically for land animals
    if (isRaining && !waterArea && !isChicken) {
      const shiverWindow = Math.sin(time * 0.9 + animal.id * 2.1)
      if (shiverWindow > 0.78) {
        animal.rotation.z = Math.sin(time * 28 + animal.id) * 0.045
      }
    } else if (isRaining && isChicken && ai.startleCooldown <= 0 && Math.abs(rand(time * 0.4 + animal.id * 3.7)) > 0.985) {
      ai.startleTimer = 0.45
      ai.startleCooldown = 5.5
    }

    ai.phase += moving ? dt * ai.speed * 6 : 0
    const isCow = animal.userData.species === 'cow'
    const grazing = isCow || isSheep
      ? !moving && ai.isEating
      : !moving && ai.wait > 0 && Math.sin(time * 0.45 + animal.id * 1.7) > 0.35
    const running = isSheep && ai.sheepFleeTimer > 0
    const startled = isChicken ? ai.startleTimer > 0 : running
    const napping = ai.napTimer > 0
    if (skipHeavyThisFrame) {
      animal.userData.pendingAnimDt = ((animal.userData.pendingAnimDt as number | undefined) ?? 0) + dt
    } else {
      const pending = (animal.userData.pendingAnimDt as number | undefined) ?? 0
      animal.userData.pendingAnimDt = 0
      rig?.update?.(dt + pending, moving, grazing && !napping, startled, running, napping)
    }

    const normalHop = ai.hop && moving ? Math.abs(Math.sin(ai.phase)) * 0.06 : 0
    const startleProgress = ai.startleTimer > 0 ? 1 - ai.startleTimer / CHICKEN_JUMP_DURATION : 1
    const startleJump = isChicken && ai.startleTimer > 0 ? Math.sin(startleProgress * Math.PI) * CHICKEN_JUMP_HEIGHT : 0
    const sheepJumpProgress = ai.sheepJumpTimer > 0 ? 1 - ai.sheepJumpTimer / SHEEP_JUMP_DURATION : 1
    const sheepJump = isSheep && ai.sheepJumpTimer > 0 ? Math.sin(sheepJumpProgress * Math.PI) * 0.28 : 0
    const baseY = (animal.userData.baseY as number | undefined) ?? 0
    animal.position.y = baseY + Math.max(normalHop, startleJump, sheepJump)
  }

  // Pairwise positional separation keeps every animal solid against every other animal.
  for (let pass = 0; pass < separationPasses; pass++) {
    for (let i = 0; i < animals.length; i++) {
      const first = animals[i]!
      const firstRadius = getAnimalCollisionRadius(first)
      const firstWater = first.userData.waterArea as WaterArea | undefined
      for (let j = i + 1; j < animals.length; j++) {
        const second = animals[j]!
        const secondRadius = getAnimalCollisionRadius(second)
        const minDistance = firstRadius + secondRadius
        const dx = second.position.x - first.position.x
        const dz = second.position.z - first.position.z
        const distSq = dx * dx + dz * dz
        if (distSq >= minDistance * minDistance) continue
        const distance = Math.sqrt(distSq)
        const angle = distance > 1e-5 ? Math.atan2(dz, dx) : (first.id * 17 + second.id * 31) % 628 / 100
        const overlap = (minDistance - distance) / 2
        const nx = Math.cos(angle)
        const nz = Math.sin(angle)
        first.position.x -= nx * overlap
        first.position.z -= nz * overlap
        second.position.x += nx * overlap
        second.position.z += nz * overlap
        const secondWater = second.userData.waterArea as WaterArea | undefined
        if (firstWater) clampToWaterArea(first.position, firstWater, firstRadius)
        if (secondWater) clampToWaterArea(second.position, secondWater, secondRadius)
        if (obstacles) {
          if (!firstWater) resolveWorldCollision(first.position, firstRadius, obstacles)
          if (!secondWater) resolveWorldCollision(second.position, secondRadius, obstacles)
        }
      }
    }
  }
}
