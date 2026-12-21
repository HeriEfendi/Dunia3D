import type * as THREE from 'three'
import type {
  HumanoidAnimationRig,
  HumanoidAnimatorOptions,
  HumanoidEye,
  HumanoidEyelid,
  HumanoidLimb,
  HumanoidMaterials,
} from '../../../../assets/humanoid'

export type FarmerLimb = HumanoidLimb
export type FarmerEye = HumanoidEye
export type FarmerEyelid = HumanoidEyelid
export type FarmerAnimationRig = HumanoidAnimationRig
export type FarmerAnimatorOptions = HumanoidAnimatorOptions
export type FarmerMaterials = HumanoidMaterials

export interface LoadFarmerOptions {
  glbUrl?: string
  fallbackToProcedural?: boolean
  signal?: AbortSignal
  lod?: boolean
  lodDistance?: number
}

export interface LoadedFarmer {
  group: THREE.Object3D
  animations: THREE.AnimationClip[]
  source: 'glb' | 'procedural'
  dispose: () => void
}
