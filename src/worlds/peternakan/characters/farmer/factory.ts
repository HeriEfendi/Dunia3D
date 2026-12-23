import type * as THREE from 'three'
import { createCartoonHuman } from '../../../../assets/humanoid'

/** Prototype Roblox-style rounded cartoon farmer built on the shared humanoid cartoon kit. Forward is +Z. */
export async function createFarmer(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  onProgress?.('Menyiapkan petani kartun', 0.5)
  const farmer = createCartoonHuman({
    name: 'Petani',
    assetId: 'character.cartoon.farmer.v1',
    scale: 1.06,
    skinColor: '#e2ae86',
    hairColor: '#432f24',
    hairStyle: 'short',
    eyeColor: '#4a3121',
    browColor: '#3a281e',
    stubble: true,
    smile: 'smile',
    shirtColor: '#9e322c',
    shirtKind: 'plaid',
    pantsColor: '#2d4f78',
    pantsKind: 'denim',
    overalls: true,
    overallsColor: '#2d4f78',
    pocket: true,
    scarf: true,
    scarfColor: '#c94c38',
    shoesColor: '#4f3120',
    hat: 'straw',
    hatColor: '#d8b765',
    hatBandColor: '#7d3026',
    build: 'broad',
  })
  onProgress?.('Petani kartun siap', 1)
  return farmer
}
