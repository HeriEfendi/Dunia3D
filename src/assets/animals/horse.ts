import type * as THREE from 'three'
import { createProceduralAnimal } from './procedural-runtime/runtime.js'

export const HORSE_COAT_VARIANTS = [
  { id: 'bay', name: 'Bay' },
  { id: 'darkbay', name: 'Dark Bay' },
  { id: 'chestnut', name: 'Chestnut' },
  { id: 'black', name: 'Black' },
  { id: 'grey', name: 'Grey' },
  { id: 'palomino', name: 'Palomino' },
  { id: 'dun', name: 'Dun' },
  { id: 'buckskin', name: 'Buckskin' },
] as const

/** Actual procedural-animals horse generator; one anatomical model, random coat and markings. */
export async function createHorse(
  seed = Math.floor(Math.random() * 1_000_000),
  position?: THREE.Vector3,
): Promise<THREE.Group> {
  const coat = HORSE_COAT_VARIANTS[Math.floor(Math.random() * HORSE_COAT_VARIANTS.length)]!
  const instance = await createProceduralAnimal('horse', { seed, variant: coat.id, quality: 'low', position })
  const horse = instance.object
  horse.name = `Horse_${coat.name.replace(/\s+/g, '')}`
  horse.userData.assetId = `animal.horse.${coat.id}.v1`
  horse.userData.variant = coat.id
  horse.userData.variantName = coat.name
  horse.userData.proceduralAnimal = instance
  horse.userData.dispose = () => instance.dispose()
  return horse
}
