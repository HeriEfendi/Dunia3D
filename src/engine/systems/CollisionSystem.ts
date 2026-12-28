import * as THREE from 'three'

export interface WorldObstacles { boxes: Array<[number, number, number, number]>; circles: Array<[number, number, number]> }

export type ActorKind = 'player' | 'npc' | 'animal'

export interface ActorBody {
  object: THREE.Object3D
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
}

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
}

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
    }
    obj.userData.__bumpState = state
  }
  return state
}

function triggerReaction(
  body: ActorBody,
  otherX: number,
  otherZ: number,
  impactX: number,
  impactZ: number,
): void {
  const obj = body.object
  const state = getBumpState(obj, body.baseY ?? obj.position.y)
  if (state.cooldown > 0) return

  state.cooldown = 0.75
  state.reactTimer = body.kind === 'npc' ? 1.15 : 0.65

  // Recoil tilt away from the collision
  state.tiltX = THREE.MathUtils.clamp(-impactZ * 0.22, -0.26, 0.26)
  state.tiltZ = THREE.MathUtils.clamp(impactX * 0.22, -0.26, 0.26)

  // Startled hop for lighter/agile actors (especially chickens, rabbits, ducks, NPCs)
  if (body.canHop !== false && body.mass <= 1.8) {
    state.hopVel = body.mass < 0.7 ? 2.4 : 1.35
  }

  // Facial reaction for cartoon humans (NPCs / player)
  const faceApi = obj.userData?.face as {
    getExpression?: () => string
    setExpression?: (id: string) => void
  } | undefined
  if (faceApi?.setExpression) {
    if (!state.prevExpression && faceApi.getExpression) {
      state.prevExpression = faceApi.getExpression()
    }
    const reactions = ['surprised', 'confused', 'shy', 'worried']
    const pick = reactions[Math.floor((Math.abs(otherX * 7 + otherZ * 13) % reactions.length))]!
    faceApi.setExpression(pick)
  }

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
 * Applies mass-weighted pushback, subtle tangential sidestep/dodge, and startled reactions.
 */
export function resolveActorInteractions(bodies: ActorBody[], dt: number): void {
  const count = bodies.length
  for (let i = 0; i < count; i++) {
    const a = bodies[i]!
    const stateA = getBumpState(a.object, a.baseY ?? a.object.position.y)
    if (stateA.cooldown > 0) stateA.cooldown = Math.max(0, stateA.cooldown - dt)

    // Decay startled hop & recoil tilt smoothly
    if (stateA.hopOffset > 0 || stateA.hopVel !== 0) {
      stateA.hopOffset += stateA.hopVel * dt
      stateA.hopVel -= 9.8 * dt
      if (stateA.hopOffset <= 0) {
        stateA.hopOffset = 0
        stateA.hopVel = 0
      }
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

    // Restore NPC face expression after startled reaction ends
    if (stateA.reactTimer > 0) {
      stateA.reactTimer = Math.max(0, stateA.reactTimer - dt)
      if (stateA.reactTimer === 0 && stateA.prevExpression) {
        const faceApi = a.object.userData?.face as { setExpression?: (id: string) => void } | undefined
        faceApi?.setExpression?.(stateA.prevExpression)
        stateA.prevExpression = undefined
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const a = bodies[i]!
    const aOx = a.offsetX ?? 0
    const aOz = a.offsetZ ?? 0
    const ax = a.object.position.x + aOx
    const az = a.object.position.z + aOz

    for (let j = i + 1; j < count; j++) {
      const b = bodies[j]!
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
