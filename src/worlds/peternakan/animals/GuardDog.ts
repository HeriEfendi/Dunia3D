import * as THREE from 'three'
import { createShepherdDog } from '../../../assets/animals'

/** Thin farm-specific profile over the reusable Three.js Shepherd builder. */
export function createGuardDog(seed = 71): THREE.Group {
  const dog = createShepherdDog(seed)
  dog.name = `GuardDog_Shepherd_${seed}`
  dog.userData.assetId = `animal.guard-dog.shepherd.${seed}`
  return dog
}
