import * as THREE from 'three'
import { createFarmerMaterials } from './materials'
import { createFarmerAnimator } from './animation'
import type { FarmerAnimationRig } from './types'
import { buildLegs } from './parts/legs'
import { buildTorso } from './parts/torso'
import { buildArms } from './parts/arms'
import { buildHead } from './parts/head'
import { buildHat } from './parts/hat'
import { buildEyes } from './parts/eyes'
import { buildHair } from './parts/hair'

/** Assemble the procedural farmer from independent body-part builders. Forward is +Z. */
export function createFarmer(): THREE.Group {
  const farmer = new THREE.Group()
  farmer.name = 'Farmer'
  const materials = createFarmerMaterials()
  const legs = buildLegs(farmer, materials)
  const torso = buildTorso(farmer, materials)
  const arms = buildArms(farmer, materials)
  const head = buildHead(farmer, materials)
  const { eyes, eyelids } = buildEyes(head, materials.skinLight, materials.hair)
  buildHair(head, materials)
  buildHat(head, materials)
  const rig: FarmerAnimationRig = { root: farmer, legs, arms, head, torso, eyes, eyelids, materials }
  const animator = createFarmerAnimator(rig)
  farmer.userData.animation = { ...rig, rig, animator, update: (dt: number, moving = false) => animator.update(dt, moving) }
  farmer.userData.assetId = 'character.farmer.v3'
  farmer.userData.forward = '+Z'
  farmer.userData.approximateHeight = 1.88
  farmer.userData.footOffset = 0
  return farmer
}
