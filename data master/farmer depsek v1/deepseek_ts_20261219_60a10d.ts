import * as THREE from 'three'
import { makeFabricMaterial } from './fabric'
import { createSkinMaterial, createEyelidMaterial } from './skin'
import { makeHairCardTexture } from './hair'
import type { FarmerMaterials } from '../types'

function simple(color: number, roughness = 0.75, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

export function createFarmerMaterials(): FarmerMaterials {
  const hairCardTex = makeHairCardTexture()

  return {
    skin: createSkinMaterial(0xb87955, false),
    skinLight: createSkinMaterial(0xc58965, true),
    beard: simple(0x55585a, 0.96),
    hair: simple(0x3b3029, 0.92),
    dark: simple(0x211a17, 0.7),
    mouth: simple(0x51352f, 0.9),
    shirt: makeFabricMaterial('plaid'),
    denim: makeFabricMaterial('denim'),
    straw: makeFabricMaterial('straw'),
    leather: new THREE.MeshPhysicalMaterial({
      color: 0x57351f,
      roughness: 0.56,
      metalness: 0,
      clearcoat: 0.08,
      clearcoatRoughness: 0.72,
    }),
    sole: simple(0x28231f, 0.88),
    metal: new THREE.MeshStandardMaterial({ color: 0xb28a42, roughness: 0.32, metalness: 0.58 }),
    stitch: simple(0x8ea0b8, 0.92),
    shirtSeam: simple(0xd18b82, 0.95),
    hatBand: simple(0x713027, 0.86),
    eyeball: new THREE.MeshPhysicalMaterial({
      color: 0xe9e0d2,
      roughness: 0.18,
      clearcoat: 0.8,
      clearcoatRoughness: 0.08,
    }),
    iris: simple(0x65432c, 0.42),
    pupil: simple(0x08080a, 0.3),
    cornea: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.12,
      roughness: 0.02,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
    eyelid: createEyelidMaterial(0xa96848),
    hairCard: new THREE.MeshStandardMaterial({
      map: hairCardTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.75,
      metalness: 0,
    }),
  }
}