import * as THREE from 'three'

export interface LimbEntry { pivot: THREE.Group; side: number }
export interface ArmEntry extends LimbEntry { forearm: THREE.Group; hand: THREE.Group }
export interface EyeEntry { group: THREE.Group; socket: THREE.Group }
export interface EyelidEntry { pivot: THREE.Group; side: number; role: 'upper' | 'lower' }

export interface FarmerMaterials {
  skin: THREE.MeshPhysicalMaterial
  skinLight: THREE.MeshPhysicalMaterial
  beard: THREE.MeshStandardMaterial
  hair: THREE.MeshStandardMaterial
  dark: THREE.MeshStandardMaterial
  mouth: THREE.MeshStandardMaterial
  shirt: THREE.MeshStandardMaterial
  denim: THREE.MeshStandardMaterial
  straw: THREE.MeshStandardMaterial
  leather: THREE.MeshPhysicalMaterial
  sole: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  stitch: THREE.MeshStandardMaterial
  shirtSeam: THREE.MeshStandardMaterial
  hatBand: THREE.MeshStandardMaterial
  eyeball: THREE.MeshPhysicalMaterial
  iris: THREE.MeshStandardMaterial
  pupil: THREE.MeshStandardMaterial
  cornea: THREE.MeshPhysicalMaterial
  eyelid: THREE.MeshPhysicalMaterial
  hairCard: THREE.MeshStandardMaterial
}

export interface FarmerRig {
  root: THREE.Group
  legs: LimbEntry[]
  arms: ArmEntry[]
  head: THREE.Group
  jaw: THREE.Group
  chest: THREE.Group
  torso: THREE.Group
  eyes: EyeEntry[]
  eyelids: { upper: EyelidEntry[]; lower: EyelidEntry[] }
  materials: FarmerMaterials
}

/** Legacy shape (kept for backwards compat on userData.animation). */
export interface LegacyAnimationData {
  legs: LimbEntry[]
  arms: ArmEntry[]
  head: THREE.Group
}