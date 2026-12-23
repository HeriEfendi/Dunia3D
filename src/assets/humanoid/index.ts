export { createHumanoid } from './factory'
export { createAraHuman, ARA_HUMAN_ANIMATIONS, type AraHumanProfile } from './ara-human'
export { loadAraCharacterGLB, type LoadCharacterGLBOptions } from './glb-character'
export { loadHumanoid, loadHumanoidGLB } from './loader'
export type { LoadedHumanoid, LoadHumanoidOptions } from './loader'
export { createHumanoidAnimator, HumanoidAnimator } from './animation'
export {
  createHumanoidClipController,
  HUMANOID_UAL1_URL,
  HUMANOID_UAL2_URL,
  type HumanoidClipController,
} from './clip-retarget'
export {
  createHumanoidMaterials,
  makeFabricMaterial,
  makeFabricMaps,
  createSkinMaterial,
  makeSkinBumpTexture,
  createHairCardMaterial,
  makeHairCardTexture,
  makeMaterial,
} from './materials'
export { buildLegs } from './parts/legs'
export { buildTorso, TORSO_PROFILE } from './parts/torso'
export { buildArms } from './parts/arms'
export { buildHead, sculptHeadPoint } from './parts/head'
export { buildEyes, IPD, EYE_Y, EYE_Z, EYEBALL_RADIUS } from './parts/eyes'
export { buildHair } from './parts/hair'
export { buildHat } from './parts/hat'
export type {
  FabricKind,
  HumanoidAnimationRig,
  HumanoidAnimatorOptions,
  HumanoidEye,
  HumanoidEyelid,
  HumanoidLimb,
  HumanoidMaterials,
  HumanoidProfile,
} from './types'
