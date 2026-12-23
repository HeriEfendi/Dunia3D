import * as THREE from 'three'
import { createShepherdDog } from '../../../assets/animals'

/** Thin farm-specific profile over the reusable Three.js Shepherd builder. */
export async function createGuardDog(seed = 71): Promise<THREE.Group> {
  return createShepherdDog(seed)
}
