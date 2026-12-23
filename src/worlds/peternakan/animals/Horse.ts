import * as THREE from 'three'
import { createHorse as createHorseAsset } from '../../../assets/animals'

/** World-level horse uses one silhouette and a seeded random coat variant. */
export async function createHorse(seed = 71, position?: THREE.Vector3): Promise<THREE.Group> {
  return createHorseAsset(seed, position)
}
