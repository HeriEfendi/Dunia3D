import * as THREE from 'three'
import { createAnimalClipController, type AnimalClipController, type AnimalRigLike } from '../../assets/animals'
import { resolveWorldCollision, type WorldObstacles } from './CollisionSystem'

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
  flapPending: boolean
  flapActive: boolean
  lookTimer: number
  lookCooldown: number
  looking: boolean
  sheepIdleTimer: number
  sheepIdleCooldown: number
  sheepIdleClip: 'Idle_2' | 'Idle_Headlow'
  sheepIdleActive: boolean
  sheepReactionPending: boolean
  sheepReactionStage: 'hit' | 'jump' | 'land' | null
  sheepReactionTimer: number
  sheepFleeTimer: number
  isEating: boolean
  eatTimer: number
  eatCooldown: number
  eatQueueOrder: number
  externalEating: boolean
  lod: number
  pendingDt: number
  frameTick: number
  clipController?: AnimalClipController
}

interface ProceduralAnimalHandle {
  readonly position: THREE.Vector3
  readonly gears: Record<string, number>
  move(options?: { speed?: number; heading?: number; gait?: string }): unknown
  stop(): unknown
  moveTo(point: THREE.Vector3 | null, options?: { speed?: number }): unknown
  play(name: string, options?: { loop?: boolean; [key: string]: unknown }): Promise<unknown>
  stopAction(name?: string): unknown
  setLod?(level: number): unknown
  update(dt: number): unknown
}

const ANIMAL_LOD1_DIST_SQ = 16 * 16
const ANIMAL_LOD2_DIST_SQ = 30 * 30
const ANIMAL_THROTTLE_MID_DIST_SQ = 28 * 28
const ANIMAL_THROTTLE_FAR_DIST_SQ = 45 * 45
const scratchTarget = new THREE.Vector3()
const scratchAway = new THREE.Vector2()
const scratchBefore = new THREE.Vector3()

export function getAnimalWorldPosition(animal: THREE.Group): THREE.Vector3 {
  const procedural = animal.userData.proceduralAnimal as ProceduralAnimalHandle | undefined
  return procedural ? procedural.position : animal.position
}

export function getAnimalCollisionRadius(animal: THREE.Group): number {
  switch (animal.userData.species) {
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
    default:
      return 0.3
  }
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

function clampToWaterArea(pos: THREE.Vector3, waterArea: { x: number; z: number; radius: number }, pad: number): boolean {
  const maxR = Math.max(0.2, waterArea.radius - pad)
  const dx = pos.x - waterArea.x
  const dz = pos.z - waterArea.z
  const dist = Math.hypot(dx, dz)
  if (dist > maxR && dist > 1e-5) {
    pos.x = waterArea.x + (dx / dist) * maxR
    pos.z = waterArea.z + (dz / dist) * maxR
    return true
  }
  return false
}

function buildDynamicObstacles(
  animals: THREE.Group[],
  self: THREE.Group,
  obstacles?: WorldObstacles,
  playerPosition?: THREE.Vector3,
  skipPond?: { x: number; z: number; radius: number },
): WorldObstacles {
  const circles: Array<[number, number, number]> = []
  if (obstacles) {
    for (const circle of obstacles.circles) {
      if (skipPond && Math.hypot(circle[0] - skipPond.x, circle[1] - skipPond.z) < 0.5) continue
      circles.push(circle)
    }
  }
  for (const other of animals) {
    if (other === self) continue
    const pos = getAnimalWorldPosition(other)
    circles.push([pos.x, pos.z, getAnimalCollisionRadius(other)])
  }
  if (playerPosition) {
    circles.push([playerPosition.x, playerPosition.z, 0.5])
  }
  return { boxes: obstacles ? obstacles.boxes : [], circles }
}

const CHICKEN_STARTLE_RADIUS = 2.1
const CHICKEN_STARTLE_COOLDOWN = 2.4
const CHICKEN_JUMP_DURATION = 0.78
const CHICKEN_JUMP_HEIGHT = 0.32
const CHICKEN_LOOK_DURATION = 2.2
const SHEEP_IDLE_VARIATION_DURATION = 2.8
const SHEEP_FLEE_DURATION = 3.4
const SHEEP_HIT_REACT_DURATION = 0.667
const SHEEP_GALLOP_JUMP_DURATION = 1.458
const SHEEP_JUMP_TO_IDLE_DURATION = 1.708
const SHEEP_STARTLE_RADIUS = 2.15
const MAX_RUMINANT_EATERS = 4
const RUMINANT_EAT_DURATION_MIN = 3.5
const RUMINANT_EAT_DURATION_RANGE = 2.5

let nextEatQueueOrder = 0

export function registerAnimal(animal: THREE.Group, region: [number, number, number, number], speed: number, hop = false, seed = 1): void {
  const species = typeof animal.userData.species === 'string' ? animal.userData.species : undefined
  const rig = animal.userData.animation as AnimalRigLike | undefined
  const disableClips = Boolean(animal.userData.disableClipController)
  const clipController = species && rig && !disableClips ? createAnimalClipController(rig, species) : undefined
  const pos = getAnimalWorldPosition(animal)
  animal.userData.animalAI = {
    region, speed, hop, target: new THREE.Vector2(pos.x, pos.z),
    wait: (seed * 0.73) % 3, phase: (seed * 1.91) % 6,
    playerWasNear: false, startleCooldown: 0, startleTimer: 0, flapPending: false, flapActive: false,
    lookTimer: 0, lookCooldown: 2 + Math.abs(rand(seed * 13)) * 7, looking: false,
    sheepIdleTimer: 0, sheepIdleCooldown: 3 + Math.abs(rand(seed * 17)) * 6,
    sheepIdleClip: seed % 2 === 0 ? 'Idle_2' : 'Idle_Headlow', sheepIdleActive: false,
    sheepReactionPending: false, sheepReactionStage: null, sheepReactionTimer: 0, sheepFleeTimer: 0,
    isEating: false, eatTimer: 0, eatCooldown: 0, eatQueueOrder: -1, externalEating: false,
    lod: -1, pendingDt: 0, frameTick: Math.abs(seed) % 4,
    clipController,
  } satisfies AnimalRuntimeData
  if (clipController) {
    animal.userData.playClip = (name: string, options?: { loop?: boolean; fade?: number; timeScale?: number }) =>
      clipController.playClip(name, options)
    animal.userData.dispose = () => clipController.dispose()
  }
}

function rand(seed: number): number { return (Math.sin(seed * 127.1 + 311.7) * 43758.5453) % 1 }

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

export function updateAnimals(
  animals: THREE.Group[],
  dt: number,
  time: number,
  obstacles?: WorldObstacles,
  playerPosition?: THREE.Vector3,
  cameraPosition?: THREE.Vector3,
): void {
  allocateRuminantEatingSlots(animals, dt, time)
  for (const animal of animals) {
    const ai = animal.userData.animalAI as AnimalRuntimeData | undefined
    const animation = animal.userData.animation as {
      legs?: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group; ankle?: THREE.Group }>
      wings?: Array<{ pivot: THREE.Group; side: number }>
      tail?: THREE.Group
      head?: THREE.Group
      update?: (delta: number, moving: boolean, grazing?: boolean, startled?: boolean, running?: boolean) => void
    } | undefined
    if (!ai) continue
    const proceduralAnimal = animal.userData.proceduralAnimal as ProceduralAnimalHandle | undefined
    if (proceduralAnimal) {
      const radius = getAnimalCollisionRadius(animal)
      const isRuminant = animal.userData.species === 'cow' || animal.userData.species === 'sheep'
      if (isRuminant && ai.externalEating !== ai.isEating) {
        ai.externalEating = ai.isEating
        if (ai.isEating) void proceduralAnimal.play('eat', { loop: true }).catch(() => undefined)
        else proceduralAnimal.stopAction('eat')
      }
      if (ai.wait > 0) ai.wait = Math.max(0, ai.wait - dt)
      const dx = ai.target.x - proceduralAnimal.position.x
      const dz = ai.target.y - proceduralAnimal.position.z
      if (Math.hypot(dx, dz) < 0.55) {
        ai.wait = 2 + Math.abs(rand(time + animal.id)) * 4
        pickRegionTarget(ai, radius, time + animal.id * 2)
      }
      if (ai.wait > 0 || ai.isEating) proceduralAnimal.stop()
      else {
        scratchTarget.set(ai.target.x, 0, ai.target.y)
        proceduralAnimal.moveTo(scratchTarget, { speed: proceduralAnimal.gears.walk ?? ai.speed })
      }
      let distSq = 0
      if (cameraPosition) {
        const cx = proceduralAnimal.position.x - cameraPosition.x
        const cz = proceduralAnimal.position.z - cameraPosition.z
        distSq = cx * cx + cz * cz
        const nextLod = distSq > ANIMAL_LOD2_DIST_SQ ? 2 : distSq > ANIMAL_LOD1_DIST_SQ ? 1 : 0
        if (nextLod !== ai.lod) {
          ai.lod = nextLod
          proceduralAnimal.setLod?.(nextLod)
        }
      }
      ai.pendingDt += dt
      ai.frameTick = (ai.frameTick + 1) & 3
      const stepStride = distSq > ANIMAL_THROTTLE_FAR_DIST_SQ ? 4 : distSq > ANIMAL_THROTTLE_MID_DIST_SQ ? 2 : 1
      if (ai.frameTick % stepStride === 0) {
        proceduralAnimal.update(ai.pendingDt)
        ai.pendingDt = 0
      }
      // Enforce pen boundaries and solid obstacle/entity collision every frame.
      scratchBefore.copy(proceduralAnimal.position)
      const clamped = clampToRegion(proceduralAnimal.position, ai.region, radius)
      const dynamic = buildDynamicObstacles(animals, animal, obstacles, playerPosition)
      resolveWorldCollision(proceduralAnimal.position, radius, dynamic)
      const collided = Math.hypot(
        proceduralAnimal.position.x - scratchBefore.x,
        proceduralAnimal.position.z - scratchBefore.z,
      ) > 0.02
      if ((clamped || collided) && ai.wait <= 0) {
        pickRegionTarget(ai, radius, time * 1.7 + animal.id * 5)
        ai.wait = 0.8 + Math.abs(rand(time + animal.id * 3)) * 1.4
        proceduralAnimal.stop()
      }
      continue
    }
    const isChicken = animal.userData.species === 'chicken'
    const isSheep = animal.userData.species === 'sheep'
    ai.startleCooldown = Math.max(0, ai.startleCooldown - dt)
    if ((isChicken || isSheep) && playerPosition) {
      const playerDistance = Math.hypot(playerPosition.x - animal.position.x, playerPosition.z - animal.position.z)
      const playerIsNear = playerDistance <= (isChicken ? CHICKEN_STARTLE_RADIUS : SHEEP_STARTLE_RADIUS)
      // Trigger once on approach; the radius also covers the player's collision boundary.
      if (playerIsNear && !ai.playerWasNear && ai.startleCooldown <= 0) {
        if (isChicken) {
          ai.startleTimer = CHICKEN_JUMP_DURATION
          ai.startleCooldown = CHICKEN_STARTLE_COOLDOWN
          ai.flapPending = true
          ai.flapActive = false
        } else {
          ai.startleCooldown = 4
          ai.sheepFleeTimer = SHEEP_FLEE_DURATION
          ai.sheepReactionPending = true
          ai.sheepReactionStage = 'hit'
          ai.sheepReactionTimer = 0
          ai.sheepIdleActive = false
          ai.isEating = false
          ai.eatTimer = 0
          ai.eatQueueOrder = -1
          ai.wait = 0
          scratchAway.set(animal.position.x - playerPosition.x, animal.position.z - playerPosition.z)
          if (scratchAway.lengthSq() < 1e-5) scratchAway.set(animal.id % 2 ? 1 : -1, 0.4)
          scratchAway.normalize()
          ai.target.set(
            THREE.MathUtils.clamp(animal.position.x + scratchAway.x * 3.2, ai.region[0], ai.region[1]),
            THREE.MathUtils.clamp(animal.position.z + scratchAway.y * 3.2, ai.region[2], ai.region[3]),
          )
        }
      }
      ai.playerWasNear = playerIsNear
    } else {
      ai.playerWasNear = false
    }
    let moving = false
    const radius = getAnimalCollisionRadius(animal)
    const waterArea = animal.userData.waterArea as { x: number; z: number; radius: number } | undefined
    if (ai.wait > 0) ai.wait -= dt
    else {
      const dx = ai.target.x - animal.position.x, dz = ai.target.y - animal.position.z
      if (Math.hypot(dx, dz) < 0.35) {
        ai.wait = 2 + Math.abs(rand(time + animal.id)) * 5
        if (waterArea) {
          const angle = Math.abs(rand(time + animal.id * 2)) * Math.PI * 2
          const dist = Math.sqrt(Math.abs(rand(time + animal.id * 3))) * Math.max(0.4, waterArea.radius - radius)
          ai.target.set(waterArea.x + Math.cos(angle) * dist, waterArea.z + Math.sin(angle) * dist)
        } else {
          pickRegionTarget(ai, radius, time + animal.id * 2)
        }
      } else {
        const desired = Math.atan2(dx, dz), delta = Math.atan2(Math.sin(desired - animal.rotation.y), Math.cos(desired - animal.rotation.y))
        animal.rotation.y += delta * Math.min(1, dt * 3)
        if (Math.abs(delta) < 1) {
          scratchBefore.copy(animal.position)
          const speed = ai.speed * (isSheep && ai.sheepFleeTimer > 0 ? 2.1 : 1)
          animal.position.x += Math.sin(animal.rotation.y) * speed * dt; animal.position.z += Math.cos(animal.rotation.y) * speed * dt
          if (waterArea) clampToWaterArea(animal.position, waterArea, radius)
          else clampToRegion(animal.position, ai.region, radius)
          if (obstacles) {
            const dynamic = buildDynamicObstacles(animals, animal, obstacles, playerPosition, waterArea)
            resolveWorldCollision(animal.position, radius, dynamic)
          }
          moving = animal.position.distanceTo(scratchBefore) > 0.001
        }
      }
    }
    ai.phase += moving ? dt * ai.speed * 6 : 0
    const isCow = animal.userData.species === 'cow'
    const grazing = isCow || isSheep
      ? !moving && ai.isEating
      : !moving && ai.wait > 0 && Math.sin(time * 0.45 + animal.id * 1.7) > 0.35
    const running = isSheep && ai.sheepFleeTimer > 0
    const startled = isChicken ? ai.startleTimer > 0 : running
    const hasCustomUpdate = typeof animation?.update === 'function'
    if (hasCustomUpdate) {
      animation.update!(dt, moving, grazing, startled, running)
    }
    const clipActive = hasCustomUpdate ? true : (ai.clipController?.update(dt, moving, grazing, running) ?? false)
    if (isChicken) {
      if (ai.looking) {
        if (moving || grazing || ai.startleTimer > 0) {
          ai.clipController?.resumeAutomatic()
          ai.looking = false
          ai.lookTimer = 0
          ai.lookCooldown = 3
        } else {
          ai.lookTimer = Math.max(0, ai.lookTimer - dt)
          if (ai.lookTimer === 0) {
            ai.clipController?.resumeAutomatic()
            ai.looking = false
            ai.lookCooldown = 5 + Math.abs(rand(time + animal.id * 9)) * 5
          }
        }
      } else if (!moving && !grazing && ai.startleTimer <= 0) {
        ai.lookCooldown = Math.max(0, ai.lookCooldown - dt)
        if (ai.lookCooldown === 0 && ai.clipController?.ready) {
          ai.looking = ai.clipController.playClip('look-loop', { loop: true, fade: 0.18, timeScale: 1.9 })
          if (ai.looking) ai.lookTimer = CHICKEN_LOOK_DURATION
        }
      }
    }
    if (isChicken && ai.flapPending && ai.clipController?.ready) {
      ai.flapPending = false
      if (ai.startleTimer > 0) {
        ai.flapActive = ai.clipController.playClip('flap-loop', { loop: true, fade: 0.08, timeScale: 1.8 })
      }
    }
    if (isSheep) {
      if (ai.sheepIdleActive) {
        if (moving || grazing || ai.sheepFleeTimer > 0 || ai.sheepReactionStage !== null) {
          ai.clipController?.resumeAutomatic()
          ai.sheepIdleActive = false
          ai.sheepIdleTimer = 0
          ai.sheepIdleCooldown = 2
        } else {
          ai.sheepIdleTimer = Math.max(0, ai.sheepIdleTimer - dt)
          if (ai.sheepIdleTimer === 0) {
            ai.clipController?.resumeAutomatic()
            ai.sheepIdleActive = false
            ai.sheepIdleClip = ai.sheepIdleClip === 'Idle_2' ? 'Idle_Headlow' : 'Idle_2'
            ai.sheepIdleCooldown = 5 + Math.abs(rand(time + animal.id * 11)) * 6
          }
        }
      } else if (!moving && !grazing && ai.sheepFleeTimer <= 0 && ai.sheepReactionStage === null) {
        ai.sheepIdleCooldown = Math.max(0, ai.sheepIdleCooldown - dt)
        if (ai.sheepIdleCooldown === 0 && ai.clipController?.ready) {
          ai.sheepIdleActive = ai.clipController.playClip(ai.sheepIdleClip, { loop: true, fade: 0.2, timeScale: 1.15 })
          if (ai.sheepIdleActive) ai.sheepIdleTimer = SHEEP_IDLE_VARIATION_DURATION
        }
      }

      if (ai.sheepReactionPending && ai.clipController?.ready) {
        ai.sheepReactionPending = false
        ai.sheepReactionStage = ai.clipController.playClip('Idle_HitReact_Left', { loop: false, fade: 0.1 }) ? 'hit' : null
        ai.sheepReactionTimer = ai.sheepReactionStage ? SHEEP_HIT_REACT_DURATION : 0
      } else if (ai.sheepReactionStage && ai.sheepReactionTimer > 0) {
        ai.sheepReactionTimer = Math.max(0, ai.sheepReactionTimer - dt)
        if (ai.sheepReactionTimer === 0) {
          if (ai.sheepReactionStage === 'hit' && ai.sheepFleeTimer > SHEEP_GALLOP_JUMP_DURATION) {
            ai.sheepReactionStage = ai.clipController?.playClip('Gallop_Jump', { loop: false, fade: 0.12 }) ? 'jump' : null
            ai.sheepReactionTimer = ai.sheepReactionStage ? SHEEP_GALLOP_JUMP_DURATION : 0
          } else if (ai.sheepReactionStage === 'jump') {
            ai.clipController?.resumeAutomatic()
            ai.sheepReactionStage = null
          } else if (ai.sheepReactionStage === 'land') {
            ai.clipController?.resumeAutomatic()
            ai.sheepReactionStage = null
          } else {
            ai.clipController?.resumeAutomatic()
            ai.sheepReactionStage = null
          }
        }
      }

      if (ai.sheepFleeTimer > 0) {
        ai.sheepFleeTimer = Math.max(0, ai.sheepFleeTimer - dt)
        if (ai.sheepFleeTimer === 0) {
          ai.sheepReactionPending = false
          ai.wait = SHEEP_JUMP_TO_IDLE_DURATION
          ai.target.set(animal.position.x, animal.position.z)
          if (ai.clipController?.ready && ai.clipController.playClip('Jump_toIdle', { loop: false, fade: 0.12 })) {
            ai.sheepReactionStage = 'land'
            ai.sheepReactionTimer = SHEEP_JUMP_TO_IDLE_DURATION
          } else {
            ai.clipController?.resumeAutomatic()
            ai.sheepReactionStage = null
          }
        }
      }
    }
    if (ai.startleTimer > 0) {
      ai.startleTimer = Math.max(0, ai.startleTimer - dt)
      if (ai.startleTimer === 0) {
        ai.flapPending = false
        if (ai.flapActive) ai.clipController?.resumeAutomatic()
        ai.flapActive = false
      }
    }
    if (!clipActive) {
      animation?.legs?.forEach(({ pivot, side, knee, ankle }) => {
        const stride = Math.sin(ai.phase) * side
        pivot.rotation.x = moving ? stride * (animal.userData.species === 'chicken' ? 0.42 : 0.32) : pivot.rotation.x * 0.85
        const bend = moving ? Math.max(0, Math.cos(ai.phase) * side) * (animal.userData.species === 'cow' ? 0.42 : animal.userData.species === 'sheep' ? 0.35 : 0.28) : 0
        if (knee) knee.rotation.x = moving ? bend : knee.rotation.x * 0.82
        if (ankle) ankle.rotation.x = moving ? -bend * 0.38 - stride * 0.08 : ankle.rotation.x * 0.82
      })
      if (isChicken && animation?.wings) {
        const flap = ai.startleTimer > 0 ? Math.sin((1 - ai.startleTimer / CHICKEN_JUMP_DURATION) * Math.PI * 4) * 0.72 : 0
        animation.wings.forEach(({ pivot, side }) => { pivot.rotation.x = -0.12 + flap * side })
      }
      if (animation?.tail) { animation.tail.rotation.x = Math.sin(time * 2 + ai.phase) * 0.15; animation.tail.rotation.z = Math.sin(time * 1.3 + ai.phase) * 0.12 }
      if (animation?.head) animation.head.rotation.x = (animal.userData.species === 'sheep' ? 0.25 : 0.3) + (ai.wait > 0 ? Math.max(0, Math.sin(time * 0.6 + ai.phase)) * 0.35 : 0)
    }
    const normalHop = ai.hop && moving ? Math.abs(Math.sin(ai.phase)) * 0.06 : 0
    const startleProgress = ai.startleTimer > 0 ? 1 - ai.startleTimer / CHICKEN_JUMP_DURATION : 1
    const startleJump = isChicken && ai.startleTimer > 0 ? Math.sin(startleProgress * Math.PI) * CHICKEN_JUMP_HEIGHT : 0
    const sheepJumpProgress = ai.sheepReactionStage === 'jump' ? 1 - ai.sheepReactionTimer / SHEEP_GALLOP_JUMP_DURATION : 1
    const sheepJump = isSheep && ai.sheepReactionStage === 'jump' ? Math.sin(sheepJumpProgress * Math.PI) * 0.28 : 0
    const baseY = (animal.userData.baseY as number | undefined) ?? 0
    animal.position.y = baseY + Math.max(normalHop, startleJump, sheepJump)
  }

  // Positional separation runs for every pair every frame, including animals at rest.
  // This prevents initial overlap and closes the gaps left by sequential AI updates.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < animals.length; i++) for (let j = i + 1; j < animals.length; j++) {
      const first = animals[i]!, second = animals[j]!
      const firstPos = getAnimalWorldPosition(first), secondPos = getAnimalWorldPosition(second)
      const firstRadius = getAnimalCollisionRadius(first)
      const secondRadius = getAnimalCollisionRadius(second)
      const minDistance = firstRadius + secondRadius, dx = secondPos.x - firstPos.x, dz = secondPos.z - firstPos.z
      const distance = Math.hypot(dx, dz)
      if (distance >= minDistance) continue
      const angle = distance > 1e-5 ? Math.atan2(dz, dx) : (first.id * 17 + second.id * 31) % 628 / 100
      const overlap = (minDistance - distance) / 2, nx = Math.cos(angle), nz = Math.sin(angle)
      firstPos.x -= nx * overlap; firstPos.z -= nz * overlap
      secondPos.x += nx * overlap; secondPos.z += nz * overlap
      const firstWater = first.userData.waterArea as { x: number; z: number; radius: number } | undefined
      const secondWater = second.userData.waterArea as { x: number; z: number; radius: number } | undefined
      if (firstWater) clampToWaterArea(firstPos, firstWater, firstRadius)
      if (secondWater) clampToWaterArea(secondPos, secondWater, secondRadius)
      if (obstacles) {
        if (!firstWater) resolveWorldCollision(firstPos, firstRadius, obstacles)
        if (!secondWater) resolveWorldCollision(secondPos, secondRadius, obstacles)
      }
    }
  }
}
