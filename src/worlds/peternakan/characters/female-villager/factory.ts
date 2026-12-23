import type * as THREE from 'three'
import { createAraHuman, createHumanoid } from '../../../../assets/humanoid'
import { FEMALE_VILLAGER_PROFILE } from './profile'

/** Build a female villager from the shared humanoid kit. Forward is +Z. */
export async function createFemaleVillager(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  try {
    return await createAraHuman({
      name: 'Warga Perempuan', seed: 821, gender: 'female', height: 0.48, muscle: 0.38, weight: 0.46,
      hair: 'long01', hairColor: '#4b2f25', shirt: 'silk_blouse', shirtColor: '#b94f63',
      pants: 'trousers', pantsColor: '#405a7a', shoes: 'shoes03',
    }, onProgress)
  } catch (error) {
    console.error('Could not generate Ara villager; using the local humanoid profile.', error)
    return createHumanoid(FEMALE_VILLAGER_PROFILE)
  }
}
