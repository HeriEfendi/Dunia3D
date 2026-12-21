import type * as THREE from 'three'

export interface FarmerLimb {
  pivot: THREE.Group
  side: number
  elbow?: THREE.Group
  wrist?: THREE.Group
  knee?: THREE.Group
  ankle?: THREE.Group
}
export interface FarmerEye { group: THREE.Group; socket: THREE.Group }
export interface FarmerEyelid { pivot: THREE.Group; side: number; role: 'upper' | 'lower' }
export interface FarmerAnimationRig {
  root: THREE.Group
  legs: FarmerLimb[]
  arms: FarmerLimb[]
  head: THREE.Group
  torso?: THREE.Group
  jaw?: THREE.Group
  eyes?: FarmerEye[]
  eyelids?: { upper: FarmerEyelid[]; lower: FarmerEyelid[] }
  materials?: FarmerMaterials
}
export interface LoadFarmerOptions { glbUrl?: string; fallbackToProcedural?: boolean; signal?: AbortSignal; lod?: boolean; lodDistance?: number }
export interface LoadedFarmer { group: THREE.Object3D; animations: THREE.AnimationClip[]; source: 'glb' | 'procedural'; dispose: () => void }
export interface FarmerAnimatorOptions { breathingRate?: number; headSwayAmount?: number; blinkIntervalMin?: number; blinkIntervalMax?: number; blinkDuration?: number }
export interface FarmerMaterials {
  skin: THREE.MeshPhysicalMaterial
  skinLight: THREE.MeshPhysicalMaterial
  beard: THREE.MeshStandardMaterial
  beardHighlight: THREE.MeshStandardMaterial
  hair: THREE.MeshStandardMaterial
  hairCard: THREE.MeshStandardMaterial
  dark: THREE.MeshStandardMaterial
  mouth: THREE.MeshStandardMaterial
  shirt: THREE.MeshStandardMaterial
  denim: THREE.MeshStandardMaterial
  straw: THREE.MeshStandardMaterial
  leather: THREE.MeshPhysicalMaterial
  sole: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  stitch: THREE.MeshStandardMaterial
  hatBand: THREE.MeshStandardMaterial
}
