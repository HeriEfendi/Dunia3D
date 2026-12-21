import * as THREE from 'three'
import { createFarmerMaterials } from './materials'
import { buildLegs } from './parts/legs'
import { buildHips, buildTorso } from './parts/torso'
import { buildArms } from './parts/arms'
import { buildHead } from './parts/head'
import { buildEyes } from './parts/eyes'
import { buildHair } from './parts/hair'
import { buildHat } from './parts/hat'
import type { FarmerRig } from './types'

export function createFarmer(): THREE.Group {
  const farmer = new THREE.Group()
  farmer.name = 'Farmer'

  const materials = createFarmerMaterials()

  const legs = buildLegs(farmer, materials)
  buildHips(farmer, materials)
  const { torso, chest } = buildTorso(farmer, materials)
  const arms = buildArms(farmer, materials)
  const head = buildHead(farmer, materials)
  const { eyes, eyelids } = buildEyes(head, materials)
  buildHair(head, materials)
  buildHat(head, materials)

  const rig: FarmerRig = {
    root: farmer,
    legs,
    arms,
    head,
    jaw: new THREE.Group(),
    chest,
    torso,
    eyes,
    eyelids,
    materials,
  }

  // Legacy-compatible shape on userData.animation (legs/arms/head preserved).
  farmer.userData.animation = {
    legs,
    arms,
    head,
    // Extended entries (safe to ignore for callers that only use legs/arms/head):
    chest,
    torso,
    jaw: rig.jaw,
    eyes,
    eyelids,
    materials,
    rig,
  }
  farmer.userData.assetId = 'character.farmer.v3'
  farmer.userData.forward = '+Z'
  farmer.userData.approximateHeight = 2.0
  farmer.userData.footOffset = 0.0

  return farmer
}