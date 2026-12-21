import * as THREE from 'three'
import { makeFabricMaterial } from './fabric'
import { createSkinMaterial } from './skin'
import { createHairCardMaterial } from './hair'
import { makeMaterial } from './basic'
import type { HumanoidMaterials, HumanoidProfile } from '../types'

export { makeFabricMaterial, makeFabricMaps } from './fabric'
export type { FabricKind } from './fabric'
export { createSkinMaterial, makeSkinBumpTexture } from './skin'
export { createHairCardMaterial, makeHairCardTexture } from './hair'
export { makeMaterial } from './basic'

export function createHumanoidMaterials(profile: Partial<HumanoidProfile> = {}): HumanoidMaterials {
  return {
    skin: createSkinMaterial(profile.skinColor ?? 0xb87955),
    skinLight: createSkinMaterial(profile.skinLightColor ?? 0xc58965, true),
    beard: makeMaterial(profile.beardColor ?? 0x555352, 0.96),
    beardHighlight: makeMaterial(profile.beardHighlightColor ?? 0x605e5c, 0.98),
    hair: makeMaterial(profile.hairColor ?? 0x3b3029, 0.92),
    hairCard: createHairCardMaterial(profile.hairColor ?? 0x3b3029),
    dark: makeMaterial(0x211a17, 0.7),
    mouth: makeMaterial(0x51352f, 0.9),
    shirt: makeFabricMaterial(profile.shirtKind ?? 'plaid', profile.shirtColor),
    denim: makeFabricMaterial(profile.pantsKind ?? 'denim', profile.pantsColor),
    straw: makeFabricMaterial('straw', profile.strawColor),
    leather: new THREE.MeshPhysicalMaterial({
      color: profile.leatherColor ?? 0x57351f,
      roughness: 0.56,
      clearcoat: 0.08,
      clearcoatRoughness: 0.72,
    }),
    sole: makeMaterial(profile.soleColor ?? 0x28231f, 0.88),
    metal: new THREE.MeshStandardMaterial({
      color: profile.metalColor ?? 0xb28a42,
      roughness: 0.32,
      metalness: 0.58,
    }),
    stitch: makeMaterial(profile.stitchColor ?? 0x8ea0b8, 0.92),
    hatBand: makeMaterial(profile.hatBandColor ?? 0x713027, 0.86),
  }
}
