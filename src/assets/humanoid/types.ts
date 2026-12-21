import type * as THREE from 'three'

export interface HumanoidLimb {
  pivot: THREE.Group
  side: number
  elbow?: THREE.Group
  wrist?: THREE.Group
  knee?: THREE.Group
  ankle?: THREE.Group
}

export interface HumanoidEye {
  group: THREE.Group
  socket: THREE.Group
}

export interface HumanoidEyelid {
  pivot: THREE.Group
  side: number
  role: 'upper' | 'lower'
}

export interface HumanoidAnimationRig {
  root: THREE.Group
  legs: HumanoidLimb[]
  arms: HumanoidLimb[]
  head: THREE.Group
  torso?: THREE.Group
  jaw?: THREE.Group
  eyes?: HumanoidEye[]
  eyelids?: { upper: HumanoidEyelid[]; lower: HumanoidEyelid[] }
  materials?: HumanoidMaterials
}

export interface HumanoidAnimatorOptions {
  breathingRate?: number
  headSwayAmount?: number
  blinkIntervalMin?: number
  blinkIntervalMax?: number
  blinkDuration?: number
}

export interface HumanoidMaterials {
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

export type FabricKind = 'plaid' | 'denim' | 'straw' | 'plain'

/** Declarative character appearance & outfit profile consumed by `createHumanoid(profile)`. */
export interface HumanoidProfile {
  name: string
  assetId: string
  approximateHeight?: number
  scale?: number
  skinColor?: number
  skinLightColor?: number
  hairColor?: number
  beardColor?: number
  beardHighlightColor?: number
  irisColor?: number
  shirtKind?: FabricKind
  shirtColor?: string
  pantsKind?: FabricKind
  pantsColor?: string
  leatherColor?: number
  soleColor?: number
  metalColor?: number
  stitchColor?: number
  hatBandColor?: number
  strawColor?: string
  /** Toggle modular clothing/hair accessories without rebuilding body parts. */
  overalls?: boolean
  scarf?: boolean
  pocket?: boolean
  hairCap?: boolean
  /** Add a longer back hair silhouette using the shared hair material and loft builder. */
  longHair?: boolean
  sideburns?: boolean
  mustache?: boolean
  beard?: boolean
  hat?: 'straw' | 'none'
}
