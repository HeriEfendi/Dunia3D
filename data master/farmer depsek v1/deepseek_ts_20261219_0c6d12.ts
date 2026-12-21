import * as THREE from 'three'
import { createFarmer } from './factory'

export interface LoadFarmerOptions {
  glbUrl?: string
  fallbackToProcedural?: boolean
  signal?: AbortSignal
}

export interface LoadedFarmer {
  group: THREE.Group
  animations: THREE.AnimationClip[]
  source: 'glb' | 'procedural'
  dispose: () => void
}

export async function loadFarmer(options: LoadFarmerOptions = {}): Promise<LoadedFarmer> {
  if (options.glbUrl) {
    try {
      return await loadGLB(options.glbUrl, options.signal)
    } catch (error) {
      if (!options.fallbackToProcedural) throw error
      console.warn('[farmer] GLB failed, using procedural fallback:', error)
    }
  }
  return loadProcedural()
}

async function loadGLB(url: string, signal?: AbortSignal): Promise<LoadedFarmer> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const loader = new GLTFLoader()

  if (signal?.aborted) throw new Error('loadFarmer aborted before load')

  const gltf = await loader.loadAsync(url)
  const group = gltf.scene
  group.name = 'FarmerGLB'

  group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
      object.frustumCulled = true
    }
  })

  group.userData.assetId = 'character.farmer.glb'
  group.userData.animations = gltf.animations

  const dispose = () => {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        const mats = Array.isArray(object.material) ? object.material : [object.material]
        for (const mat of mats) {
          for (const key of Object.keys(mat) as Array<keyof typeof mat>) {
            const val = (mat as any)[key]
            if (val instanceof THREE.Texture) val.dispose()
          }
          mat.dispose()
        }
      }
    })
  }

  return { group, animations: gltf.animations, source: 'glb', dispose }
}

function loadProcedural(): LoadedFarmer {
  const group = createFarmer()
  return {
    group,
    animations: [],
    source: 'procedural',
    dispose: () => {
      // Procedural textures are module-cached (kept alive on purpose).
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
        }
      })
    },
  }
}

/** Backwards-compatible alias used by the previous Farmer.ts. */
export async function loadFarmerGLB(url: string): Promise<THREE.Group> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const gltf = await new GLTFLoader().loadAsync(url)
  const model = gltf.scene
  model.name = 'FarmerGLB'
  model.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })
  model.userData.assetId = 'character.farmer.glb'
  model.userData.animations = gltf.animations
  return model
}