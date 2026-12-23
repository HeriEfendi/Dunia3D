import type * as THREE from 'three'
import { createCartoonHuman } from '../../../../assets/humanoid'

/** Roblox-LEGO style rounded cartoon farmer with caping hat, work gloves, and C-grip hands. Forward is +Z. */
export async function createFarmer(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  onProgress?.('Menyiapkan petani kartun', 0.5)
  const farmer = createCartoonHuman({
    name: 'Petani',
    assetId: 'character.cartoon.farmer.v1',
    scale: 1.06,
    skinColor: '#e8b588',
    hairColor: '#432f24',
    hairStyle: 'short',
    eyeColor: '#3a2417',
    browColor: '#3a281e',
    stubble: true,
    expression: 'happy',
    shirtColor: '#c0392b',
    shirtKind: 'plaid',
    pantsColor: '#2d76b8',
    pantsKind: 'denim',
    overalls: true,
    overallsColor: '#2d76b8',
    pocket: true,
    scarf: true,
    scarfColor: '#d35400',
    gloveColor: '#f1c40f',
    handStyle: 'lego-c',
    shoesColor: '#5c3a21',
    hat: 'caping',
    hatColor: '#dcb96c',
    hatBandColor: '#8d5e31',
    build: 'broad',
  })
  onProgress?.('Petani kartun siap', 1)
  return farmer
}
