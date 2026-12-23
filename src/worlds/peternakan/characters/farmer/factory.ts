import type * as THREE from 'three'
import { createAraHuman, createHumanoid, loadAraCharacterGLB } from '../../../../assets/humanoid'
import { FARMER_PROFILE } from './profile'

const FARMER_GLB_URL = new URL('models/characters/farmer.glb', document.baseURI).href

/** Load the pre-baked farmer GLB with a reusable solid straw hat, falling back cleanly if unavailable. */
export async function createFarmer(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  try {
    return await loadAraCharacterGLB({
      url: FARMER_GLB_URL,
      name: 'Petani',
      assetId: 'character.ara.petani.v1',
      strawHat: true,
      hatProfile: FARMER_PROFILE,
      hatOffset: [0, 0.095, 0.015],
      hatScale: 1.08,
      hatRotationX: -0.04,
      onProgress,
    })
  } catch (glbError) {
    console.warn('Could not load pre-baked farmer GLB; falling back to Ara3D runtime.', glbError)
  }

  try {
    return await createAraHuman({
      name: 'Petani', seed: 312, gender: 'male', height: 0.68, muscle: 0.62, weight: 0.55,
      hair: 'short01', hairColor: '#3b3029', facialHair: 'stubble', beardColor: '#4a3d34',
      shirt: 'school_shirt', shirtColor: '#8c3b2f', shirtPattern: 'linen',
      pants: 'baggy_jeans', pantsColor: '#2c4c70', pantsPattern: 'denim', pantsColor2: '#7d92ad',
      shoes: 'shoes01', hat: 'none',
      accessories: ['belt'],
      carry: 'none',
    }, onProgress)
  } catch (error) {
    console.error('Could not generate Ara farmer; using the local humanoid profile.', error)
    return createHumanoid(FARMER_PROFILE)
  }
}
