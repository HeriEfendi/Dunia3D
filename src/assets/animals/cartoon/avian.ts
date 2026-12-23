import * as THREE from 'three'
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

  const featherPalette = ['#faf6ee', '#f3e5cf', '#c99768', '#e8d7bd']
  const bodyColor = featherPalette[seed % featherPalette.length]!
  const wingColor = seed % 4 === 2 ? '#b17e52' : '#ece5d8'

  const featherMat = solidMat(bodyColor, 0.9)
  const wingMat = solidMat(wingColor, 0.9)
  const redMat = solidMat('#d13932', 0.72)
  const beakMat = solidMat('#e89b2d', 0.7)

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

  const rig: CartoonAnimalRig = {
    legs,
    wings,
    head: headPivot,
    tail: tailPivot,
    body: torsoPivot,
    update: (delta: number, moving: boolean, grazing = false, startled = false) => {
      time += delta
      const targetWalk = moving ? 1 : 0
      walkBlend += (targetWalk - walkBlend) * Math.min(1, delta * 12)
      if (moving) walkPhase += delta * 15

      const targetPeck = !moving && grazing && !startled ? 1 : 0
      peckBlend += (targetPeck - peckBlend) * Math.min(1, delta * 10)

      for (const { pivot, side } of legs) {
        pivot.rotation.x = Math.sin(walkPhase) * side * 0.52 * walkBlend
      }

      const flapAngle = startled
        ? 0.25 + Math.abs(Math.sin(time * 24)) * 1.05
        : Math.sin(time * 2.2) * 0.04 * (1 - walkBlend)
      for (const { pivot, side } of wings) {
        pivot.rotation.z = side * flapAngle
      }

      const hop = moving ? Math.abs(Math.sin(walkPhase)) * 0.032 * walkBlend : 0
      torsoPivot.position.y = 0.36 + hop
      torsoPivot.rotation.z = Math.sin(walkPhase) * 0.06 * walkBlend

      const peckNod = Math.max(0, Math.sin(time * 10.5)) * 0.55
      headPivot.rotation.x = (moving ? Math.sin(walkPhase * 2) * 0.14 : Math.sin(time * 2.6) * 0.06) * (1 - peckBlend) + (0.42 + peckNod) * peckBlend
      headPivot.rotation.y = !moving && !grazing ? Math.sin(time * 1.7) * 0.38 : 0

      tailPivot.rotation.x = Math.sin(time * 4.5) * 0.09
    },
  }

  root.userData.animation = rig
  root.userData.dispose = () => undefined
  return root
}

interface WaterfowlConfig {
  species: 'duck' | 'goose'
  bodyColor: string
  headColor: string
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

  // Neck & head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, th * 0.35, td * 0.34)
  torsoPivot.add(headPivot)
  addCartoonBox(headPivot, config.headSize * 0.62, config.neckHeight, config.headSize * 0.62, 1, 0.035, bodyMat, 0, config.neckHeight * 0.42, 0.02, true, false)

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

  const rig: CartoonAnimalRig = {
    legs,
    wings,
    head: headPivot,
    tail: tailPivot,
    body: torsoPivot,
    update: (delta: number, moving: boolean, grazing = false) => {
      time += delta
      const target = moving ? 1 : 0
      moveBlend += (target - moveBlend) * Math.min(1, delta * 9)
      if (moving) swimPhase += delta * (config.species === 'goose' ? 7.5 : 9.5)

      for (const { pivot, side } of legs) {
        pivot.rotation.x = Math.sin(swimPhase) * side * 0.42 * moveBlend
      }
      for (const { pivot, side } of wings) {
        pivot.rotation.z = side * (Math.sin(time * 2.0 + side) * 0.035)
      }
      // Gentle water bob + cute side-to-side waddle
      const bob = Math.sin(time * 2.6) * 0.018
      torsoPivot.position.y = baseTorsoY + bob
      torsoPivot.rotation.z = Math.sin(swimPhase) * 0.05 * moveBlend
      headPivot.rotation.x = grazing
        ? 0.48 + Math.sin(time * 6) * 0.12
        : Math.sin(time * 2.2) * 0.05 + Math.sin(swimPhase) * 0.05 * moveBlend
      headPivot.rotation.y = !moving && !grazing ? Math.sin(time * 1.4) * 0.28 : 0
      tailPivot.rotation.z = Math.sin(time * (moving ? 6.5 : 3.2)) * 0.18
    },
  }

  root.userData.animation = rig
  root.userData.dispose = () => undefined
  return root
}

/** Lightweight Roblox-style rounded cartoon duck (0 GLB). */
export function createCartoonDuck(seed = 1): THREE.Group {
  const variants = [
    { body: '#8f6b47', head: '#1f6a47', wing: '#6d5034', bill: '#e39a2b' },
    { body: '#faf6ee', head: '#faf6ee', wing: '#ece5d8', bill: '#eb9e2e' },
    { body: '#b38b61', head: '#6b472d', wing: '#876340', bill: '#de8e27' },
  ]
  const v = variants[((seed % variants.length) + variants.length) % variants.length]!
  return buildCartoonWaterfowl(seed, {
    species: 'duck',
    bodyColor: v.body,
    headColor: v.head,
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
