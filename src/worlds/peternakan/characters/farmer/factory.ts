import type * as THREE from 'three'
import { createAraHuman, createHumanoid } from '../../../../assets/humanoid'
import { FARMER_PROFILE } from './profile'

/** Assemble the procedural farmer from the shared humanoid character kit. Forward is +Z. */
export async function createFarmer(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  try {
    return await createAraHuman({
      name: 'Petani', seed: 312, gender: 'male', height: 0.68, muscle: 0.62, weight: 0.55,
      hair: 'short03', hairColor: '#3b3029', facialHair: 'stubble', beardColor: '#4a3d34',
      shirt: 'school_shirt', shirtColor: '#8c3b2f', shirtPattern: 'linen',
      pants: 'baggy_jeans', pantsColor: '#2c4c70', pantsPattern: 'denim', pantsColor2: '#7d92ad',
      shoes: 'combat_boots', hat: 'none',
      accessories: ['belt', 'cowboy_hat'],
      garmentStyles: {
        cowboy_hat: { pattern: 'solid', color: '#c7a75d', color2: '#713027' },
      },
      carry: 'none',
    }, onProgress)
  } catch (error) {
    console.error('Could not generate Ara farmer; using the local humanoid profile.', error)
    return createHumanoid(FARMER_PROFILE)
  }
}
