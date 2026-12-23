import * as THREE from 'three'
import { createShepherdDog } from '../../../assets/animals'
import { ell, mat } from '../../../assets/core'

/** Immediate native placeholder shown while the detailed procedural Shepherd is generated. */
export function createGuardDogPlaceholder(): THREE.Group {
  const dog = new THREE.Group()
  dog.name = 'GuardDog_Shepherd_Loading'
  const tan = mat(0x9b6840, 0.92)
  const dark = mat(0x30231e, 0.92)
  const cream = mat(0xd8c6a5, 0.9)
  ell(dog, tan, [0.28, 0.32, 0.55], [0, 0.53, -0.05], 12)
  ell(dog, dark, [0.26, 0.25, 0.34], [0, 0.58, -0.22], 10)
  ell(dog, tan, [0.23, 0.34, 0.28], [0, 0.79, 0.34], 12)
  ell(dog, cream, [0.15, 0.11, 0.19], [0, 0.63, 0.52], 10)
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), tan)
    ear.position.set(side * 0.13, 1.03, 0.28)
    dog.add(ear)
  }
  for (const z of [0.32, -0.40]) for (const side of [-1, 1]) {
    const leg = new THREE.Group()
    leg.position.set(side * 0.18, 0.42, z)
    dog.add(leg)
    ell(leg, tan, [0.075, 0.23, 0.08], [0, -0.11, 0], 8)
    ell(leg, dark, [0.085, 0.07, 0.10], [0, -0.34, 0.02], 8)
  }
  dog.userData.assetId = 'animal.guard-dog.shepherd.placeholder'
  return dog
}

/** Thin farm-specific profile over the reusable Three.js Shepherd builder. */
export async function createGuardDog(seed = 71): Promise<THREE.Group> {
  return createShepherdDog(seed)
}
