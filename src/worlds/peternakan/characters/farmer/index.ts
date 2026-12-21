export { createFarmer } from './factory'
export { FARMER_PROFILE } from './profile'
export { createFarmerAnimator, FarmerAnimator } from './animation'
export { loadFarmer, loadFarmerGLB } from './loader'
export {
  createHumanoidMaterials as createFarmerMaterials,
  makeFabricMaterial,
  makeMaterial,
  makeFabricMaps,
  createSkinMaterial,
  makeSkinBumpTexture,
  createHairCardMaterial,
  makeHairCardTexture,
  IPD,
  EYE_Y,
  EYE_Z,
  EYEBALL_RADIUS,
  buildEyes,
} from '../../../../assets/humanoid'
export type { FarmerAnimationRig, FarmerAnimatorOptions, FarmerMaterials, LoadedFarmer, LoadFarmerOptions } from './types'
