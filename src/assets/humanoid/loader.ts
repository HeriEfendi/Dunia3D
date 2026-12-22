import * as THREE from 'three'
import { createHumanoid } from './factory'
import type { HumanoidProfile } from './types'

export interface LoadHumanoidOptions {
  glbUrl?: string
  fallbackToProcedural?: boolean
  signal?: AbortSignal
  lod?: boolean
  lodDistance?: number
}

export interface LoadedHumanoid {
  group: THREE.Object3D
  animations: THREE.AnimationClip[]
  source: 'glb' | 'procedural'
  dispose: () => void
}

/**
 * Reusable GLB-first loader with procedural fallback and optional distance LOD
 * driven directly by a `HumanoidProfile`.
 */
export async function loadHumanoid(
  profile: HumanoidProfile,
  options: LoadHumanoidOptions = {},
): Promise<LoadedHumanoid> {
  assertNotAborted(profile.name, options.signal)
  if (options.glbUrl) {
    try {
      const manager = new THREE.LoadingManager()
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      const gltf = await new GLTFLoader(manager).loadAsync(options.glbUrl)
      assertNotAborted(profile.name, options.signal)
      const high = gltf.scene
      high.name = `${profile.name}GLB_High`
      prepareModel(high)
      const group = options.lod === false ? high : makeHumanoidLod(high, profile, options.lodDistance ?? 28)
      group.name = `${profile.name}GLB`
      group.userData.assetId = `${profile.assetId}.glb`
      group.userData.animations = gltf.animations
      return { group, animations: gltf.animations, source: 'glb', dispose: () => disposeTree(group) }
    } catch (error) {
      if (options.signal?.aborted || options.fallbackToProcedural === false) throw error
    }
  }
  if (options.fallbackToProcedural === false) {
    throw new Error(`GLB loading was required for ${profile.name} but no usable GLB was provided.`)
  }
  const model = createHumanoid(profile)
  const group = options.lod === false ? model : makeHumanoidLod(model, profile, options.lodDistance ?? 28)
  group.name = `${profile.name}Procedural`
  return { group, animations: [], source: 'procedural', dispose: () => disposeTree(group) }
}

export async function loadHumanoidGLB(profile: HumanoidProfile, url: string): Promise<THREE.Group> {
  const loaded = await loadHumanoid(profile, { glbUrl: url, fallbackToProcedural: false, lod: false })
  loaded.group.userData.animations = loaded.animations
  return loaded.group as THREE.Group
}

function makeHumanoidLod(high: THREE.Group, profile: HumanoidProfile, distance: number): THREE.LOD {
  const lod = new THREE.LOD()
  lod.name = `${profile.name}LOD`
  lod.addLevel(high, 0)

  const low = new THREE.Group()
  low.name = `${profile.name}_LowLOD`
  const skin = new THREE.MeshStandardMaterial({ color: profile.skinColor ?? 0xb87955, roughness: 0.9 })
  const shirt = new THREE.MeshStandardMaterial({ color: profile.shirtColor ?? '#81282a', roughness: 1 })
  const pants = new THREE.MeshStandardMaterial({ color: profile.pantsColor ?? '#263f61', roughness: 1 })
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, sx: number, sy: number, sz: number) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = y
    mesh.scale.set(sx, sy, sz)
    low.add(mesh)
  }
  add(new THREE.CapsuleGeometry(0.12, 0.38, 3, 6), pants, 0.48, 0.8, 1, 0.8)
  add(new THREE.CapsuleGeometry(0.15, 0.35, 3, 6), shirt, 1.17, 1, 1, 0.72)
  add(new THREE.SphereGeometry(0.12, 8, 6), skin, 1.55, 1, 1, 0.85)
  if (profile.hat !== 'none') {
    const straw = new THREE.MeshStandardMaterial({ color: profile.strawColor ?? '#c7a75d', roughness: 1 })
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 8), straw, 1.72, 1, 1, 1)
  }
  if (profile.scale && profile.scale !== 1) low.scale.setScalar(profile.scale)
  lod.addLevel(low, distance)
  return lod
}

function prepareModel(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
      object.frustumCulled = true
    }
  })
}

function assertNotAborted(name: string, signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException(`Loading ${name} was aborted.`, 'AbortError')
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose()
      }
      material.dispose()
    }
  })
}
