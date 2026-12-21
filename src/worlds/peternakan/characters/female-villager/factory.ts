import type * as THREE from 'three'
import { createHumanoid } from '../../../../assets/humanoid'
import { FEMALE_VILLAGER_PROFILE } from './profile'

/** Build a female villager from the shared humanoid kit. Forward is +Z. */
export function createFemaleVillager(): THREE.Group {
  return createHumanoid(FEMALE_VILLAGER_PROFILE)
}
