export { seededNoise } from './noise'
export { makeCanvasTexture, makeLinearCanvasTexture, buildTexturePair, type TexturePair } from './canvas'
export * from './geometry'
export { mat, mesh, box, cylinder } from './materials'
export {
  addFakeLampGlow,
  disposeLampGlowAssets,
  getLampPoolGeometry,
  getLampPoolMaterial,
  getLampHaloMaterial,
} from './lampGlow'
export {
  makeSurfaceMaterial,
  attachBlobShadow,
  disposeBlobShadowAssets,
  mergeStaticByMaterial,
  createInstancedGroup,
  type SurfaceMaterialOptions,
  type InstancedGroupOptions,
} from './performance'
