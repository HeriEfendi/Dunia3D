import * as THREE from 'three'
import { createChicken } from './Chicken'

/** Goose preset reusing the shared avian body, wings, legs, and bill builder through Chicken. */
export function createGoose(variant = 0): THREE.Group {
  const goose = createChicken(variant)
  goose.name = `Goose_${variant + 1}`
  goose.scale.set(1.48, 1.16, 1.38)
  goose.userData.assetId = `animal.goose.v${variant + 1}`
  goose.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue
      const color = material.color.getHex()
      if (color === 0xaa5824 || color === 0x7b3a12 || color === 0x3b1f10 || color === 0xf4f0e8 || color === 0xd8cfbe) material.color.set(0xf0eee7)
      else if (color === 0x202d1d) material.color.set(0x4b4a43)
      else if (color === 0xe69f22) material.color.set(0xe69f22)
      else if (color === 0xc4282b) material.color.set(0xe4e0d7)
    }
  })
  return goose
}
