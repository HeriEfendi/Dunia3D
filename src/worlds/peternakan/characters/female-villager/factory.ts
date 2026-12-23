import type * as THREE from 'three'
import { createCartoonHuman } from '../../../../assets/humanoid'

/** Roblox-LEGO style rounded cartoon female farmer (Farmer Ani vibe) with caping hat and overalls. Forward is +Z. */
export async function createFemaleVillager(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  onProgress?.('Menyiapkan warga kartun', 0.5)
  const villager = createCartoonHuman({
    name: 'Warga Perempuan',
    assetId: 'character.cartoon.female-villager.v1',
    scale: 0.98,
    skinColor: '#f0c098',
    hairColor: '#523426',
    hairStyle: 'long',
    eyeColor: '#3a2417',
    browColor: '#462c20',
    blush: true,
    lashes: true,
    expression: 'happy',
    shirtColor: '#d14338',
    shirtKind: 'plaid',
    pantsColor: '#3498db',
    pantsKind: 'denim',
    overalls: true,
    overallsColor: '#2e7bb8',
    pocket: true,
    gloveColor: '#f1c40f',
    handStyle: 'lego-c',
    shoesColor: '#694026',
    hat: 'caping',
    hatColor: '#e2c278',
    hatBandColor: '#916336',
    build: 'regular',
  })
  onProgress?.('Warga kartun siap', 1)
  return villager
}
