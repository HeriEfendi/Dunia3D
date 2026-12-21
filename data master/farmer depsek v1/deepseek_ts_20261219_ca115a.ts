import * as THREE from 'three'
import { createFarmer } from './factory'
import { FarmerAnimator, createFarmerAnimator } from './animation'
import { loadFarmer, loadFarmerGLB } from './loader'
import type { FarmerRig, FarmerMaterials } from './types'

export { createFarmer } from './factory'
export { FarmerAnimator, createFarmerAnimator } from './animation'
export { loadFarmer, loadFarmerGLB } from './loader'
export { createFarmerMaterials } from './materials'
export type { FarmerRig, FarmerMaterials, LoadedFarmer, LoadFarmerOptions } from './types'
export { IPD, EYE_Y, EYE_Z, EYEBALL_RADIUS } from './parts/eyes'

/**
 * Convenience wrapper: builds farmer + attaches an animator.
 * Returns the farmer group with `.userData.animator` and `.userData.update(dt)`.
 */
export function createAnimatedFarmer(options?: Parameters<typeof createFarmerAnimator>[1]): {
  farmer: THREE.Group
  animator: FarmerAnimator
  update: (dt: number) => void
} {
  const farmer = createFarmer()
  const rig = farmer.userData.animation.rig as FarmerRig
  const animator = createFarmerAnimator(rig, options)
  farmer.userData.animator = animator
  farmer.userData.update = (dt: number) => animator.update(dt)
  return {
    farmer,
    animator,
    update: (dt: number) => animator.update(dt),
  }
}