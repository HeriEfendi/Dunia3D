import * as THREE from 'three'
import { createChicken } from './Chicken'

/** Duck preset reusing the shared avian body, wings, legs, and bill builder through Chicken. */
export function createDuck(variant = 0): THREE.Group {
  const duck = createChicken(variant)
  duck.name = `Duck_${variant + 1}`
  duck.scale.set(1.12, 0.9, 1.18)
  duck.userData.assetId = `animal.duck.v${variant + 1}`
  duck.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue
      const color = material.color.getHex()
      if (color === 0xf4f0e8 || color === 0xd8cfbe) material.color.set(variant % 2 === 0 ? 0x6f8050 : 0xeee5d2)
      else if (color === 0xe69f22) material.color.set(0xe69f22)
      else if (color === 0xc4282b) material.color.set(0x6f8050)
    }
  })
  return duck
}
