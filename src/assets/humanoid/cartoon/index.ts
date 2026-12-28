export { createCartoonHuman, type CartoonHairStyle, type CartoonHumanProfile, type CartoonPose } from './factory'
export { getCartoonFaceTextures, type CartoonExpression, type CartoonFaceOptions, type CartoonFaceTextures } from './face'
export {
  ALL_FACE_EXPRESSION_IDS,
  FACE_EXPRESSION_DATASET,
  GENDER_FACE_STYLES,
  TALK_SEQUENCES,
  getExpressionSpec,
  getGenderFaceStyle,
  listExpressionsByCategory,
  type BrowStyle,
  type ExpressionCategory,
  type EyeStyle,
  type FaceExpressionId,
  type FaceExpressionSpec,
  type FaceGender,
  type GenderFaceStyle,
  type MouthStyle,
  type TalkSequenceStyle,
} from './expressions'
export {
  PROFESSION_OUTFITS,
  applyOutfitPreset,
  type OutfitCategory,
  type ProfessionOutfitPreset,
} from './outfits'
