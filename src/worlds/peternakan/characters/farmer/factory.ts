import type * as THREE from 'three'
import { createHumanoid } from '../../../../assets/humanoid'
import { FARMER_PROFILE } from './profile'

/** Assemble the procedural farmer from the shared humanoid character kit. Forward is +Z. */
export function createFarmer(): THREE.Group {
  return createHumanoid(FARMER_PROFILE)
}
