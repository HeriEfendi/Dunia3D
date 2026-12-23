export * from './common'
export * from './coat'
export * from './fleece'
export * from './avian'
export { createShepherdDog } from './dog'
export { createHorse, HORSE_COAT_VARIANTS } from './horse'
export {
  CARTOON_HORSE_COATS,
  createCartoonCow,
  createCartoonSheep,
  createCartoonHorse,
  createCartoonGoat,
  createCartoonDog,
  createCartoonCat,
  createCartoonChicken,
  createCartoonDuck,
  createCartoonGoose,
  type CartoonAnimalRig,
} from './cartoon'
export { createProceduralAnimal } from './procedural-runtime/runtime.js'
export {
  ANIMAL_CLIP_PRESETS,
  createAnimalClipController,
  type AnimalClipController,
  type AnimalClipPreset,
  type AnimalLegLike,
  type AnimalRigLike,
} from './clip-retarget'
