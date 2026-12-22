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
  clipController?: AnimalClipController
}

export function registerAnimal(animal: THREE.Group, region: [number, number, number, number], speed: number, hop = false, seed = 1): void {
  const species = typeof animal.userData.species === 'string' ? animal.userData.species : undefined
  const rig = animal.userData.animation as AnimalRigLike | undefined
  const clipController = species && rig ? createAnimalClipController(rig, species) : undefined
  animal.userData.animalAI = {
    region, speed, hop, target: new THREE.Vector2(animal.position.x, animal.position.z),
    wait: (seed * 0.73) % 3, phase: (seed * 1.91) % 6,
    clipController,
  } satisfies AnimalRuntimeData
  if (clipController) {
    animal.userData.playClip = (name: string, options?: { loop?: boolean; fade?: number; timeScale?: number }) =>
      clipController.playClip(name, options)
    animal.userData.dispose = () => clipController.dispose()
  }
}

function rand(seed: number): number { return (Math.sin(seed * 127.1 + 311.7) * 43758.5453) % 1 }

export function updateAnimals(animals: THREE.Group[], dt: number, time: number, obstacles?: WorldObstacles, playerPosition?: THREE.Vector3): void {
  for (const animal of animals) {
    const ai = animal.userData.animalAI as AnimalRuntimeData | undefined
    const animation = animal.userData.animation as { legs?: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group; ankle?: THREE.Group }>; tail?: THREE.Group; head?: THREE.Group } | undefined
    if (!ai) continue
    let moving = false
    if (ai.wait > 0) ai.wait -= dt
    else {
      const dx = ai.target.x - animal.position.x, dz = ai.target.y - animal.position.z
      if (Math.hypot(dx, dz) < 0.3) {
        ai.wait = 2 + Math.abs(rand(time + animal.id)) * 5
        ai.target.set(ai.region[0] + Math.abs(rand(time + animal.id * 2)) * (ai.region[1] - ai.region[0]), ai.region[2] + Math.abs(rand(time + animal.id * 3)) * (ai.region[3] - ai.region[2]))
      } else {
        const desired = Math.atan2(dx, dz), delta = Math.atan2(Math.sin(desired - animal.rotation.y), Math.cos(desired - animal.rotation.y))
        animal.rotation.y += delta * Math.min(1, dt * 3)
        if (Math.abs(delta) < 1) {
          const previous = animal.position.clone()
          animal.position.x += Math.sin(animal.rotation.y) * ai.speed * dt; animal.position.z += Math.cos(animal.rotation.y) * ai.speed * dt
          if (obstacles) {
            const dynamic: WorldObstacles = { boxes: obstacles.boxes, circles: [...obstacles.circles, ...animals.filter((other) => other !== animal).map((other) => [other.position.x, other.position.z, 0.45] as [number, number, number]), ...(playerPosition ? [[playerPosition.x, playerPosition.z, 0.55] as [number, number, number]] : [])] }
            resolveWorldCollision(animal.position, 0.35, dynamic)
          }
          moving = animal.position.distanceTo(previous) > 0.001
        }
      }
    }
    ai.phase += moving ? dt * ai.speed * 6 : 0
    const grazing = !moving && ai.wait > 0 && Math.sin(time * 0.45 + animal.id * 1.7) > 0.35
    const clipActive = ai.clipController?.update(dt, moving, grazing) ?? false
    if (!clipActive) {
      animation?.legs?.forEach(({ pivot, side, knee, ankle }) => {
        const stride = Math.sin(ai.phase) * side
        pivot.rotation.x = moving ? stride * (animal.userData.species === 'chicken' ? 0.42 : 0.32) : pivot.rotation.x * 0.85
        const bend = moving ? Math.max(0, Math.cos(ai.phase) * side) * (animal.userData.species === 'cow' ? 0.42 : animal.userData.species === 'sheep' ? 0.35 : 0.28) : 0
        if (knee) knee.rotation.x = moving ? bend : knee.rotation.x * 0.82
        if (ankle) ankle.rotation.x = moving ? -bend * 0.38 - stride * 0.08 : ankle.rotation.x * 0.82
      })
      if (animation?.tail) { animation.tail.rotation.x = Math.sin(time * 2 + ai.phase) * 0.15; animation.tail.rotation.z = Math.sin(time * 1.3 + ai.phase) * 0.12 }
      if (animation?.head) animation.head.rotation.x = (animal.userData.species === 'sheep' ? 0.25 : 0.3) + (ai.wait > 0 ? Math.max(0, Math.sin(time * 0.6 + ai.phase)) * 0.35 : 0)
    }
    animal.position.y = ai.hop && moving ? Math.abs(Math.sin(ai.phase)) * 0.06 : 0
  }

  // Positional separation runs for every pair every frame, including animals at rest.
  // This prevents initial overlap and closes the gaps left by sequential AI updates.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < animals.length; i++) for (let j = i + 1; j < animals.length; j++) {
      const first = animals[i]!, second = animals[j]!
      const firstRadius = first.userData.species === 'cow' ? 0.66 : first.userData.species === 'sheep' ? 0.48 : 0.24
      const secondRadius = second.userData.species === 'cow' ? 0.66 : second.userData.species === 'sheep' ? 0.48 : 0.24
      const minDistance = firstRadius + secondRadius, dx = second.position.x - first.position.x, dz = second.position.z - first.position.z
      const distance = Math.hypot(dx, dz)
      if (distance >= minDistance) continue
      const angle = distance > 1e-5 ? Math.atan2(dz, dx) : (first.id * 17 + second.id * 31) % 628 / 100
      const overlap = (minDistance - distance) / 2, nx = Math.cos(angle), nz = Math.sin(angle)
      first.position.x -= nx * overlap; first.position.z -= nz * overlap
      second.position.x += nx * overlap; second.position.z += nz * overlap
      if (obstacles) {
        resolveWorldCollision(first.position, firstRadius, obstacles)
        resolveWorldCollision(second.position, secondRadius, obstacles)
      }
    }
  }
}
