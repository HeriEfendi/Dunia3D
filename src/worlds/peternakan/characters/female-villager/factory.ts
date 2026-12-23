import type * as THREE from 'three'
import { createCartoonHuman } from '../../../../assets/humanoid'

/** Prototype Roblox-style rounded cartoon female villager built on the shared humanoid cartoon kit. Forward is +Z. */
export async function createFemaleVillager(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  onProgress?.('Menyiapkan warga kartun', 0.5)
  const villager = createCartoonHuman({
    name: 'Warga Perempuan',
    assetId: 'character.cartoon.female-villager.v1',
    scale: 0.96,
    skinColor: '#eec09c',
    hairColor: '#523426',
    hairStyle: 'long',
    eyeColor: '#463022',
    browColor: '#462c20',
    blush: true,
    lashes: true,
    smile: 'smile',
    shirtColor: '#c85b72',
    shirtKind: 'plain',
    pantsColor: '#405f84',
    pantsKind: 'denim',
    shoesColor: '#5a3a2c',
    beltColor: '#462c20',
    hat: 'none',
    build: 'slim',
  })
  onProgress?.('Warga kartun siap', 1)
  return villager
}
