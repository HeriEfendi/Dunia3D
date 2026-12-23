import * as THREE from 'three'
import { createSheep } from './Sheep'

/** Farm-dog preset reusing the existing quadruped builder, with a short coat palette. */
export function createGuardDog(variant = 0): THREE.Group {
  const dog = createSheep()
  dog.name = `GuardDog_${variant + 1}`
  dog.scale.set(0.72, 0.72, 0.82)
  dog.userData.assetId = `animal.guard-dog.v${variant + 1}`
  dog.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
      object.material.color.set(variant % 2 === 0 ? 0x9a7048 : 0x4b3a2c)
    }
  })
  return dog
}
