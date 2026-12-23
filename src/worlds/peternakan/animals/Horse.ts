import * as THREE from 'three'
import { createCow } from './Cow'

/** Reuses the quadruped body/leg builder and adapts the silhouette for a farm horse. */
export function createHorse(variant = 0): THREE.Group {
  const horse = createCow(variant)
  horse.name = `Horse_${variant + 1}`
  horse.scale.set(1.2, 1.12, 1.35)
  horse.userData.assetId = `animal.horse.v${variant + 1}`
  horse.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) if (material instanceof THREE.MeshStandardMaterial) {
      material.color.set(variant % 2 === 0 ? 0x70472f : 0x9a653c)
    }
  })
  return horse
}
