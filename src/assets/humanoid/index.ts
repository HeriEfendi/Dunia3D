export { createHumanoid } from './factory'
export { loadHumanoid, loadHumanoidGLB } from './loader'
export type { LoadedHumanoid, LoadHumanoidOptions } from './loader'
export { loadRiggedHumanoid } from './rigged-loader'
export type { RiggedHumanoidProfile } from './rigged-loader'
export { FARMHAND_LOCOMOTION_CLIPS, RUNNING_CLIP, WALKING_CLIP } from './animations/farmhand'
export { createHumanoidAnimator, HumanoidAnimator } from './animation'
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
export { segmentSkinnedMesh } from './parts/segmentSkinnedMesh'
export type { SkinnedHumanoidPart } from './parts/segmentSkinnedMesh'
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
