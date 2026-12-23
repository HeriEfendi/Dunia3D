import type * as THREE from 'three'
import { createAraHuman, createHumanoid } from '../../../../assets/humanoid'
import { FARMER_PROFILE } from './profile'

/** Assemble the procedural farmer from the shared humanoid character kit. Forward is +Z. */
export async function createFarmer(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  try {
    return await createAraHuman({
      name: 'Petani', seed: 312, gender: 'male', height: 0.68, muscle: 0.62, weight: 0.55,
      hair: 'short03', hairColor: '#3b3029', facialHair: 'full_beard', beardColor: '#555352',
      shirt: 'uniform_camp_shirt', shirtColor: '#81282a', pants: 'cargo_pants', pantsColor: '#263f61',
      shoes: 'combat_boots', hat: 'baseball_cap',
    }, onProgress)
  } catch (error) {
    console.error('Could not generate Ara farmer; using the local humanoid profile.', error)
    return createHumanoid(FARMER_PROFILE)
  }
}
