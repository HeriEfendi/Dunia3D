import * as THREE from 'three'
import { makeFabricMaterial } from './fabric'
import { createSkinMaterial } from './skin'
import { createHairCardMaterial } from './hair'
import { makeMaterial } from './basic'
import type { FarmerMaterials } from '../types'

export { makeFabricMaterial, makeFabricMaps } from './fabric'
export type { FabricKind } from './fabric'
export { createSkinMaterial, makeSkinBumpTexture } from './skin'
export { createHairCardMaterial, makeHairCardTexture } from './hair'
export { makeMaterial } from './basic'

export function createFarmerMaterials(): FarmerMaterials {
  return {
    skin: createSkinMaterial(0xb87955), skinLight: createSkinMaterial(0xc58965, true),
    beard: makeMaterial(0x555352, 0.96), beardHighlight: makeMaterial(0x605e5c, 0.98),
    hair: makeMaterial(0x3b3029, 0.92), hairCard: createHairCardMaterial(), dark: makeMaterial(0x211a17, 0.7), mouth: makeMaterial(0x51352f, 0.9),
    shirt: makeFabricMaterial('plaid'), denim: makeFabricMaterial('denim'), straw: makeFabricMaterial('straw'),
    leather: new THREE.MeshPhysicalMaterial({ color: 0x57351f, roughness: 0.56, clearcoat: 0.08, clearcoatRoughness: 0.72 }),
    sole: makeMaterial(0x28231f, 0.88), metal: new THREE.MeshStandardMaterial({ color: 0xb28a42, roughness: 0.32, metalness: 0.58 }),
    stitch: makeMaterial(0x8ea0b8, 0.92), hatBand: makeMaterial(0x713027, 0.86),
  }
}
