import * as THREE from 'three'
import { createSheep } from './Sheep'

/** Barn-cat preset reusing the existing quadruped builder at a compact scale. */
export function createBarnCat(variant = 0): THREE.Group {
  const cat = createSheep()
  cat.name = `BarnCat_${variant + 1}`
  cat.scale.set(0.48, 0.46, 0.58)
  cat.userData.assetId = `animal.barn-cat.v${variant + 1}`
  cat.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
      object.material.color.set(variant % 2 === 0 ? 0x77716b : 0xd1a15f)
    }
  })
  return cat
}
