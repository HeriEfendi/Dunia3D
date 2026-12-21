import * as THREE from 'three'
import { createFarmer } from './factory'
import type { LoadedFarmer, LoadFarmerOptions } from './types'

/** Load licensed GLB when supplied; otherwise return the fully procedural farmer. */
export async function loadFarmer(options: LoadFarmerOptions = {}): Promise<LoadedFarmer> {
  assertNotAborted(options.signal)
  if (options.glbUrl) {
    try {
      const manager = new THREE.LoadingManager()
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      const gltf = await new GLTFLoader(manager).loadAsync(options.glbUrl)
      assertNotAborted(options.signal)
      const high = gltf.scene; high.name = 'FarmerGLB_High'
      prepareModel(high)
      const group = options.lod === false ? high : makeLod(high, options.lodDistance ?? 28)
      group.name = 'FarmerGLB'
      group.userData.assetId = 'character.farmer.glb'
      group.userData.animations = gltf.animations
      return { group, animations: gltf.animations, source: 'glb', dispose: () => disposeTree(group) }
    } catch (error) {
      if (options.signal?.aborted || options.fallbackToProcedural === false) throw error
    }
  }
  if (options.fallbackToProcedural === false) throw new Error('GLB loading was required but no usable GLB was provided.')
  const model = createFarmer()
  const group = options.lod === false ? model : makeLod(model, options.lodDistance ?? 28)
  group.name = 'FarmerProcedural'
  return { group, animations: [], source: 'procedural', dispose: () => disposeTree(group) }
}

export async function loadFarmerGLB(url: string): Promise<THREE.Group> {
  const loaded = await loadFarmer({ glbUrl: url, fallbackToProcedural: false, lod: false })
  loaded.group.userData.animations = loaded.animations
  return loaded.group as THREE.Group
}

function makeLod(high: THREE.Group, distance: number): THREE.LOD {
  const lod = new THREE.LOD(); lod.name = 'FarmerLOD'; lod.addLevel(high, 0)
  const low = new THREE.Group(); low.name = 'Farmer_LowLOD'
  const skin = new THREE.MeshStandardMaterial({ color: 0xb87955, roughness: 0.9 })
  const shirt = new THREE.MeshStandardMaterial({ color: 0x81282a, roughness: 1 })
  const denim = new THREE.MeshStandardMaterial({ color: 0x263f61, roughness: 1 })
  const straw = new THREE.MeshStandardMaterial({ color: 0xc7a75d, roughness: 1 })
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, sx: number, sy: number, sz: number) => {
    const mesh = new THREE.Mesh(geo, mat); mesh.position.y = y; mesh.scale.set(sx, sy, sz); low.add(mesh)
  }
  add(new THREE.CapsuleGeometry(0.12, 0.38, 3, 6), denim, 0.48, 0.8, 1, 0.8)
  add(new THREE.CapsuleGeometry(0.15, 0.35, 3, 6), shirt, 1.17, 1, 1, 0.72)
  add(new THREE.SphereGeometry(0.12, 8, 6), skin, 1.55, 1, 1, 0.85)
  add(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 8), straw, 1.72, 1, 1, 1)
  lod.addLevel(low, distance)
  return lod
}

function prepareModel(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; object.frustumCulled = true }
  })
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Loading farmer was aborted.', 'AbortError')
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
      material.dispose()
    }
  })
}
