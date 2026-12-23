import type * as THREE from 'three'
import { createProceduralAnimal } from './procedural-runtime/runtime.js'

/** Actual procedural-animals Shepherd dog; source-generated model, no GLB. */
export async function createShepherdDog(
  seed = Math.floor(Math.random() * 1_000_000),
  position?: THREE.Vector3,
): Promise<THREE.Group> {
  const instance = await createProceduralAnimal('dog', { seed, variant: 'shepherd', quality: 'low', position })
  const dog = instance.object
  dog.name = 'GuardDog_Shepherd'
  dog.userData.assetId = 'animal.guard-dog.shepherd.v1'
  dog.userData.variant = 'shepherd'
  dog.userData.proceduralAnimal = instance
  dog.userData.dispose = () => instance.dispose()
  return dog
}
