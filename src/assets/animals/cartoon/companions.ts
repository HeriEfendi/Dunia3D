import * as THREE from 'three'
import { attachBlobShadow } from '../../core/performance'
import { addCartoonAnimalEye, addCartoonBox, solidMat } from './common'
import { makeQuadrupedAnimation } from './quadruped'

export const CARTOON_HORSE_COATS = [
  { id: 'bay', name: 'Bay', body: '#8b5130', mane: '#261d18', muzzle: '#3a2b22', socks: '#2b211c', blaze: true },
  { id: 'darkbay', name: 'Dark Bay', body: '#583422', mane: '#1f1916', muzzle: '#2b211c', socks: '#201916', blaze: false },
  { id: 'chestnut', name: 'Chestnut', body: '#a85a32', mane: '#6b321c', muzzle: '#864324', socks: '#f0e7db', blaze: true },
  { id: 'black', name: 'Black', body: '#2c2928', mane: '#1b1918', muzzle: '#221f1e', socks: '#23201f', blaze: true },
  { id: 'grey', name: 'Grey', body: '#c9c6c0', mane: '#7d7a76', muzzle: '#6e6a66', socks: '#8a8682', blaze: false },
  { id: 'palomino', name: 'Palomino', body: '#d6ac63', mane: '#f2eadb', muzzle: '#9e7f52', socks: '#f2eadb', blaze: true },
  { id: 'dun', name: 'Dun', body: '#b7976e', mane: '#3d3024', muzzle: '#4d3d2f', socks: '#3d3024', blaze: false },
  { id: 'buckskin', name: 'Buckskin', body: '#c2975a', mane: '#261e18', muzzle: '#382c22', socks: '#2a221c', blaze: false },
] as const

/**
 * Lightweight Roblox-style rounded cartoon horse (~900 tris, 8 coat variants, 0 GLB).
 * Forward is +Z. Hooves rest cleanly at y = 0.
 */
export function createCartoonHorse(seed = 1): THREE.Group {
  const coat = CARTOON_HORSE_COATS[((seed % CARTOON_HORSE_COATS.length) + CARTOON_HORSE_COATS.length) % CARTOON_HORSE_COATS.length]!
  const root = new THREE.Group()
  root.name = `Horse_${coat.name.replace(/\s+/g, '')}`
  root.userData.species = 'horse'
  root.userData.variant = coat.id
  root.userData.variantName = coat.name
  root.userData.assetId = `animal.cartoon.horse.${coat.id}.v1`
  root.userData.disableClipController = true

  const bodyMat = solidMat(coat.body, 0.8)
  const maneMat = solidMat(coat.mane, 0.88)
  const muzzleMat = solidMat(coat.muzzle, 0.78)
  const sockMat = solidMat(coat.socks, 0.84)
  const hoofMat = solidMat('#221d1a', 0.78)
  const blazeMat = solidMat('#f3ede2', 0.85)
  const nostrilMat = solidMat('#2e201b', 0.9)

  const body = new THREE.Group()
  body.name = 'CartoonHorseBody'
  root.add(body)

  // Slender tall legs (pivot at y = 0.84, hooves rest cleanly at y = 0)
  const legY = 0.84
  const legOffsets: Array<[number, number, number]> = [
    [-0.24, 0.50, 1], [0.24, 0.50, -1],
    [-0.24, -0.50, -1], [0.24, -0.50, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.17, 0.44, 0.18, 1, 0.045, bodyMat, 0, -0.22, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.42, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.15, 0.28, 0.16, 1, 0.035, sockMat, 0, -0.15, 0)
    addCartoonBox(knee, 0.17, 0.14, 0.20, 1, 0.035, hoofMat, 0, -0.35, 0.02)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Barrel torso
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 1.12, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.72, 0.62, 1.46, 2, 0.16, bodyMat, 0, 0, 0)

  // Tall proud neck + head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.22, 0.64)
  torsoPivot.add(headPivot)

  const neck = addCartoonBox(headPivot, 0.36, 0.68, 0.36, 1, 0.09, bodyMat, 0, 0.30, 0.14)
  neck.rotation.x = 0.26
  // Flowing blocky mane along back of neck
  const mane = addCartoonBox(headPivot, 0.11, 0.64, 0.16, 1, 0.04, maneMat, 0, 0.32, -0.04)
  mane.rotation.x = 0.26

  // Sculpted rounded horse head + elongated muzzle
  const skull = addCartoonBox(headPivot, 0.34, 0.34, 0.38, 2, 0.09, bodyMat, 0, 0.66, 0.27)
  skull.rotation.x = 0.22
  const snout = addCartoonBox(headPivot, 0.26, 0.24, 0.30, 2, 0.075, muzzleMat, 0, 0.56, 0.50)
  snout.rotation.x = 0.22
  if (coat.blaze) {
    const blaze = addCartoonBox(headPivot, 0.08, 0.22, 0.04, 1, 0.015, blazeMat, 0, 0.66, 0.455, false, false)
    blaze.rotation.x = 0.22
  }
  addCartoonBox(headPivot, 0.04, 0.04, 0.03, 1, 0.015, nostrilMat, -0.07, 0.55, 0.645, false, false)
  addCartoonBox(headPivot, 0.04, 0.04, 0.03, 1, 0.015, nostrilMat, 0.07, 0.55, 0.645, false, false)
  // Forelock hair tuft
  addCartoonBox(headPivot, 0.14, 0.13, 0.14, 1, 0.045, maneMat, 0, 0.84, 0.24)
  // Side cartoon eyes
  addCartoonAnimalEye(headPivot, -0.17, 0.69, 0.34, 0.062, 'side')
  addCartoonAnimalEye(headPivot, 0.17, 0.69, 0.34, 0.062, 'side')

  // Upright pointed ears
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.11, 0.81, 0.16)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.075, 0.17, 0.08, 1, 0.025, bodyMat, 0, 0.07, 0)
    ear.rotation.z = -side * 0.16
    ears.push({ pivot: earPivot, side })
  }

  // Long flowing tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.18, -0.72)
  torsoPivot.add(tailPivot)
  const tailTop = addCartoonBox(tailPivot, 0.14, 0.24, 0.14, 1, 0.045, maneMat, 0, -0.08, -0.08)
  tailTop.rotation.x = 0.42
  addCartoonBox(tailPivot, 0.17, 0.54, 0.15, 2, 0.06, maneMat, 0, -0.40, -0.14)

  root.userData.animation = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 1.12, seed, 'horse', {
    walkSpeed: 8.6,
    runSpeed: 14.5,
    maxLegSwing: 0.58,
    grazeAngle: 0.52,
    tailWagSpeed: 2.1,
    tailWagSpeedMoving: 4.5,
    tailWagAmp: 0.22,
    tailBaseX: 0.12,
    bounceAmp: 0.052,
  })
  attachBlobShadow(root, 0.62, 1.05, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/**
 * Lightweight Roblox-style rounded cartoon goat (~780 tris, horns + goatee, 0 GLB).
 * Forward is +Z. Hooves rest cleanly at y = 0.
 */
export function createCartoonGoat(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `goat_${seed}`
  root.userData.species = 'goat'
  root.userData.assetId = `animal.cartoon.goat.${seed}`
  root.userData.disableClipController = true

  const palettes = [
    { body: '#a87043', accent: '#f2e8d4', beard: '#e8dcc6' },
    { body: '#f5f5dc', accent: '#cfc1a9', beard: '#f5f5dc' },
    { body: '#7c5538', accent: '#d9ccb6', beard: '#c9bca5' },
  ]
  const palette = palettes[((seed % palettes.length) + palettes.length) % palettes.length]!

  const bodyMat = solidMat(palette.body, 0.88)
  const accentMat = solidMat(palette.accent, 0.86)
  const beardMat = solidMat(palette.beard, 0.9)
  const hornMat = solidMat('#cfc2a8', 0.72)
  const hoofMat = solidMat('#25211f', 0.82)
  const noseMat = solidMat('#4b3a34', 0.85)

  const body = new THREE.Group()
  body.name = 'CartoonGoatBody'
  root.add(body)
  body.scale.setScalar(0.95 + ((seed * 11) % 10) * 0.01)

  // Legs (pivot at y = 0.48, hooves at y = 0)
  const legY = 0.48
  const legOffsets: Array<[number, number, number]> = [
    [-0.19, 0.30, 1], [0.19, 0.30, -1],
    [-0.19, -0.30, -1], [0.19, -0.30, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.13, 0.21, 0.13, 1, 0.035, accentMat, 0, -0.105, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.19, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.12, 0.19, 0.12, 1, 0.03, accentMat, 0, -0.095, 0)
    addCartoonBox(knee, 0.14, 0.12, 0.16, 1, 0.03, hoofMat, 0, -0.23, 0.01)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Lean rounded goat torso with light cream belly patch
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.70, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.56, 0.48, 0.92, 2, 0.12, bodyMat, 0, 0, 0)
  addCartoonBox(torsoPivot, 0.44, 0.16, 0.72, 1, 0.06, accentMat, 0, -0.19, 0.02, false, false)

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.18, 0.42)
  torsoPivot.add(headPivot)
  const neck = addCartoonBox(headPivot, 0.28, 0.34, 0.26, 1, 0.07, bodyMat, 0, 0.08, 0.05)
  neck.rotation.x = 0.2
  addCartoonBox(headPivot, 0.32, 0.30, 0.32, 2, 0.08, bodyMat, 0, 0.22, 0.18)
  addCartoonBox(headPivot, 0.22, 0.18, 0.18, 1, 0.055, accentMat, 0, 0.15, 0.35)
  addCartoonBox(headPivot, 0.07, 0.05, 0.03, 1, 0.015, noseMat, 0, 0.17, 0.445, false, false)
  // Cute little goatee beard
  const goatee = addCartoonBox(headPivot, 0.09, 0.15, 0.09, 1, 0.03, beardMat, 0, 0.01, 0.34, false, false)
  goatee.rotation.x = -0.15
  // Side eyes
  addCartoonAnimalEye(headPivot, -0.16, 0.26, 0.24, 0.052, 'side')
  addCartoonAnimalEye(headPivot, 0.16, 0.26, 0.24, 0.052, 'side')

  // Curved little horns + sideways ears
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const h1 = addCartoonBox(headPivot, 0.065, 0.15, 0.07, 1, 0.025, hornMat, side * 0.10, 0.40, 0.12)
    h1.rotation.x = -0.42
    h1.rotation.z = -side * 0.22
    const h2 = addCartoonBox(headPivot, 0.055, 0.11, 0.06, 1, 0.02, hornMat, side * 0.13, 0.47, 0.02)
    h2.rotation.x = -0.85

    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.16, 0.28, 0.13)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.15, 0.07, 0.09, 1, 0.025, accentMat, side * 0.06, -0.02, 0)
    ear.rotation.z = -side * 0.35
    ears.push({ pivot: earPivot, side })
  }

  // Perky upturned stub tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.14, -0.45)
  torsoPivot.add(tailPivot)
  const tail = addCartoonBox(tailPivot, 0.11, 0.18, 0.10, 1, 0.04, accentMat, 0, 0.06, -0.04)
  tail.rotation.x = -0.55

  root.userData.animation = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.70, seed, 'goat', {
    walkSpeed: 11.2,
    maxLegSwing: 0.62,
    grazeAngle: 0.54,
    tailWagSpeed: 4.5,
    tailWagAmp: 0.3,
    tailBaseX: -0.25,
    bounceAmp: 0.046,
  })
  attachBlobShadow(root, 0.4, 0.58, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/**
 * Lightweight Roblox-style rounded cartoon German Shepherd dog (~820 tris, 0 GLB).
 * Forward is +Z. Paws rest cleanly at y = 0.
 */
export function createCartoonDog(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = 'GuardDog_Shepherd'
  root.userData.species = 'dog'
  root.userData.variant = 'shepherd'
  root.userData.assetId = 'animal.cartoon.guard-dog.shepherd.v1'
  root.userData.disableClipController = true

  const tanMat = solidMat('#c48f54', 0.84)
  const saddleMat = solidMat('#2f2622', 0.88)
  const pawMat = solidMat('#d4a774', 0.84)
  const noseMat = solidMat('#1e1918', 0.6)
  const tongueMat = solidMat('#e0737b', 0.72)
  const collarMat = solidMat('#b9382e', 0.72)
  const tagMat = solidMat('#e2b64c', 0.32, 0.7)

  const body = new THREE.Group()
  body.name = 'CartoonDogBody'
  root.add(body)

  // Legs (pivot at y = 0.42, paws rest at y = 0)
  const legY = 0.42
  const legOffsets: Array<[number, number, number]> = [
    [-0.17, 0.29, 1], [0.17, 0.29, -1],
    [-0.17, -0.29, -1], [0.17, -0.29, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.125, 0.19, 0.13, 1, 0.035, tanMat, 0, -0.095, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.17, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.115, 0.17, 0.12, 1, 0.03, tanMat, 0, -0.085, 0)
    addCartoonBox(knee, 0.135, 0.10, 0.17, 1, 0.035, pawMat, 0, -0.20, 0.025)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Torso + iconic Shepherd dark saddle
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.62, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.48, 0.42, 0.84, 2, 0.11, tanMat, 0, 0, 0)
  addCartoonBox(torsoPivot, 0.50, 0.22, 0.56, 1, 0.08, saddleMat, 0, 0.12, -0.05)

  // Red collar + gold tag
  addCartoonBox(torsoPivot, 0.38, 0.08, 0.10, 1, 0.03, collarMat, 0, 0.05, 0.40)
  addCartoonBox(torsoPivot, 0.08, 0.08, 0.04, 1, 0.02, tagMat, 0, -0.04, 0.45, false, false)

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.18, 0.39)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.34, 0.32, 0.34, 2, 0.09, tanMat, 0, 0.12, 0.12)
  // Dark forehead mask & snout
  addCartoonBox(headPivot, 0.28, 0.10, 0.12, 1, 0.03, saddleMat, 0, 0.23, 0.23)
  addCartoonBox(headPivot, 0.20, 0.16, 0.24, 2, 0.06, saddleMat, 0, 0.05, 0.33)
  addCartoonBox(headPivot, 0.075, 0.055, 0.05, 1, 0.02, noseMat, 0, 0.09, 0.455, false, false)
  // Happy little pink tongue peeking out
  addCartoonBox(headPivot, 0.06, 0.07, 0.03, 1, 0.015, tongueMat, 0, -0.03, 0.40, false, false)
  // Friendly front eyes
  addCartoonAnimalEye(headPivot, -0.10, 0.16, 0.285, 0.058, 'front')
  addCartoonAnimalEye(headPivot, 0.10, 0.16, 0.285, 0.058, 'front')

  // Tall upright Shepherd ears
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.11, 0.27, 0.08)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.09, 0.20, 0.08, 1, 0.03, saddleMat, 0, 0.09, 0)
    ear.rotation.z = -side * 0.12
    ears.push({ pivot: earPivot, side })
  }

  // Bushy wagging tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.10, -0.41)
  torsoPivot.add(tailPivot)
  const tail1 = addCartoonBox(tailPivot, 0.12, 0.34, 0.12, 1, 0.045, saddleMat, 0, -0.10, -0.12)
  tail1.rotation.x = 0.65
  const tail2 = addCartoonBox(tailPivot, 0.11, 0.20, 0.11, 1, 0.04, tanMat, 0, -0.22, -0.26)
  tail2.rotation.x = 1.0

  root.userData.animation = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.62, seed, 'dog', {
    walkSpeed: 13.0,
    maxLegSwing: 0.68,
    grazeAngle: 0.3,
    tailWagSpeed: 6.2,
    tailWagSpeedMoving: 10.0,
    tailWagAmp: 0.38,
    tailBaseX: 0.0,
    earTwitchAmp: 0.06,
    bounceAmp: 0.05,
  })
  attachBlobShadow(root, 0.34, 0.5, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/**
 * Lightweight Roblox-style rounded cartoon barn cat (~680 tris, 0 GLB).
 * Forward is +Z. Paws rest cleanly at y = 0.
 */
export function createCartoonCat(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `cat_${seed}`
  root.userData.species = 'cat'
  root.userData.assetId = `animal.cartoon.cat.${seed}`
  root.userData.disableClipController = true

  const palettes = [
    { body: '#d98a45', accent: '#f3e5d0', ear: '#b86a2f' },
    { body: '#2f2d2e', accent: '#f5f2ed', ear: '#232122' },
    { body: '#9a9896', accent: '#e6e3df', ear: '#757270' },
  ]
  const palette = palettes[((seed % palettes.length) + palettes.length) % palettes.length]!

  const bodyMat = solidMat(palette.body, 0.85)
  const accentMat = solidMat(palette.accent, 0.86)
  const earMat = solidMat(palette.ear, 0.86)
  const pinkMat = solidMat('#e8a3a8', 0.78)

  const body = new THREE.Group()
  body.name = 'CartoonCatBody'
  root.add(body)

  // Petite paws (pivot at y = 0.24, bottom at y = 0)
  const legY = 0.24
  const legOffsets: Array<[number, number, number]> = [
    [-0.10, 0.19, 1], [0.10, 0.19, -1],
    [-0.10, -0.19, -1], [0.10, -0.19, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.08, 0.11, 0.08, 1, 0.025, bodyMat, 0, -0.055, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.095, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.075, 0.10, 0.075, 1, 0.02, bodyMat, 0, -0.05, 0)
    addCartoonBox(knee, 0.085, 0.07, 0.105, 1, 0.025, accentMat, 0, -0.11, 0.015)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Sleek rounded body
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.36, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.29, 0.25, 0.52, 2, 0.085, bodyMat, 0, 0, 0)
  addCartoonBox(torsoPivot, 0.22, 0.12, 0.18, 1, 0.04, accentMat, 0, -0.06, 0.18, false, false)

  // Round adorable cat head
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.12, 0.24)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.28, 0.24, 0.26, 2, 0.085, bodyMat, 0, 0.08, 0.08)
  addCartoonBox(headPivot, 0.16, 0.09, 0.07, 1, 0.03, accentMat, 0, 0.02, 0.20, false, false)
  addCartoonBox(headPivot, 0.045, 0.032, 0.03, 1, 0.012, pinkMat, 0, 0.04, 0.235, false, false)
  addCartoonAnimalEye(headPivot, -0.078, 0.10, 0.205, 0.05, 'front')
  addCartoonAnimalEye(headPivot, 0.078, 0.10, 0.205, 0.05, 'front')

  // Pointed cat ears with pink inner center
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.095, 0.19, 0.07)
    headPivot.add(earPivot)
    addCartoonBox(earPivot, 0.08, 0.11, 0.07, 1, 0.022, earMat, 0, 0.04, 0, false, false)
    addCartoonBox(earPivot, 0.04, 0.06, 0.03, 1, 0.01, pinkMat, 0, 0.035, 0.028, false, false)
    ears.push({ pivot: earPivot, side })
  }

  // Long graceful upturned swaying tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.06, -0.25)
  torsoPivot.add(tailPivot)
  const tail1 = addCartoonBox(tailPivot, 0.065, 0.24, 0.065, 1, 0.025, bodyMat, 0, 0.09, -0.06, false, false)
  tail1.rotation.x = -0.45
  const tail2 = addCartoonBox(tailPivot, 0.06, 0.22, 0.06, 1, 0.025, accentMat, 0, 0.26, -0.11, false, false)
  tail2.rotation.x = -0.05

  root.userData.animation = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.36, seed, 'cat', {
    walkSpeed: 13.2,
    maxLegSwing: 0.68,
    grazeAngle: 0.28,
    tailWagSpeed: 2.6,
    tailWagSpeedMoving: 4.8,
    tailWagAmp: 0.28,
    tailBaseX: -0.08,
    earTwitchAmp: 0.07,
    bounceAmp: 0.032,
  })
  attachBlobShadow(root, 0.28, 0.44, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/**
 * Lightweight Roblox-LEGO cartoon water buffalo (Kerbau) with wide curved crescent horns.
 * Forward is +Z. Hooves rest cleanly at y = 0.
 */
export function createCartoonBuffalo(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `buffalo_${seed}`
  root.userData.species = 'buffalo'
  root.userData.assetId = `animal.cartoon.buffalo.${seed}`
  root.userData.disableClipController = true

  const bodyMat = solidMat('#555b62', 0.56)
  const darkMat = solidMat('#343940', 0.58)
  const hornMat = solidMat('#2e3136', 0.48)
  const hoofMat = solidMat('#1f2226', 0.52)

  const body = new THREE.Group()
  body.name = 'CartoonBuffaloBody'
  root.add(body)
  body.scale.setScalar(0.96 + ((seed * 13) % 10) * 0.01)

  // Sturdy thick legs (pivot at y = 0.58, hooves at y = 0)
  const legY = 0.58
  const legOffsets: Array<[number, number, number]> = [
    [-0.29, 0.45, 1], [0.29, 0.45, -1],
    [-0.29, -0.45, -1], [0.29, -0.45, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.24, 0.26, 0.24, 1, 0.05, bodyMat, 0, -0.13, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.24, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.22, 0.22, 0.22, 1, 0.045, bodyMat, 0, -0.11, 0)
    addCartoonBox(knee, 0.25, 0.14, 0.27, 1, 0.04, hoofMat, 0, -0.27, 0.01)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Heavy muscular barrel torso
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.94, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.92, 0.76, 1.44, 1, 0.14, bodyMat, 0, 0, 0)
  // Subtle shoulder hump
  addCartoonBox(torsoPivot, 0.72, 0.22, 0.54, 1, 0.08, bodyMat, 0, 0.34, 0.32)

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.18, 0.68)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.54, 0.48, 0.32, 1, 0.09, bodyMat, 0, 0.0, 0.05)
  addCartoonBox(headPivot, 0.56, 0.48, 0.50, 2, 0.11, bodyMat, 0, 0.06, 0.32)
  // Big broad dark muzzle + nostrils
  addCartoonBox(headPivot, 0.46, 0.24, 0.22, 2, 0.07, darkMat, 0, -0.06, 0.56)
  addCartoonBox(headPivot, 0.06, 0.055, 0.04, 1, 0.02, hoofMat, -0.11, -0.04, 0.665, false, false)
  addCartoonBox(headPivot, 0.06, 0.055, 0.04, 1, 0.02, hoofMat, 0.11, -0.04, 0.665, false, false)
  addCartoonAnimalEye(headPivot, -0.19, 0.14, 0.56, 0.072, 'front')
  addCartoonAnimalEye(headPivot, 0.19, 0.14, 0.56, 0.072, 'front')

  // Iconic wide sweeping water-buffalo crescent horns + broad ears
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    // Base flare out sideways
    const h1 = addCartoonBox(headPivot, 0.26, 0.10, 0.10, 1, 0.035, hornMat, side * 0.34, 0.28, 0.20)
    h1.rotation.z = -side * 0.12
    h1.rotation.y = side * 0.24
    // Sweeping outer bend curving up & back
    const h2 = addCartoonBox(headPivot, 0.24, 0.09, 0.09, 1, 0.03, hornMat, side * 0.52, 0.38, 0.12)
    h2.rotation.z = side * 0.68
    h2.rotation.y = side * 0.35
    // Curved tip
    const h3 = addCartoonBox(headPivot, 0.16, 0.075, 0.075, 1, 0.025, hornMat, side * 0.54, 0.53, 0.06)
    h3.rotation.z = side * 1.18

    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.28, 0.16, 0.26)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.22, 0.11, 0.12, 1, 0.035, darkMat, side * 0.09, -0.02, 0)
    ear.rotation.z = -side * 0.25
    ears.push({ pivot: earPivot, side })
  }

  // Tufted tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.18, -0.72)
  torsoPivot.add(tailPivot)
  addCartoonBox(tailPivot, 0.09, 0.44, 0.09, 1, 0.03, bodyMat, 0, -0.20, -0.03)
  addCartoonBox(tailPivot, 0.14, 0.18, 0.14, 1, 0.05, darkMat, 0, -0.45, -0.04)

  root.userData.animation = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.94, seed, 'buffalo', {
    walkSpeed: 6.4,
    maxLegSwing: 0.48,
    grazeAngle: 0.58,
    tailWagSpeed: 2.2,
    tailWagAmp: 0.2,
    bounceAmp: 0.036,
  })
  attachBlobShadow(root, 0.78, 1.12, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/**
 * Lightweight Roblox-LEGO cartoon rabbit (Kelinci) in snow-white or warm-brown variants.
 * Forward is +Z. Paws rest cleanly at y = 0.
 */
export function createCartoonRabbit(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `rabbit_${seed}`
  root.userData.species = 'rabbit'
  root.userData.assetId = `animal.cartoon.rabbit.${seed}`
  root.userData.disableClipController = true

  const isWhite = seed % 2 === 0
  const bodyMat = solidMat(isWhite ? '#f7f5f0' : '#b88b64', 0.62)
  const earInnerMat = solidMat('#f0b1bc', 0.56)
  const tailMat = solidMat('#ffffff', 0.66)
  const noseMat = solidMat('#eb93a2', 0.52)

  const body = new THREE.Group()
  body.name = 'CartoonRabbitBody'
  root.add(body)

  // Tiny front paws + larger hind hopping feet with knee joints (rest at y = 0)
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const side of [-1, 1]) {
    const front = new THREE.Group()
    front.position.set(side * 0.08, 0.16, 0.13)
    body.add(front)
    addCartoonBox(front, 0.075, 0.08, 0.085, 1, 0.025, bodyMat, 0, -0.04, 0)
    const fKnee = new THREE.Group()
    fKnee.position.set(0, -0.07, 0)
    front.add(fKnee)
    addCartoonBox(fKnee, 0.075, 0.08, 0.09, 1, 0.025, bodyMat, 0, -0.05, 0.01, false, false)
    legs.push({ pivot: front, side, knee: fKnee })

    const back = new THREE.Group()
    back.position.set(side * 0.11, 0.18, -0.11)
    body.add(back)
    addCartoonBox(back, 0.09, 0.09, 0.12, 1, 0.03, bodyMat, 0, -0.045, 0)
    const bKnee = new THREE.Group()
    bKnee.position.set(0, -0.08, 0)
    back.add(bKnee)
    addCartoonBox(bKnee, 0.09, 0.08, 0.18, 1, 0.035, bodyMat, 0, -0.06, 0.03, false, false)
    legs.push({ pivot: back, side: -side, knee: bKnee })
  }

  // Plump oval rounded bunny body
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.27, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.30, 0.26, 0.40, 2, 0.11, bodyMat, 0, 0, 0)

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.13, 0.17)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.27, 0.24, 0.25, 2, 0.09, bodyMat, 0, 0.06, 0.04)
  addCartoonBox(headPivot, 0.05, 0.038, 0.03, 1, 0.015, noseMat, 0, 0.04, 0.17, false, false)
  addCartoonAnimalEye(headPivot, -0.08, 0.09, 0.165, 0.048, 'front')
  addCartoonAnimalEye(headPivot, 0.08, 0.09, 0.165, 0.048, 'front')

  // Iconic long upright bunny ears with soft pink inner panel
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.075, 0.17, 0.02)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.075, 0.28, 0.065, 1, 0.028, bodyMat, 0, 0.13, 0)
    ear.rotation.z = -side * 0.12
    ear.rotation.x = -0.10
    const inner = addCartoonBox(earPivot, 0.04, 0.20, 0.025, 1, 0.01, earInnerMat, 0, 0.12, 0.025, false, false)
    inner.rotation.z = -side * 0.12
    inner.rotation.x = -0.10
    ears.push({ pivot: earPivot, side })
  }

  // Fluffy white cotton-ball tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.02, -0.20)
  torsoPivot.add(tailPivot)
  addCartoonBox(tailPivot, 0.13, 0.13, 0.13, 2, 0.055, tailMat, 0, 0, -0.04, false, false)

  root.userData.animation = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.27, seed, 'rabbit', {
    walkSpeed: 16.5,
    maxLegSwing: 0.66,
    grazeAngle: 0.34,
    tailWagSpeed: 5.5,
    tailWagAmp: 0.16,
    earTwitchAmp: 0.14,
    earTwitchSpeed: 4.5,
    bounceAmp: 0.06,
  })
  attachBlobShadow(root, 0.22, 0.28, 0.015)
  root.userData.dispose = () => undefined
  return root
}
