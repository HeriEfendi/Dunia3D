import type * as THREE from 'three'
import { loadHumanoid, loadHumanoidGLB } from '../../../../assets/humanoid'
import { FARMER_PROFILE } from './profile'
import type { LoadedFarmer, LoadFarmerOptions } from './types'

/** Load farmer GLB when supplied; otherwise return the procedural farmer from the shared humanoid loader. */
export function loadFarmer(options: LoadFarmerOptions = {}): Promise<LoadedFarmer> {
  return loadHumanoid(FARMER_PROFILE, options)
}

export function loadFarmerGLB(url: string): Promise<THREE.Group> {
  return loadHumanoidGLB(FARMER_PROFILE, url)
}
