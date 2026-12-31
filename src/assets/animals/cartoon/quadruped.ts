import * as THREE from 'three'
import { attachBlobShadow } from '../../core/performance'
import { addCartoonAnimalEye, addCartoonBox, makeCowSpotTexture, solidMat } from './common'

export interface CartoonAnimalRig {
  legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }>
  wings?: Array<{ pivot: THREE.Group; side: number }>
  tail?: THREE.Group
  head?: THREE.Group
  body?: THREE.Group
  ears?: Array<{ pivot: THREE.Group; side: number }>
  update: (delta: number, moving: boolean, grazing?: boolean, startled?: boolean, running?: boolean, sleeping?: boolean) => void
}

/**
 * Lightweight Roblox-style rounded cartoon Holstein cow (~850 tris, 0 fur shells, 0 GLB).
 * Forward is +Z. Hooves rest cleanly at y = 0.
 */
export function createCartoonCow(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `cow_${seed}`
  root.userData.species = 'cow'
  root.userData.assetId = `animal.cartoon.cow.${seed}`
  root.userData.disableClipController = true

  const spotTex = makeCowSpotTexture('#f5f5dc', seed % 3 === 0 ? '#5c3c28' : '#23201e', seed)
  const coatMat = new THREE.MeshStandardMaterial({ map: spotTex, roughness: 0.58 })
  const darkMat = solidMat('#2b2724', 0.62)
  const creamMat = solidMat('#f5f5dc', 0.58)
  const hoofMat = solidMat('#23201e', 0.56)
  const muzzleMat = solidMat('#efb6b2', 0.56)
  const nostrilMat = solidMat('#694542', 0.72)
  const hornMat = solidMat('#e6d9b8', 0.54)

  const body = new THREE.Group()
  body.name = 'CartoonCowBody'
  root.add(body)

  // Scale variation per individual for lively herd feel
  const s = 0.94 + ((seed * 17) % 13) * 0.01
  body.scale.setScalar(s)

  // Legs (hip pivot at y = 0.62, hooves rest at y = 0)
  const legY = 0.62
  const legOffsets: Array<[number, number, number]> = [
    [-0.27, 0.44, 1], [0.27, 0.44, -1],
    [-0.27, -0.44, -1], [0.27, -0.44, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.21, 0.28, 0.21, 1, 0.045, coatMat, 0, -0.14, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.26, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.19, 0.24, 0.19, 1, 0.04, coatMat, 0, -0.12, 0)
    addCartoonBox(knee, 0.22, 0.14, 0.24, 1, 0.035, hoofMat, 0, -0.29, 0.01)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Chunky rounded torso
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.96, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.84, 0.72, 1.38, 1, 0.13, coatMat, 0, 0, 0)
  // Soft pink udder with 4 tiny teats (matching reference Dairy Cow)
  addCartoonBox(torsoPivot, 0.36, 0.14, 0.34, 1, 0.06, muzzleMat, 0, -0.36, -0.30, false, true)
  for (const [tx, tz] of [[-0.10, -0.22], [0.10, -0.22], [-0.10, -0.38], [0.10, -0.38]] as const) {
    addCartoonBox(torsoPivot, 0.055, 0.09, 0.055, 1, 0.02, muzzleMat, tx, -0.44, tz, false, false)
  }

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.20, 0.68)
  torsoPivot.add(headPivot)
  // Short neck bridge
  addCartoonBox(headPivot, 0.48, 0.44, 0.30, 1, 0.08, coatMat, 0, 0.0, 0.05)
  // Main rounded head block (segments=2 for friendly cheeks)
  addCartoonBox(headPivot, 0.54, 0.50, 0.48, 2, 0.11, coatMat, 0, 0.12, 0.31)
  // Pink snout/muzzle + nostrils
  addCartoonBox(headPivot, 0.44, 0.24, 0.22, 2, 0.07, muzzleMat, 0, -0.02, 0.54)
  addCartoonBox(headPivot, 0.055, 0.05, 0.04, 1, 0.02, nostrilMat, -0.10, 0.0, 0.645, false, false)
  addCartoonBox(headPivot, 0.055, 0.05, 0.04, 1, 0.02, nostrilMat, 0.10, 0.0, 0.645, false, false)
  // Cute cartoon eyes
  addCartoonAnimalEye(headPivot, -0.19, 0.20, 0.54, 0.078, 'front')
  addCartoonAnimalEye(headPivot, 0.19, 0.20, 0.54, 0.078, 'front')

  // Horns & wide cream-and-pink ears
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const horn = addCartoonBox(headPivot, 0.085, 0.18, 0.085, 1, 0.03, hornMat, side * 0.21, 0.40, 0.24)
    horn.rotation.z = -side * 0.32
    horn.rotation.x = 0.22

    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.27, 0.26, 0.24)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.22, 0.11, 0.12, 1, 0.035, creamMat, side * 0.09, -0.02, 0)
    ear.rotation.z = -side * 0.22
    const inner = addCartoonBox(earPivot, 0.14, 0.06, 0.04, 1, 0.015, muzzleMat, side * 0.09, -0.02, 0.05, false, false)
    inner.rotation.z = -side * 0.22
    ears.push({ pivot: earPivot, side })
  }

  // Swinging tufted tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.20, -0.68)
  torsoPivot.add(tailPivot)
  addCartoonBox(tailPivot, 0.09, 0.44, 0.09, 1, 0.03, coatMat, 0, -0.20, -0.03)
  addCartoonBox(tailPivot, 0.14, 0.16, 0.14, 1, 0.05, darkMat, 0, -0.45, -0.04)

  const rig = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.96, seed, 'cow')
  root.userData.animation = rig
  attachBlobShadow(root, 0.72, 1.05, 0.015)
  root.userData.dispose = () => undefined
  return root
}

/**
 * Lightweight Roblox-style rounded cloud-puffy cartoon sheep (~720 tris, 0 fur shells, 0 GLB).
 * Forward is +Z. Hooves rest cleanly at y = 0.
 */
export function createCartoonSheep(seed = 1): THREE.Group {
  const root = new THREE.Group()
  root.name = `sheep_${seed}`
  root.userData.species = 'sheep'
  root.userData.assetId = `animal.cartoon.sheep.${seed}`
  root.userData.disableClipController = true

  const woolColors = ['#f5f5dc', '#f1eee0', '#efe8d5']
  const woolMat = solidMat(woolColors[seed % woolColors.length]!, 0.72)
  const faceMat = solidMat('#d8bfa3', 0.60)
  const noseMat = solidMat('#e3a7a1', 0.56)
  const hoofMat = solidMat('#4a3c32', 0.60)

  const body = new THREE.Group()
  body.name = 'CartoonSheepBody'
  root.add(body)

  const s = 0.92 + ((seed * 19) % 15) * 0.01
  body.scale.setScalar(s)

  // Short sturdy legs (pivot at y = 0.42, bottom at y = 0)
  const legY = 0.42
  const legOffsets: Array<[number, number, number]> = [
    [-0.20, 0.28, 1], [0.20, 0.28, -1],
    [-0.20, -0.28, -1], [0.20, -0.28, 1],
  ]
  const legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }> = []
  for (const [lx, lz, phaseSign] of legOffsets) {
    const pivot = new THREE.Group()
    pivot.position.set(lx, legY, lz)
    body.add(pivot)
    addCartoonBox(pivot, 0.14, 0.19, 0.14, 1, 0.04, faceMat, 0, -0.095, 0)
    const knee = new THREE.Group()
    knee.position.set(0, -0.17, 0)
    pivot.add(knee)
    addCartoonBox(knee, 0.13, 0.17, 0.13, 1, 0.035, faceMat, 0, -0.085, 0)
    addCartoonBox(knee, 0.15, 0.10, 0.16, 1, 0.03, hoofMat, 0, -0.20, 0.01)
    legs.push({ pivot, side: phaseSign, knee })
  }

  // Fluffy layered LEGO-voxel wool coat matching the reference Sheep
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, 0.68, 0)
  body.add(torsoPivot)
  addCartoonBox(torsoPivot, 0.76, 0.58, 0.96, 1, 0.12, woolMat, 0, 0, 0)
  addCartoonBox(torsoPivot, 0.84, 0.42, 0.72, 1, 0.11, woolMat, 0, 0.02, 0.02)
  addCartoonBox(torsoPivot, 0.62, 0.34, 0.84, 1, 0.10, woolMat, 0, 0.16, -0.02)
  for (const [px, py, pz] of [
    [-0.36, 0.16, 0.24], [0.36, 0.16, 0.24],
    [-0.36, 0.16, -0.24], [0.36, 0.16, -0.24],
    [0, 0.24, 0.26], [0, 0.24, -0.26],
  ] as const) {
    addCartoonBox(torsoPivot, 0.28, 0.26, 0.28, 1, 0.08, woolMat, px, py, pz)
  }

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.12, 0.44)
  torsoPivot.add(headPivot)
  // Warm cream rounded sheep head + pink nose dot
  addCartoonBox(headPivot, 0.38, 0.36, 0.38, 2, 0.10, faceMat, 0, 0.02, 0.16)
  addCartoonBox(headPivot, 0.08, 0.055, 0.04, 1, 0.02, noseMat, 0, -0.03, 0.355, false, false)
  // Cute fluffy wool cap on forehead
  addCartoonBox(headPivot, 0.34, 0.18, 0.28, 1, 0.06, woolMat, 0, 0.20, 0.11)
  // Glossy cartoon eyes
  addCartoonAnimalEye(headPivot, -0.12, 0.07, 0.34, 0.062, 'front')
  addCartoonAnimalEye(headPivot, 0.12, 0.07, 0.34, 0.062, 'front')

  // Floppy ears
  const ears: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group()
    earPivot.position.set(side * 0.19, 0.08, 0.12)
    headPivot.add(earPivot)
    const ear = addCartoonBox(earPivot, 0.16, 0.08, 0.10, 1, 0.03, faceMat, side * 0.07, -0.03, 0)
    ear.rotation.z = -side * 0.48
    ears.push({ pivot: earPivot, side })
  }

  // Fluffy wagging tail puff
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.02, -0.47)
  torsoPivot.add(tailPivot)
  addCartoonBox(tailPivot, 0.19, 0.19, 0.19, 2, 0.08, woolMat, 0, -0.04, -0.07)

  const rig = makeQuadrupedAnimation(torsoPivot, headPivot, tailPivot, legs, ears, 0.68, seed, 'sheep')
  root.userData.animation = rig
  attachBlobShadow(root, 0.48, 0.66, 0.015)
  root.userData.dispose = () => undefined
  return root
}

export interface QuadrupedAnimConfig {
  walkSpeed?: number
  runSpeed?: number
  maxLegSwing?: number
  grazeAngle?: number
  tailWagSpeed?: number
  tailWagSpeedMoving?: number
  tailWagAmp?: number
  tailBaseX?: number
  earTwitchAmp?: number
  earTwitchSpeed?: number
  bounceAmp?: number
  sleepDrop?: number
}

const DEFAULT_SLEEP_DROP: Record<'cow' | 'sheep' | 'horse' | 'goat' | 'dog' | 'cat' | 'buffalo' | 'rabbit', number> = {
  horse: 0.77,
  cow: 0.56,
  buffalo: 0.52,
  goat: 0.42,
  sheep: 0.35,
  dog: 0.37,
  cat: 0.20,
  rabbit: 0.11,
}

export function makeQuadrupedAnimation(
  torsoPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  legs: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group }>,
  ears: Array<{ pivot: THREE.Group; side: number }>,
  baseTorsoY: number,
  seed: number,
  species: 'cow' | 'sheep' | 'horse' | 'goat' | 'dog' | 'cat' | 'buffalo' | 'rabbit',
  config: QuadrupedAnimConfig = {},
): CartoonAnimalRig {
  const walkSpeed = config.walkSpeed ?? (species === 'cow' ? 7.8 : 10.5)
  const runSpeed = config.runSpeed ?? 14.5
  const maxLegSwing = config.maxLegSwing ?? (species === 'cow' ? 0.52 : 0.64)
  const grazeAngle = config.grazeAngle ?? (species === 'cow' ? 0.62 : 0.56)
  const tailWagSpeed = config.tailWagSpeed ?? 2.8
  const tailWagSpeedMoving = config.tailWagSpeedMoving ?? 5.5
  const tailWagAmp = config.tailWagAmp ?? 0.24
  const tailBaseX = config.tailBaseX ?? 0.08
  const earTwitchAmp = config.earTwitchAmp ?? 0.08
  const earTwitchSpeed = config.earTwitchSpeed ?? 3.1
  const bounceAmp = config.bounceAmp ?? 0.032
  const sleepDrop = config.sleepDrop ?? DEFAULT_SLEEP_DROP[species]
  const bodyGroup = torsoPivot.parent

  let time = seed * 0.91
  let walkPhase = 0
  let walkBlend = 0
  let eatBlend = 0
  let sleepBlend = 0

  const smoothstep = (e0: number, e1: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }

  return {
    legs,
    head: headPivot,
    tail: tailPivot,
    body: torsoPivot,
    ears,
    update: (delta: number, moving: boolean, grazing = false, _startled = false, running = false, sleeping = false) => {
      time += delta
      const targetSleep = sleeping ? 1 : 0
      sleepBlend += (targetSleep - sleepBlend) * Math.min(1, delta * (sleeping ? 1.35 : 1.75))

      const targetWalk = moving && sleepBlend < 0.08 ? (running ? 1.18 : 1.0) : 0
      walkBlend += (targetWalk - walkBlend) * Math.min(1, delta * 12)
      if (moving && sleepBlend < 0.15) walkPhase += delta * (running ? runSpeed : walkSpeed)

      const targetEat = !moving && grazing && !sleeping ? 1 : 0
      eatBlend += (targetEat - eatBlend) * Math.min(1, delta * 5)

      // Staged natural stand -> lie down -> sleep transition
      const legTuck = smoothstep(0, 0.58, sleepBlend)
      const bodyDrop = smoothstep(0.16, 1.0, sleepBlend)
      const headRest = smoothstep(0.32, 1.0, sleepBlend)
      const sleepBreathe = Math.sin(time * 0.95) * 0.016 * bodyDrop

      // Legs swing when walking; knee joints fold naturally underneath when lying down to sleep.
      for (const { pivot, side, knee } of legs) {
        const isFront = pivot.position.z > 0
        const swing = Math.sin(walkPhase) * side
        const walkHip = swing * maxLegSwing * walkBlend
        if (knee) {
          // Natural sternal recumbency:
          // Front leg: upper angled forward (-0.55), knee bent sharply back (+1.95)
          // Back leg: thigh tucked forward (-1.05), hock/shin folded back (+2.25)
          const sleepHip = isFront ? -0.55 : -1.05
          const sleepKnee = isFront ? 1.95 : 2.25
          const walkKnee = Math.max(0, -swing) * 0.52 * walkBlend
          pivot.rotation.x = walkHip * (1 - legTuck) + sleepHip * legTuck
          knee.rotation.x = walkKnee * (1 - legTuck) + sleepKnee * legTuck
        } else {
          const tuckRot = isFront ? -0.9 : 0.9
          pivot.rotation.x = walkHip * (1 - legTuck) + tuckRot * legTuck
        }
      }

      // Lower the ENTIRE body group (torso + legs together) so folded legs & belly rest cleanly on y = 0.
      const awakeBreathe = Math.sin(time * 2.1) * 0.012
      const bounce = Math.abs(Math.sin(walkPhase)) * bounceAmp * walkBlend
      if (bodyGroup) {
        bodyGroup.position.y = -sleepDrop * bodyDrop * bodyGroup.scale.y
      }
      torsoPivot.position.y = baseTorsoY + (bounce + awakeBreathe * (1 - walkBlend)) * (1 - bodyDrop) + sleepBreathe
      torsoPivot.rotation.z = Math.sin(walkPhase) * 0.022 * walkBlend * (1 - bodyDrop) + 0.065 * bodyDrop
      torsoPivot.rotation.x = -0.04 * Math.sin(sleepBlend * Math.PI) // subtle forward dip while kneeling down

      // Head dip when grazing + sleepy nod & cozy tilt when resting
      const headDip = grazeAngle + Math.sin(time * 5.2) * 0.07
      const idleHeadX = Math.sin(time * 1.4) * 0.04
      const awakeHeadX = idleHeadX * (1 - eatBlend) + headDip * eatBlend
      const sleepHeadX = 0.34 + Math.sin(time * 0.95) * 0.03
      headPivot.rotation.x = awakeHeadX * (1 - headRest) + sleepHeadX * headRest
      headPivot.rotation.y = Math.sin(time * 0.85) * 0.14 * (1 - eatBlend) * (1 - walkBlend) * (1 - headRest) + 0.14 * headRest
      headPivot.rotation.z = 0.08 * headRest

      // Ear wiggle awake, relax down when asleep
      for (const { pivot, side } of ears) {
        const twitch = Math.sin(time * earTwitchSpeed + side * 1.7) * earTwitchAmp
        pivot.rotation.z = twitch * (1 - bodyDrop) - side * 0.18 * bodyDrop
      }

      // Tail wag awake, rests calmly when asleep
      const wag = Math.sin(time * (moving ? tailWagSpeedMoving : tailWagSpeed)) * tailWagAmp
      tailPivot.rotation.z = wag * (1 - bodyDrop)
      tailPivot.rotation.x = (tailBaseX + Math.sin(time * 1.9) * 0.08) * (1 - bodyDrop) + 0.25 * bodyDrop
    },
  }
}
