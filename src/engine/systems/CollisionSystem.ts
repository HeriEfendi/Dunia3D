import * as THREE from 'three'

export interface WorldObstacles { boxes: Array<[number, number, number, number]>; circles: Array<[number, number, number]> }

export type ActorKind = 'player' | 'npc' | 'animal' | 'vehicle'

export interface ActorBody {
  object: THREE.Object3D
  /** Optional visible mount object when `object` is the player's collision root. */
  reactionObject?: THREE.Object3D
  /** Optional world-space parent offset (for satellite zones positioned at zone center) */
  offsetX?: number
  offsetZ?: number
  kind: ActorKind
  radius: number
  mass: number
  /** Whether the actor can hop/recoil vertically when startled */
  canHop?: boolean
  /** Optional base Y to return to after a hop/recoil */
  baseY?: number
  /** True when the player is riding a vehicle or large animal (enables heavy knockback & knockdown) */
  isMounted?: boolean
  /** True specifically for vehicles (stronger knockback than animal mounts) */
  isVehicleMount?: boolean
  /** Optional horizontal velocity in world units/s for momentum-aware collisions */
  vx?: number
  vz?: number
}

/** Shared animal mass profile used by farm and streamed zones. */
export function getAnimalCollisionMass(isHeavy: boolean, isWater: boolean): number {
  return isHeavy ? 3.5 : isWater ? 0.5 : 0.65
}

export type KnockdownPhase = 'none' | 'falling' | 'down' | 'getting_up'

interface ActorBumpState {
  cooldown: number
  reactTimer: number
  prevExpression?: string
  hopOffset: number
  hopVel: number
  tiltX: number
  tiltZ: number
  baseY: number
  hasBaseY: boolean
  knockVx: number
  knockVz: number
  knockdownPhase: KnockdownPhase
  knockdownTimer: number
  fallAngleX: number
  fallAngleZ: number
  fallLift: number
  origRotOrder?: THREE.EulerOrder
  bounceDone: boolean
}

const FALL_DURATION = 0.34
const DOWN_DURATION_NPC = 1.05
const DOWN_DURATION_ANIMAL = 0.85
const GET_UP_DURATION = 0.58

function getBumpState(obj: THREE.Object3D, fallbackBaseY: number): ActorBumpState {
  let state = obj.userData.__bumpState as ActorBumpState | undefined
  if (!state) {
    state = {
      cooldown: 0,
      reactTimer: 0,
      hopOffset: 0,
      hopVel: 0,
      tiltX: 0,
      tiltZ: 0,
      baseY: fallbackBaseY,
      hasBaseY: true,
      knockVx: 0,
      knockVz: 0,
      knockdownPhase: 'none',
      knockdownTimer: 0,
      fallAngleX: 0,
      fallAngleZ: 0,
      fallLift: 0,
      bounceDone: false,
    }
    obj.userData.__bumpState = state
  }
  return state
}

/** Returns true while an actor is flying back, lying down, or getting back up from a knockback. */
export function isActorKnockedDown(obj: THREE.Object3D): boolean {
  const state = obj.userData?.__bumpState as ActorBumpState | undefined
  return Boolean(state && state.knockdownPhase !== 'none')
}

function setReactionExpression(obj: THREE.Object3D, state: ActorBumpState, seed: number): void {
  const faceApi = obj.userData?.face as {
    getExpression?: () => string
    setExpression?: (id: string) => void
  } | undefined
  if (faceApi?.setExpression) {
    if (!state.prevExpression && faceApi.getExpression) {
      state.prevExpression = faceApi.getExpression()
    }
    const reactions = ['surprised', 'confused', 'shy', 'worried']
    const pick = reactions[Math.floor(Math.abs(seed) % reactions.length)]!
    faceApi.setExpression(pick)
  }
}

function triggerKnockdown(
  victim: ActorBody,
  attacker: ActorBody,
  awayX: number,
  awayZ: number,
): void {
  const obj = victim.object
  if (obj.userData?.waterArea) return
  const state = getBumpState(obj, victim.baseY ?? obj.position.y)
  // Prevent re-triggering every frame while overlapping the same passing vehicle
  if (state.cooldown > 0 || state.knockdownPhase === 'falling') return

  const avx = attacker.vx ?? 0
  const avz = attacker.vz ?? 0
  const attackerSpeed = Math.hypot(avx, avz)

  // Combine outward separation normal with mount travel direction for natural knockback
  let dirX = awayX
  let dirZ = awayZ
  if (attackerSpeed > 0.35) {
    const fX = avx / attackerSpeed
    const fZ = avz / attackerSpeed
    // Push slightly outward sideways + mostly forward along vehicle momentum
    dirX = awayX * 0.62 + fX * 0.58
    dirZ = awayZ * 0.62 + fZ * 0.58
    const len = Math.hypot(dirX, dirZ) || 1
    dirX /= len
    dirZ /= len
  }

  const isAnimalVictim = victim.kind === 'animal'
  const basePower = isAnimalVictim
    ? attacker.isVehicleMount ? 1.45 : attacker.kind === 'vehicle' ? 1.2 : 1.0
    : attacker.isVehicleMount || attacker.kind === 'vehicle' ? 12.5 : 8.5
  const speedBonus = isAnimalVictim
    ? THREE.MathUtils.clamp(attackerSpeed * 0.12, 0, 0.65)
    : THREE.MathUtils.clamp(attackerSpeed * 0.55, 0, 5.5)
  const rawMassFactor = 1.25 / Math.max(0.45, victim.mass)
  // Keep animal knockback comparable to NPCs (only slightly farther for small animals)
  const massFactor = victim.kind === 'vehicle'
    ? THREE.MathUtils.clamp(rawMassFactor, 0.12, 0.42)
    : victim.kind === 'animal'
    ? THREE.MathUtils.clamp(rawMassFactor, 0.55, 1.15)
    : THREE.MathUtils.clamp(rawMassFactor, 0.55, 1.65)
  const launchSpeed = isAnimalVictim
    ? THREE.MathUtils.clamp((basePower + speedBonus) * massFactor, 0.45, 2.1)
    : (basePower + speedBonus) * massFactor

  state.knockVx = dirX * launchSpeed
  state.knockVz = dirZ * launchSpeed

  // Juicy upward launch arc (slightly above NPC for small animals, no excessive soaring)
  const hopBase = victim.kind === 'vehicle'
    ? 0.55
    : victim.kind === 'npc'
      ? 3.8
      : isAnimalVictim
          ? victim.mass < 0.7 ? 0.75 : 0.6
        : victim.mass < 0.7 ? 4.05 : 3.2
  const hopBonus = isAnimalVictim
    ? Math.min(0.18, attackerSpeed * 0.025)
    : Math.min(1.8, attackerSpeed * 0.18)
  state.hopVel = Math.max(state.hopVel, hopBase + hopBonus)
  if (state.hopOffset <= 0) state.hopOffset = 0.02

  // Compute local fall pitch/roll relative to actor's current yaw so it falls away from impact
  const yaw = obj.rotation.y
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  // Inverse-rotate world knock direction into actor local XZ frame
  const localX = dirX * cosY - dirZ * sinY
  const localZ = dirX * sinY + dirZ * cosY

  const maxAngle = victim.kind === 'vehicle' ? 0.13 : victim.kind === 'npc' ? Math.PI * 0.47 : Math.PI * 0.42
  // Falling forward/backward pitches around local X (+Z -> +X, -Z -> -X)
  // Falling sideways rolls around local Z (+X -> -Z, -X -> +Z)
  if (Math.abs(localZ) >= Math.abs(localX)) {
    state.fallAngleX = (localZ >= 0 ? 1 : -1) * maxAngle
    state.fallAngleZ = THREE.MathUtils.clamp(-localX * 0.35, -0.35, 0.35)
  } else {
    state.fallAngleX = THREE.MathUtils.clamp(localZ * 0.35, -0.35, 0.35)
    state.fallAngleZ = (localX >= 0 ? -1 : 1) * maxAngle
  }

  state.fallLift = victim.kind === 'vehicle' ? 0.025 : victim.kind === 'npc' ? 0.24 : Math.max(0.12, victim.radius * 0.38)
  state.knockdownPhase = 'falling'
  state.knockdownTimer = 0
  state.bounceDone = false
  state.cooldown = 0.85
  state.reactTimer = FALL_DURATION + (victim.kind === 'npc' ? DOWN_DURATION_NPC : DOWN_DURATION_ANIMAL) + GET_UP_DURATION + 0.35

  if (!state.origRotOrder) {
    state.origRotOrder = obj.rotation.order
  }
  obj.rotation.order = 'YXZ'

  setReactionExpression(obj, state, obj.position.x * 7 + obj.position.z * 13)
}

function triggerReaction(
  body: ActorBody,
  otherX: number,
  otherZ: number,
  impactX: number,
  impactZ: number,
): void {
  const obj = body.reactionObject ?? body.object
  const state = getBumpState(obj, body.baseY ?? obj.position.y)
  if (state.cooldown > 0 || state.knockdownPhase !== 'none') return

  state.cooldown = 0.75
  state.reactTimer = body.kind === 'npc' ? 1.15 : 0.65

  // Recoil tilt away from the collision
  state.tiltX = THREE.MathUtils.clamp(-impactZ * 0.22, -0.26, 0.26)
  state.tiltZ = THREE.MathUtils.clamp(impactX * 0.22, -0.26, 0.26)

  // Startled hop for lighter/agile actors (especially chickens, rabbits, ducks, NPCs)
  if (body.canHop !== false && body.mass <= 1.8) {
    state.hopVel = body.mass < 0.7 ? 2.4 : 1.35
  }

  setReactionExpression(obj, state, otherX * 7 + otherZ * 13)

  // Turn NPCs slightly to notice who bumped them
  if (body.kind === 'npc') {
    const ox = body.offsetX ?? 0
    const oz = body.offsetZ ?? 0
    const targetYaw = Math.atan2(otherX - (obj.position.x + ox), otherZ - (obj.position.z + oz))
    let diff = targetYaw - obj.rotation.y
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    obj.rotation.y += diff * 0.45
  }
}

/**
 * Prevent any two actors (player, NPCs, animals, stationary actors) from overlapping.
 * Applies mass-weighted pushback, subtle tangential sidestep/dodge, startled reactions,
 * and heavy knockback + fall/get-up animation when struck by a mounted vehicle or animal.
 */
export function resolveActorInteractions(bodies: ActorBody[], dt: number): void {
  const count = bodies.length
  for (let i = 0; i < count; i++) {
    const a = bodies[i]!
    const stateA = getBumpState(a.object, a.baseY ?? a.object.position.y)
    if (stateA.cooldown > 0) stateA.cooldown = Math.max(0, stateA.cooldown - dt)

    // Integrate knockback sliding velocity with air/ground drag
    if (Math.abs(stateA.knockVx) > 0.04 || Math.abs(stateA.knockVz) > 0.04) {
      a.object.position.x += stateA.knockVx * dt
      a.object.position.z += stateA.knockVz * dt
      const dragRate = stateA.hopOffset > 0.02 ? 2.4 : 6.8
      const drag = Math.exp(-dt * dragRate)
      stateA.knockVx *= drag
      stateA.knockVz *= drag
    } else if (stateA.knockVx !== 0 || stateA.knockVz !== 0) {
      stateA.knockVx = 0
      stateA.knockVz = 0
    }

    // Decay startled hop / knockback vertical arc
    if (stateA.hopOffset > 0 || stateA.hopVel !== 0) {
      stateA.hopOffset += stateA.hopVel * dt
      const gravity = stateA.knockdownPhase !== 'none' ? 12.8 : 9.8
      stateA.hopVel -= gravity * dt
      if (stateA.hopOffset <= 0) {
        stateA.hopOffset = 0
        // Small ground bounce on first landing during knockdown
        if (stateA.knockdownPhase !== 'none' && !stateA.bounceDone && Math.abs(stateA.hopVel) > 1.8) {
          stateA.hopVel = Math.abs(stateA.hopVel) * 0.28
          stateA.bounceDone = true
        } else {
          stateA.hopVel = 0
        }
      }
    }

    // Drive fall -> lie down -> get back up animation sequence
    if (stateA.knockdownPhase !== 'none') {
      stateA.knockdownTimer += dt
      const baseY = a.baseY ?? stateA.baseY
      const downDuration = a.kind === 'npc' ? DOWN_DURATION_NPC : a.kind === 'vehicle' ? 0.18 : DOWN_DURATION_ANIMAL

      if (stateA.knockdownPhase === 'falling') {
        const t = Math.min(1, stateA.knockdownTimer / FALL_DURATION)
        const ease = 1 - Math.pow(1 - t, 3)
        stateA.tiltX = stateA.fallAngleX * ease
        stateA.tiltZ = stateA.fallAngleZ * ease
        a.object.rotation.x = stateA.tiltX
        a.object.rotation.z = stateA.tiltZ
        a.object.position.y = baseY + stateA.hopOffset + stateA.fallLift * ease
        if (t >= 1 && stateA.hopOffset <= 0.01) {
          stateA.knockdownPhase = 'down'
          stateA.knockdownTimer = 0
        }
      } else if (stateA.knockdownPhase === 'down') {
        stateA.tiltX = stateA.fallAngleX
        stateA.tiltZ = stateA.fallAngleZ
        a.object.rotation.x = stateA.tiltX
        a.object.rotation.z = stateA.tiltZ
        a.object.position.y = baseY + stateA.hopOffset + stateA.fallLift
        if (stateA.knockdownTimer >= downDuration) {
          stateA.knockdownPhase = 'getting_up'
          stateA.knockdownTimer = 0
        }
      } else if (stateA.knockdownPhase === 'getting_up') {
        const t = Math.min(1, stateA.knockdownTimer / GET_UP_DURATION)
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
        const remain = 1 - ease
        stateA.tiltX = stateA.fallAngleX * remain
        stateA.tiltZ = stateA.fallAngleZ * remain
        a.object.rotation.x = stateA.tiltX
        a.object.rotation.z = stateA.tiltZ
        // Small push-up hop halfway through standing up
        const pushArc = Math.sin(t * Math.PI) * 0.14
        a.object.position.y = baseY + stateA.fallLift * remain + pushArc
        if (t >= 1) {
          stateA.knockdownPhase = 'none'
          stateA.knockdownTimer = 0
          stateA.tiltX = 0
          stateA.tiltZ = 0
          stateA.hopOffset = 0
          stateA.hopVel = 0
          a.object.rotation.x = 0
          a.object.rotation.z = 0
          if (stateA.origRotOrder) {
            a.object.rotation.order = stateA.origRotOrder
            stateA.origRotOrder = undefined
          }
          a.object.position.y = baseY
        }
      }
    } else {
      if (stateA.hopOffset > 0 || stateA.hopVel !== 0) {
        a.object.position.y = (a.baseY ?? stateA.baseY) + stateA.hopOffset
      }
      if (Math.abs(stateA.tiltX) > 0.002 || Math.abs(stateA.tiltZ) > 0.002) {
        stateA.tiltX *= Math.max(0, 1 - dt * 8)
        stateA.tiltZ *= Math.max(0, 1 - dt * 8)
        a.object.rotation.x = stateA.tiltX
        a.object.rotation.z = stateA.tiltZ
      } else if (stateA.tiltX !== 0 || stateA.tiltZ !== 0) {
        stateA.tiltX = 0
        stateA.tiltZ = 0
        a.object.rotation.x = 0
        a.object.rotation.z = 0
      }
    }

    // Restore NPC face expression after startled/knockdown reaction ends
    if (stateA.reactTimer > 0) {
      stateA.reactTimer = Math.max(0, stateA.reactTimer - dt)
      if (stateA.reactTimer === 0 && stateA.prevExpression) {
        const faceApi = a.object.userData?.face as { setExpression?: (id: string) => void } | undefined
        faceApi?.setExpression?.(stateA.prevExpression)
        stateA.prevExpression = undefined
      }
    }

    // A mounted vehicle is the visible impact target while the player remains
    // the physical body. Decay its visual recoil separately from player motion.
    if (a.reactionObject && a.reactionObject !== a.object) {
      const visualState = getBumpState(a.reactionObject, a.reactionObject.position.y)
      if (visualState.cooldown > 0) visualState.cooldown = Math.max(0, visualState.cooldown - dt)
      visualState.tiltX *= Math.max(0, 1 - dt * 8)
      visualState.tiltZ *= Math.max(0, 1 - dt * 8)
      a.reactionObject.rotation.x = visualState.tiltX
      a.reactionObject.rotation.z = visualState.tiltZ
      if (Math.abs(visualState.tiltX) < 0.002 && Math.abs(visualState.tiltZ) < 0.002) {
        visualState.tiltX = 0
        visualState.tiltZ = 0
        a.reactionObject.rotation.x = 0
        a.reactionObject.rotation.z = 0
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const a = bodies[i]!
    if (a.kind === 'animal' && isActorKnockedDown(a.object)) continue
    const aOx = a.offsetX ?? 0
    const aOz = a.offsetZ ?? 0
    const ax = a.object.position.x + aOx
    const az = a.object.position.z + aOz

    for (let j = i + 1; j < count; j++) {
      const b = bodies[j]!
      if (b.kind === 'animal' && isActorKnockedDown(b.object)) continue
      const bOx = b.offsetX ?? 0
      const bOz = b.offsetZ ?? 0
      const bx = b.object.position.x + bOx
      const bz = b.object.position.z + bOz

      let dx = ax - bx
      let dz = az - bz
      let dist = Math.hypot(dx, dz)
      const minDist = a.radius + b.radius
      if (dist >= minDist) continue

      if (dist < 1e-4) {
        // Deterministic fallback direction when perfectly overlapping
        const angle = (i * 1.7 + j * 2.3) % (Math.PI * 2)
        dx = Math.cos(angle)
        dz = Math.sin(angle)
        dist = 1
      }

      const nx = dx / dist
      const nz = dz / dist
      const overlap = minDist - dist

      const aSpeed = Math.hypot(a.vx ?? 0, a.vz ?? 0)
      const bSpeed = Math.hypot(b.vx ?? 0, b.vz ?? 0)
      const aIsImpacting = a.isMounted || (a.kind === 'vehicle' && aSpeed > 1.35)
      const bIsImpacting = b.isMounted || (b.kind === 'vehicle' && bSpeed > 1.35)

      // Vehicle impacts use the same mass- and speed-aware knockback for traffic,
      // mounted vehicles, pedestrians, NPCs, animals, and other cars.
      if (a.kind === 'vehicle' && b.kind === 'vehicle') {
        if (aIsImpacting || bIsImpacting) {
          triggerKnockdown(a, b, nx, nz)
          triggerKnockdown(b, a, -nx, -nz)
        }
        a.object.position.x += nx * (overlap + 0.04) * 0.5
        a.object.position.z += nz * (overlap + 0.04) * 0.5
        b.object.position.x -= nx * (overlap + 0.04) * 0.5
        b.object.position.z -= nz * (overlap + 0.04) * 0.5
        continue
      }
      if (a.kind === 'vehicle' && bIsImpacting && b.kind !== 'vehicle') {
        triggerKnockdown(a, b, nx, nz)
        triggerReaction(b, ax, az, -nx, -nz)
      } else if (b.kind === 'vehicle' && aIsImpacting && a.kind !== 'vehicle') {
        triggerKnockdown(b, a, -nx, -nz)
        triggerReaction(a, bx, bz, nx, nz)
      } else if (a.kind === 'vehicle' && aIsImpacting && (b.kind === 'player' || b.kind === 'npc' || b.kind === 'animal')) {
        triggerKnockdown(b, a, -nx, -nz)
        triggerReaction(a, bx, bz, nx, nz)
      } else if (b.kind === 'vehicle' && bIsImpacting && (a.kind === 'player' || a.kind === 'npc' || a.kind === 'animal')) {
        triggerKnockdown(a, b, nx, nz)
        triggerReaction(b, ax, az, -nx, -nz)
      }

      // Heavy mounted vehicle/animal collision -> knock victim far away with fall & get-up!
      const aMounted = Boolean(a.isMounted)
      const bMounted = Boolean(b.isMounted)
      if (aMounted && !bMounted && (b.kind === 'npc' || b.kind === 'animal')) {
        const impactSeparation = b.kind === 'animal' ? Math.min(0.2, overlap + 0.08) : overlap + 0.08
        b.object.position.x -= nx * impactSeparation
        b.object.position.z -= nz * impactSeparation
        triggerKnockdown(b, a, -nx, -nz)
        continue
      }
      if (bMounted && !aMounted && (a.kind === 'npc' || a.kind === 'animal')) {
        const impactSeparation = a.kind === 'animal' ? Math.min(0.2, overlap + 0.08) : overlap + 0.08
        a.object.position.x += nx * impactSeparation
        a.object.position.z += nz * impactSeparation
        triggerKnockdown(a, b, nx, nz)
        continue
      }

      // Mass-weighted separation (lighter actors yield more)
      const invA = a.mass > 0 ? 1 / a.mass : 0
      const invB = b.mass > 0 ? 1 / b.mass : 0
      const invSum = invA + invB || 1
      const shareA = invA / invSum
      const shareB = invB / invSum

      // Subtle tangential sidestep so approaching actors naturally dodge around each other
      const dodgeSign = ((i + j) % 2 === 0 ? 1 : -1) * Math.min(0.18, overlap * 0.65)
      const tx = -nz * dodgeSign
      const tz = nx * dodgeSign

      a.object.position.x += (nx * overlap + tx) * shareA
      a.object.position.z += (nz * overlap + tz) * shareA
      b.object.position.x -= (nx * overlap + tx) * shareB
      b.object.position.z -= (nz * overlap + tz) * shareB

      // Trigger startled / surprised reactions
      if (overlap > 0.04) {
        triggerReaction(a, bx, bz, nx, nz)
        triggerReaction(b, ax, az, -nx, -nz)
      }
    }
  }
}

/** Resolve a horizontal circle collider against world AABBs and circle colliders. */
export function resolveWorldCollision(position: THREE.Vector3, radius: number, obstacles: WorldObstacles, passes = 3): void {
  for (let pass = 0; pass < passes; pass++) {
    for (const [x0, z0, x1, z1] of obstacles.boxes) {
      const qx = THREE.MathUtils.clamp(position.x, x0, x1), qz = THREE.MathUtils.clamp(position.z, z0, z1)
      const dx = position.x - qx, dz = position.z - qz, distance = Math.hypot(dx, dz)
      if (distance >= radius) continue
      if (distance > 1e-5) { position.x = qx + dx / distance * radius; position.z = qz + dz / distance * radius }
      else {
        const sides = [position.x - x0, x1 - position.x, position.z - z0, z1 - position.z], nearest = Math.min(...sides)
        if (nearest === sides[0]) position.x = x0 - radius
        else if (nearest === sides[1]) position.x = x1 + radius
        else if (nearest === sides[2]) position.z = z0 - radius
        else position.z = z1 + radius
      }
    }
    for (const [x, z, obstacleRadius] of obstacles.circles) {
      const dx = position.x - x, dz = position.z - z, distance = Math.hypot(dx, dz), min = radius + obstacleRadius
      if (distance < min) { position.x = x + dx / (distance || 1) * min; position.z = z + dz / (distance || 1) * min }
    }
  }
}
