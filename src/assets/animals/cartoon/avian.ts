import * as THREE from 'three'
import { attachBlobShadow } from '../../core/performance'
import { addCartoonAnimalEye, addCartoonBox, solidMat } from './common'
import type { CartoonAnimalRig } from './quadruped'

/**
 * Lightweight Roblox-style rounded cartoon chicken (~450 tris, 0 GLB downloads).
 * Forward is +Z. Feet rest cleanly at y = 0.
 */
export function createCartoonChicken(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `chicken_${seed}`
  root.userData.species = 'chicken'
  root.userData.assetId = `animal.cartoon.chicken.${seed}`
  root.userData.disableClipController = true

  const featherPalette = ['#faf6ee', '#f5f0e1', '#e8d7bd', '#faf6ee']
  const bodyColor = featherPalette[seed % featherPalette.length]!
  const wingColor = seed % 4 === 2 ? '#c99768' : '#ece5d8'

  const featherMat = solidMat(bodyColor, 0.58)
  const wingMat = solidMat(wingColor, 0.60)
  const redMat = solidMat('#e74c3c', 0.52)
  const beakMat = solidMat('#f39c12', 0.52)

  const body = new THREE.Group()
  body.name = 'CartoonChickenBody'
  root.add(body)

  const s = 0.92 + ((seed * 13) % 14) * 0.01
  body.scale.setScalar(s)

  // Legs (pivot at y = 0.24, feet rest cleanly at y = 0)
  const legs: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.10, 0.24, 0)
    body.add(pivot)
    addCartoonBox(pivot, 0.045, 0.19, 0.045, 1, 0.015, beakMat, 0, -0.10, 0, false, false)
    addCartoonBox(pivot, 0.10, 0.04, 0.13, 1, 0.015, beakMat, 0, -0.22, 0.03, false, false)
    legs.push({ pivot, side })
  }

  // Plump rounded body
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.36, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.34, 0.30, 0.42, 2, 0.11, featherMat, 0, 0, 0, true, false)

  // Cute wings on pivots (flap when startled!)
  const wings: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.175, 0.04, 0)
    torsoPivot.add(pivot)
    addCartoonBox(pivot, 0.065, 0.18, 0.26, 1, 0.025, wingMat, side * 0.02, -0.05, -0.02, true, false)
    wings.push({ pivot, side })
  }

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.16, 0.17)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.24, 0.24, 0.24, 2, 0.08, featherMat, 0, 0.08, 0.04, true, false)
  // Bright red comb + wattle
  addCartoonBox(headPivot, 0.055, 0.10, 0.15, 1, 0.02, redMat, 0, 0.22, 0.04, false, false)
  addCartoonBox(headPivot, 0.055, 0.08, 0.055, 1, 0.02, redMat, 0, 0.0, 0.16, false, false)
  // Rounded beak
  addCartoonBox(headPivot, 0.09, 0.065, 0.10, 1, 0.02, beakMat, 0, 0.06, 0.18, false, false)
  // Cute side eyes
  addCartoonAnimalEye(headPivot, -0.118, 0.11, 0.09, 0.046, 'side')
  addCartoonAnimalEye(headPivot, 0.118, 0.11, 0.09, 0.046, 'side')

  // Tail fan puff
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.08, -0.20)
  torsoPivot.add(tailPivot)
  const tail = addCartoonBox(tailPivot, 0.15, 0.18, 0.12, 1, 0.04, wingMat, 0, 0.07, -0.05, true, false)
  tail.rotation.x = -0.35

  let time = seed * 0.77
  let walkPhase = 0
  let walkBlend = 0
  let peckBlend = 0
  let sleepBlend = 0

  const rig: CartoonAnimalRig = {
    legs,
    wings,
    head: headPivot,
    tail: tailPivot,
    body: torsoPivot,
    update: (delta: number, moving: boolean, grazing = false, startled = false, _running = false, sleeping = false) => {
      time += delta
      sleepBlend += ((sleeping ? 1 : 0) - sleepBlend) * Math.min(1, delta * (sleeping ? 1.5 : 1.9))
      const targetWalk = moving && sleepBlend < 0.1 ? 1 : 0
      walkBlend += (targetWalk - walkBlend) * Math.min(1, delta * 12)
      if (moving && sleepBlend < 0.15) walkPhase += delta * 21

      const targetPeck = !moving && grazing && !startled && !sleeping ? 1 : 0
      peckBlend += (targetPeck - peckBlend) * Math.min(1, delta * 10)

      for (const { pivot, side } of legs) {
        pivot.rotation.x = Math.sin(walkPhase) * side * 0.72 * walkBlend * (1 - sleepBlend) + 1.05 * sleepBlend
      }

      const flapAngle = startled && !sleeping
        ? 0.25 + Math.abs(Math.sin(time * 24)) * 1.05
        : Math.sin(time * 2.2) * 0.04 * (1 - walkBlend) * (1 - sleepBlend)
      for (const { pivot, side } of wings) {
        pivot.rotation.z = side * flapAngle
      }

      const hop = moving ? Math.abs(Math.sin(walkPhase)) * 0.032 * walkBlend : 0
      const sleepBreathe = Math.sin(time * 1.1) * 0.01 * sleepBlend
      body.position.y = -0.18 * sleepBlend * s
      torsoPivot.position.y = 0.36 + hop * (1 - sleepBlend) + sleepBreathe
      torsoPivot.rotation.z = Math.sin(walkPhase) * 0.06 * walkBlend * (1 - sleepBlend)

      const peckNod = Math.max(0, Math.sin(time * 10.5)) * 0.55
      const awakeHeadX = (moving ? Math.sin(walkPhase * 2) * 0.14 : Math.sin(time * 2.6) * 0.06) * (1 - peckBlend) + (0.42 + peckNod) * peckBlend
      headPivot.rotation.x = awakeHeadX * (1 - sleepBlend) + 0.3 * sleepBlend
      headPivot.rotation.y = (!moving && !grazing ? Math.sin(time * 1.7) * 0.38 : 0) * (1 - sleepBlend) + 0.52 * sleepBlend

      tailPivot.rotation.x = Math.sin(time * 4.5) * 0.09 * (1 - sleepBlend)
    },
  }

  root.userData.animation = rig
  attachBlobShadow(root, 0.28, 0.34, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/** Proud colorful Roblox-LEGO cartoon rooster (Ayam Jago) with arched blue/orange tail feathers. */
export function createCartoonRooster(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `rooster_${seed}`
  root.userData.species = 'chicken'
  root.userData.variant = 'rooster'
  root.userData.assetId = `animal.cartoon.rooster.${seed}`

  const chestMat = solidMat('#1e5c70', 0.56)
  const bodyMat = solidMat('#b94e2c', 0.58)
  const wingMat = solidMat('#e08a2e', 0.58)
  const neckMat = solidMat('#f4e2c2', 0.56)
  const redMat = solidMat('#e74c3c', 0.50)
  const beakMat = solidMat('#f39c12', 0.50)
  const tailBlueMat = solidMat('#1f4d6b', 0.54)

  const body = new THREE.Group()
  body.name = 'CartoonRoosterBody'
  body.scale.setScalar(1.16)
  root.add(body)

  const legs: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.11, 0.25, 0)
    body.add(pivot)
    addCartoonBox(pivot, 0.048, 0.20, 0.048, 1, 0.015, beakMat, 0, -0.10, 0, false, false)
    addCartoonBox(pivot, 0.11, 0.04, 0.14, 1, 0.015, beakMat, 0, -0.23, 0.03, false, false)
    legs.push({ pivot, side })
  }

  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.37, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.36, 0.31, 0.44, 2, 0.11, bodyMat, 0, 0, 0, true, false)
  // Bold teal-blue breast front
  addCartoonBox(torsoPivot, 0.30, 0.24, 0.18, 1, 0.06, chestMat, 0, -0.02, 0.15, false, false)

  const wings: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.185, 0.04, 0)
    torsoPivot.add(pivot)
    addCartoonBox(pivot, 0.07, 0.19, 0.28, 1, 0.025, wingMat, side * 0.02, -0.05, -0.02, true, false)
    wings.push({ pivot, side })
  }

  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.18, 0.18)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.24, 0.14, 0.22, 1, 0.05, neckMat, 0, 0.02, 0.01, false, false)
  addCartoonBox(headPivot, 0.25, 0.24, 0.24, 2, 0.08, bodyMat, 0, 0.13, 0.04, true, false)
  addCartoonBox(headPivot, 0.065, 0.13, 0.18, 1, 0.025, redMat, 0, 0.28, 0.04, false, false)
  addCartoonBox(headPivot, 0.06, 0.10, 0.06, 1, 0.02, redMat, 0, 0.04, 0.17, false, false)
  addCartoonBox(headPivot, 0.09, 0.068, 0.11, 1, 0.02, beakMat, 0, 0.11, 0.19, false, false)
  addCartoonAnimalEye(headPivot, -0.12, 0.16, 0.09, 0.048, 'side')
  addCartoonAnimalEye(headPivot, 0.12, 0.16, 0.09, 0.048, 'side')

  // Iconic arched layered rooster tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.08, -0.20)
  torsoPivot.add(tailPivot)
  const t1 = addCartoonBox(tailPivot, 0.12, 0.28, 0.10, 1, 0.035, tailBlueMat, 0, 0.14, -0.06, true, false)
  t1.rotation.x = -0.35
  const t2 = addCartoonBox(tailPivot, 0.10, 0.24, 0.09, 1, 0.03, redMat, 0.04, 0.18, -0.15, false, false)
  t2.rotation.x = -0.95
  const t3 = addCartoonBox(tailPivot, 0.10, 0.22, 0.09, 1, 0.03, wingMat, -0.04, 0.15, -0.13, false, false)
  t3.rotation.x = -0.82

  let time = seed * 0.61
  let walkPhase = 0
  let walkBlend = 0
  let sleepBlend = 0
  root.userData.animation = {
    legs,
    wings,
    head: headPivot,
    tail: tailPivot,
    body: torsoPivot,
    update: (delta: number, moving: boolean, grazing = false, startled = false, _running = false, sleeping = false) => {
      time += delta
      sleepBlend += ((sleeping ? 1 : 0) - sleepBlend) * Math.min(1, delta * (sleeping ? 1.5 : 1.9))
      walkBlend += (((moving && sleepBlend < 0.1) ? 1 : 0) - walkBlend) * Math.min(1, delta * 12)
      if (moving && sleepBlend < 0.15) walkPhase += delta * 19
      for (const { pivot, side } of legs) pivot.rotation.x = Math.sin(walkPhase) * side * 0.68 * walkBlend * (1 - sleepBlend) + 1.05 * sleepBlend
      const flap = startled && !sleeping ? 0.25 + Math.abs(Math.sin(time * 24)) * 1.05 : Math.sin(time * 2.1) * 0.04 * (1 - walkBlend) * (1 - sleepBlend)
      for (const { pivot, side } of wings) pivot.rotation.z = side * flap
      body.position.y = -0.19 * sleepBlend * 1.16
      torsoPivot.position.y = 0.37 + (moving ? Math.abs(Math.sin(walkPhase)) * 0.03 * walkBlend : 0) * (1 - sleepBlend) + Math.sin(time * 1.05) * 0.01 * sleepBlend
      torsoPivot.rotation.z = Math.sin(walkPhase) * 0.055 * walkBlend * (1 - sleepBlend)
      const awakeHeadX = grazing ? 0.44 + Math.max(0, Math.sin(time * 10)) * 0.5 : Math.sin(time * 2.2) * 0.06
      headPivot.rotation.x = awakeHeadX * (1 - sleepBlend) + 0.3 * sleepBlend
      headPivot.rotation.y = (!moving && !grazing ? Math.sin(time * 1.5) * 0.32 : 0) * (1 - sleepBlend) + 0.52 * sleepBlend
      tailPivot.rotation.x = Math.sin(time * 3.8) * 0.08 * (1 - sleepBlend)
    },
  }
  attachBlobShadow(root, 0.32, 0.38, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/** Tiny adorable Straw-Yellow cartoon chick (Anak Ayam). */
export function createCartoonChick(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `chick_${seed}`
  root.userData.species = 'chick'
  root.userData.assetId = `animal.cartoon.chick.${seed}`

  const yellowMat = solidMat('#f1c40f', 0.58)
  const wingMat = solidMat('#e6b40c', 0.60)
  const orangeMat = solidMat('#e67e22', 0.54)

  const body = new THREE.Group()
  body.name = 'CartoonChickBody'
  body.scale.setScalar(0.56 + ((seed * 7) % 5) * 0.02)
  root.add(body)

  const legs: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.09, 0.16, 0)
    body.add(pivot)
    addCartoonBox(pivot, 0.045, 0.12, 0.045, 1, 0.015, orangeMat, 0, -0.06, 0, false, false)
    addCartoonBox(pivot, 0.09, 0.035, 0.12, 1, 0.012, orangeMat, 0, -0.14, 0.025, false, false)
    legs.push({ pivot, side })
  }

  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.28, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.30, 0.27, 0.32, 2, 0.12, yellowMat, 0, 0, 0, true, false)

  const wings: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.15, 0.02, 0)
    torsoPivot.add(pivot)
    addCartoonBox(pivot, 0.055, 0.12, 0.18, 1, 0.025, wingMat, side * 0.015, -0.03, -0.01, false, false)
    wings.push({ pivot, side })
  }

  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.14, 0.10)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, 0.26, 0.24, 0.25, 2, 0.10, yellowMat, 0, 0.08, 0.02, true, false)
  addCartoonBox(headPivot, 0.075, 0.055, 0.08, 1, 0.02, orangeMat, 0, 0.06, 0.15, false, false)
  addCartoonAnimalEye(headPivot, -0.08, 0.11, 0.145, 0.046, 'front')
  addCartoonAnimalEye(headPivot, 0.08, 0.11, 0.145, 0.046, 'front')

  let time = seed * 0.93
  let walkPhase = 0
  let walkBlend = 0
  let sleepBlend = 0
  root.userData.animation = {
    legs,
    wings,
    head: headPivot,
    body: torsoPivot,
    update: (delta: number, moving: boolean, grazing = false, _startled = false, _running = false, sleeping = false) => {
      time += delta
      sleepBlend += ((sleeping ? 1 : 0) - sleepBlend) * Math.min(1, delta * (sleeping ? 1.6 : 2.0))
      walkBlend += (((moving && sleepBlend < 0.1) ? 1 : 0) - walkBlend) * Math.min(1, delta * 14)
      if (moving && sleepBlend < 0.15) walkPhase += delta * 26
      for (const { pivot, side } of legs) pivot.rotation.x = Math.sin(walkPhase) * side * 0.82 * walkBlend * (1 - sleepBlend) + 0.95 * sleepBlend
      for (const { pivot, side } of wings) pivot.rotation.z = side * (0.06 + Math.abs(Math.sin(time * 9)) * 0.12 * walkBlend) * (1 - sleepBlend)
      body.position.y = -0.12 * sleepBlend * body.scale.y
      torsoPivot.position.y = 0.28 + Math.abs(Math.sin(walkPhase)) * 0.045 * walkBlend * (1 - sleepBlend) + Math.sin(time * 1.2) * 0.008 * sleepBlend
      const awakeHeadX = grazing ? 0.48 + Math.max(0, Math.sin(time * 12)) * 0.45 : Math.sin(time * 3.5) * 0.08
      headPivot.rotation.x = awakeHeadX * (1 - sleepBlend) + 0.28 * sleepBlend
      headPivot.rotation.y = (!moving && !grazing ? Math.sin(time * 2.2) * 0.35 : 0) * (1 - sleepBlend) + 0.45 * sleepBlend
    },
  }
  attachBlobShadow(root, 0.16, 0.2, 0.015)
  root.userData.dispose = () => undefined
  return root
}

interface WaterfowlConfig {
  species: 'duck' | 'goose'
  bodyColor: string
  headColor: string
  neckColor?: string
  wingColor: string
  billColor: string
  scale: number
  neckHeight: number
  torsoSize: [number, number, number]
  headSize: number
  billWidth: number
  billLength: number
  knob?: boolean
}

function buildCartoonWaterfowl(seed: number, config: WaterfowlConfig): THREE.Group {
  const root = new THREE.Group()
  root.name = `${config.species}_${seed}`
  root.userData.species = config.species
  root.userData.assetId = `animal.cartoon.${config.species}.${seed}`
  root.userData.disableClipController = true

  const bodyMat = solidMat(config.bodyColor, 0.88)
  const headMat = solidMat(config.headColor, 0.82)
  const wingMat = solidMat(config.wingColor, 0.88)
  const billMat = solidMat(config.billColor, 0.68)

  const body = new THREE.Group()
  body.name = `Cartoon${config.species === 'goose' ? 'Goose' : 'Duck'}Body`
  body.scale.setScalar(config.scale)
  root.add(body)

  // Webbed orange feet (hidden softly under water line when floating)
  const legs: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.11, 0.16, 0)
    body.add(pivot)
    addCartoonBox(pivot, 0.04, 0.12, 0.04, 1, 0.012, billMat, 0, -0.06, 0, false, false)
    addCartoonBox(pivot, 0.11, 0.03, 0.14, 1, 0.01, billMat, 0, -0.14, 0.03, false, false)
    legs.push({ pivot, side })
  }

  const [tw, th, td] = config.torsoSize
  const baseTorsoY = 0.25
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, baseTorsoY, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, tw, th, td, 2, Math.min(tw, th) * 0.34, bodyMat, 0, 0, 0, true, false)

  // Rounded folded wings
  const wings: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * (tw * 0.5 + 0.01), 0.04, -0.01)
    torsoPivot.add(pivot)
    addCartoonBox(pivot, 0.07, th * 0.58, td * 0.62, 1, 0.025, wingMat, side * 0.02, -0.03, -0.02, true, false)
    wings.push({ pivot, side })
  }

  // Neck & head pivot (optional white mallard neck collar)
  const headPivot = new THREE.Group()
  headPivot.position.set(0, th * 0.35, td * 0.34)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, config.headSize * 0.62, config.neckHeight, config.headSize * 0.62, 1, 0.035, bodyMat, 0, config.neckHeight * 0.42, 0.02, true, false)
  if (config.neckColor) {
    addCartoonBox(headPivot, config.headSize * 0.66, 0.045, config.headSize * 0.66, 1, 0.015, solidMat(config.neckColor, 0.56), 0, config.neckHeight * 0.56, 0.02, false, false)
  }

  const headY = config.neckHeight * 0.92
  addCartoonBox(headPivot, config.headSize, config.headSize * 0.92, config.headSize * 1.02, 2, config.headSize * 0.32, headMat, 0, headY, 0.04, true, false)
  // Flat wide waterfowl bill
  addCartoonBox(headPivot, config.billWidth, 0.055, config.billLength, 1, 0.02, billMat, 0, headY - 0.025, 0.04 + config.headSize * 0.5 + config.billLength * 0.35, false, false)
  if (config.knob) {
    addCartoonBox(headPivot, 0.055, 0.05, 0.05, 1, 0.02, billMat, 0, headY + 0.025, 0.04 + config.headSize * 0.48, false, false)
  }
  addCartoonAnimalEye(headPivot, -config.headSize * 0.49, headY + 0.025, 0.09, config.headSize * 0.19, 'side')
  addCartoonAnimalEye(headPivot, config.headSize * 0.49, headY + 0.025, 0.09, config.headSize * 0.19, 'side')

  // Perky upturned tail puff
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, th * 0.15, -td * 0.48)
  torsoPivot.add(tailPivot)
  const tail = addCartoonBox(tailPivot, tw * 0.42, th * 0.46, 0.15, 1, 0.04, wingMat, 0, 0.06, -0.05, true, false)
  tail.rotation.x = -0.45

  let time = seed * 0.83
  let swimPhase = 0
  let moveBlend = 0
  let sleepBlend = 0

  const rig: CartoonAnimalRig = {
    legs,
    wings,
    head: headPivot,
    tail: tailPivot,
    body: torsoPivot,
    update: (delta: number, moving: boolean, grazing = false, _startled = false, _running = false, sleeping = false) => {
      time += delta
      sleepBlend += ((sleeping ? 1 : 0) - sleepBlend) * Math.min(1, delta * (sleeping ? 1.4 : 1.8))
      const target = moving && sleepBlend < 0.1 ? 1 : 0
      moveBlend += (target - moveBlend) * Math.min(1, delta * 9)
      if (moving && sleepBlend < 0.15) swimPhase += delta * (config.species === 'goose' ? 7.5 : 9.5)

      for (const { pivot, side } of legs) {
        pivot.rotation.x = Math.sin(swimPhase) * side * 0.42 * moveBlend * (1 - sleepBlend)
      }
      for (const { pivot, side } of wings) {
        pivot.rotation.z = side * (Math.sin(time * 2.0 + side) * 0.035) * (1 - sleepBlend)
      }
      // Gentle water bob + cute side-to-side waddle (calmer when sleeping)
      const bob = Math.sin(time * (sleeping ? 1.1 : 2.6)) * (sleeping ? 0.012 : 0.018)
      torsoPivot.position.y = baseTorsoY + bob
      torsoPivot.rotation.z = Math.sin(swimPhase) * 0.05 * moveBlend * (1 - sleepBlend)
      const awakeHeadX = grazing
        ? 0.48 + Math.sin(time * 6) * 0.12
        : Math.sin(time * 2.2) * 0.05 + Math.sin(swimPhase) * 0.05 * moveBlend
      headPivot.rotation.x = awakeHeadX * (1 - sleepBlend) + 0.36 * sleepBlend
      headPivot.rotation.y = (!moving && !grazing ? Math.sin(time * 1.4) * 0.28 : 0) * (1 - sleepBlend) + 0.85 * sleepBlend
      tailPivot.rotation.z = Math.sin(time * (moving ? 6.5 : 3.2)) * 0.18 * (1 - sleepBlend)
    },
  }

  root.userData.animation = rig
  attachBlobShadow(root, 0.32, 0.4, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/** Lightweight Roblox-style rounded cartoon duck (0 GLB). */
export function createCartoonDuck(seed = 1): THREE.Group {
  const variants = [
    { body: '#d8d2c6', head: '#1e7a4c', neck: '#f7f5f0', wing: '#7c5b3e', bill: '#e69526' },
    { body: '#faf6ee', head: '#faf6ee', neck: undefined, wing: '#ece5d8', bill: '#eb9e2e' },
    { body: '#b38b61', head: '#6b472d', neck: undefined, wing: '#876340', bill: '#de8e27' },
  ]
  const v = variants[((seed % variants.length) + variants.length) % variants.length]!
  return buildCartoonWaterfowl(seed, {
    species: 'duck',
    bodyColor: v.body,
    headColor: v.head,
    neckColor: v.neck,
    wingColor: v.wing,
    billColor: v.bill,
    scale: 0.96,
    neckHeight: 0.17,
    torsoSize: [0.36, 0.27, 0.50],
    headSize: 0.24,
    billWidth: 0.14,
    billLength: 0.15,
  })
}

/** Lightweight Roblox-style rounded cartoon goose (0 GLB). */
export function createCartoonGoose(seed = 1): THREE.Group {
  const white = seed % 2 === 0
  return buildCartoonWaterfowl(seed, {
    species: 'goose',
    bodyColor: white ? '#f7f5f0' : '#d5d2cc',
    headColor: white ? '#f7f5f0' : '#9c9892',
    wingColor: white ? '#e8e4dc' : '#b7b3ac',
    billColor: '#e27d29',
    scale: 1.12,
    neckHeight: 0.42,
    torsoSize: [0.42, 0.31, 0.58],
    headSize: 0.23,
    billWidth: 0.13,
    billLength: 0.16,
    knob: true,
  })
}
