import * as THREE from 'three'
import { attachBlobShadow } from '../../core/performance'
import { addCartoonAnimalEye, addCartoonBox, solidMat } from './common'
import { makeQuadrupedAnimation } from './quadruped'

/** Stylized Roblox-cartoon Deer (Rusa) with tall slim legs and branching antlers. */
export function createCartoonDeer(seed = 1): THREE.Group {
  const group = new THREE.Group()
  group.name = `CartoonDeer_${seed}`
  const coatHex = seed % 2 === 0 ? '#a97446' : '#9c683d'
  const coat = solidMat(coatHex, 0.72)
  const belly = solidMat('#ebd7ba', 0.78)
  const hoof = solidMat('#2e231c', 0.8)
  const antlerMat = solidMat('#d8c4a0', 0.7)
  const noseMat = solidMat('#2b201b', 0.5)

  const body = new THREE.Group()
  body.position.y = 0.78
  group.add(body)

  addCartoonBox(body, 0.58, 0.5, 1.12, 3, 0.14, coat, 0, 0, 0)
  addCartoonBox(body, 0.44, 0.16, 0.86, 2, 0.06, belly, 0, -0.2, 0)

  // Tail with white underside
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.14, -0.56)
  addCartoonBox(tailPivot, 0.14, 0.24, 0.14, 2, 0.05, belly, 0, 0.08, -0.05)
  body.add(tailPivot)

  // Neck & head
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.22, 0.46)
  addCartoonBox(headPivot, 0.24, 0.46, 0.26, 2, 0.08, coat, 0, 0.22, 0.06)
  addCartoonBox(headPivot, 0.34, 0.32, 0.46, 3, 0.1, coat, 0, 0.48, 0.24)
  addCartoonBox(headPivot, 0.22, 0.18, 0.26, 2, 0.06, belly, 0, 0.42, 0.48)
  addCartoonBox(headPivot, 0.11, 0.08, 0.08, 2, 0.03, noseMat, 0, 0.46, 0.61)
  addCartoonAnimalEye(headPivot, 0.17, 0.52, 0.32, 0.045, 'side')
  addCartoonAnimalEye(headPivot, -0.17, 0.52, 0.32, 0.045, 'side')

  // Ears
  for (const s of [-1, 1]) {
    const ear = addCartoonBox(headPivot, 0.09, 0.22, 0.12, 2, 0.03, coat, s * 0.2, 0.66, 0.16)
    ear.rotation.z = -s * 0.5
  }

  // Branching antlers
  for (const s of [-1, 1]) {
    const main = addCartoonBox(headPivot, 0.055, 0.46, 0.055, 2, 0.02, antlerMat, s * 0.14, 0.82, 0.16)
    main.rotation.z = -s * 0.35
    const tine = addCartoonBox(headPivot, 0.045, 0.24, 0.045, 2, 0.015, antlerMat, s * 0.28, 0.9, 0.24)
    tine.rotation.set(0.45, 0, -s * 0.55)
  }
  body.add(headPivot)

  // Slim tall legs
  const legOffsets: Array<[number, number]> = [
    [-0.19, 0.38], [0.19, 0.38], [-0.19, -0.38], [0.19, -0.38],
  ]
  const legs = legOffsets.map(([x, z], i) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.62, z)
    addCartoonBox(pivot, 0.13, 0.52, 0.14, 2, 0.04, coat, 0, -0.26, 0)
    addCartoonBox(pivot, 0.14, 0.12, 0.16, 2, 0.03, hoof, 0, -0.56, 0.01)
    group.add(pivot)
    return { pivot, side: i % 2 === 0 ? -1 : 1 }
  })

  group.userData.animation = makeQuadrupedAnimation(
    body,
    headPivot,
    tailPivot,
    legs,
    [],
    0.78,
    seed,
    'horse',
    { walkSpeed: 9.5, runSpeed: 15.0, maxLegSwing: 0.55 },
  )
  attachBlobShadow(group, 0.5, 0.85, 0.015)
  return group
}

/** Stylized Roblox-cartoon Wild Boar (Babi Hutan) with tusks and bristled back. */
export function createCartoonBoar(seed = 1): THREE.Group {
  const group = new THREE.Group()
  group.name = `CartoonBoar_${seed}`
  const coat = solidMat(seed % 2 === 0 ? '#5b4333' : '#4a382c', 0.8)
  const bristle = solidMat('#2e221b', 0.88)
  const snout = solidMat('#8f6858', 0.72)
  const tusk = solidMat('#f5eedc', 0.4)
  const hoof = solidMat('#241c17', 0.82)

  const body = new THREE.Group()
  body.position.y = 0.5
  group.add(body)

  addCartoonBox(body, 0.68, 0.56, 0.98, 3, 0.16, coat, 0, 0, 0)
  // Bristled crest
  addCartoonBox(body, 0.18, 0.14, 0.82, 2, 0.05, bristle, 0, 0.3, -0.02)

  // Tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.08, -0.5)
  addCartoonBox(tailPivot, 0.08, 0.08, 0.22, 2, 0.03, bristle, 0, 0, -0.08)
  body.add(tailPivot)

  // Head & tusks
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.08, 0.44)
  addCartoonBox(headPivot, 0.5, 0.44, 0.46, 3, 0.12, coat, 0, 0.02, 0.18)
  addCartoonBox(headPivot, 0.28, 0.2, 0.16, 2, 0.06, snout, 0, -0.06, 0.44)
  addCartoonAnimalEye(headPivot, 0.24, 0.1, 0.24, 0.042, 'side')
  addCartoonAnimalEye(headPivot, -0.24, 0.1, 0.24, 0.042, 'side')

  for (const s of [-1, 1]) {
    addCartoonBox(headPivot, 0.12, 0.14, 0.08, 2, 0.03, bristle, s * 0.18, 0.24, 0.1)
    const t = addCartoonBox(headPivot, 0.065, 0.18, 0.065, 2, 0.02, tusk, s * 0.15, -0.02, 0.47)
    t.rotation.set(0.35, 0, -s * 0.4)
  }
  body.add(headPivot)

  const legOffsets: Array<[number, number]> = [
    [-0.22, 0.3], [0.22, 0.3], [-0.22, -0.3], [0.22, -0.3],
  ]
  const legs = legOffsets.map(([x, z], i) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.36, z)
    addCartoonBox(pivot, 0.16, 0.28, 0.17, 2, 0.05, coat, 0, -0.14, 0)
    addCartoonBox(pivot, 0.17, 0.09, 0.18, 2, 0.03, hoof, 0, -0.31, 0.01)
    group.add(pivot)
    return { pivot, side: i % 2 === 0 ? -1 : 1 }
  })

  group.userData.animation = makeQuadrupedAnimation(
    body,
    headPivot,
    tailPivot,
    legs,
    [],
    0.5,
    seed,
    'goat',
    { walkSpeed: 10.5, runSpeed: 15.5, maxLegSwing: 0.5 },
  )
  attachBlobShadow(group, 0.42, 0.62, 0.015)
  return group
}

/** Stylized Roblox-cartoon Wolf (Serigala) with pointed ears and bushy tail. */
export function createCartoonWolf(seed = 1): THREE.Group {
  const group = new THREE.Group()
  group.name = `CartoonWolf_${seed}`
  const fur = solidMat(seed % 2 === 0 ? '#6e7680' : '#59616b', 0.78)
  const chest = solidMat('#d8dce0', 0.8)
  const dark = solidMat('#2c3238', 0.75)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.85,
  })

  const body = new THREE.Group()
  body.position.y = 0.62
  group.add(body)

  addCartoonBox(body, 0.52, 0.44, 0.98, 3, 0.13, fur, 0, 0, 0)
  addCartoonBox(body, 0.4, 0.34, 0.46, 2, 0.1, chest, 0, -0.05, 0.28)

  // Bushy tail
  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.08, -0.5)
  const tail = addCartoonBox(tailPivot, 0.18, 0.18, 0.54, 2, 0.07, fur, 0, -0.04, -0.24)
  tail.rotation.x = -0.35
  addCartoonBox(tailPivot, 0.16, 0.16, 0.18, 2, 0.06, dark, 0, -0.14, -0.46)
  body.add(tailPivot)

  // Head
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.18, 0.44)
  addCartoonBox(headPivot, 0.42, 0.38, 0.42, 3, 0.11, fur, 0, 0.12, 0.14)
  addCartoonBox(headPivot, 0.24, 0.18, 0.3, 2, 0.06, chest, 0, 0.04, 0.38)
  addCartoonBox(headPivot, 0.1, 0.08, 0.07, 2, 0.02, dark, 0, 0.09, 0.52)

  for (const s of [-1, 1]) {
    addCartoonBox(headPivot, 0.11, 0.2, 0.09, 2, 0.03, fur, s * 0.15, 0.36, 0.1)
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.04), eyeMat)
    eye.position.set(s * 0.12, 0.18, 0.34)
    headPivot.add(eye)
  }
  body.add(headPivot)

  const legOffsets: Array<[number, number]> = [
    [-0.18, 0.33], [0.18, 0.33], [-0.18, -0.33], [0.18, -0.33],
  ]
  const legs = legOffsets.map(([x, z], i) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.48, z)
    addCartoonBox(pivot, 0.14, 0.4, 0.15, 2, 0.045, fur, 0, -0.2, 0)
    addCartoonBox(pivot, 0.15, 0.09, 0.17, 2, 0.03, dark, 0, -0.43, 0.02)
    group.add(pivot)
    return { pivot, side: i % 2 === 0 ? -1 : 1 }
  })

  group.userData.animation = makeQuadrupedAnimation(
    body,
    headPivot,
    tailPivot,
    legs,
    [],
    0.62,
    seed,
    'dog',
    { walkSpeed: 11.0, runSpeed: 16.5, maxLegSwing: 0.56 },
  )
  attachBlobShadow(group, 0.42, 0.72, 0.015)
  return group
}

/** Stylized Roblox-cartoon Bear (Beruang) — large forest apex predator. */
export function createCartoonBear(seed = 1): THREE.Group {
  const group = new THREE.Group()
  group.name = `CartoonBear_${seed}`
  const fur = solidMat(seed % 2 === 0 ? '#5c3a21' : '#4a2e1a', 0.86)
  const muzzle = solidMat('#b99068', 0.8)
  const dark = solidMat('#23160f', 0.7)

  const body = new THREE.Group()
  body.position.y = 0.82
  group.add(body)

  addCartoonBox(body, 0.96, 0.82, 1.38, 3, 0.22, fur, 0, 0, 0)
  // Broad shoulder hump
  addCartoonBox(body, 0.82, 0.28, 0.58, 3, 0.12, fur, 0, 0.36, 0.28)

  const tailPivot = new THREE.Group()
  tailPivot.position.set(0, 0.1, -0.68)
  addCartoonBox(tailPivot, 0.2, 0.2, 0.18, 2, 0.08, fur, 0, 0, -0.05)
  body.add(tailPivot)

  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.26, 0.62)
  addCartoonBox(headPivot, 0.66, 0.58, 0.58, 3, 0.16, fur, 0, 0.12, 0.22)
  addCartoonBox(headPivot, 0.36, 0.28, 0.32, 2, 0.09, muzzle, 0, 0.0, 0.5)
  addCartoonBox(headPivot, 0.16, 0.11, 0.1, 2, 0.04, dark, 0, 0.08, 0.66)
  addCartoonAnimalEye(headPivot, 0.18, 0.22, 0.5, 0.055, 'front')
  addCartoonAnimalEye(headPivot, -0.18, 0.22, 0.5, 0.055, 'front')

  for (const s of [-1, 1]) {
    addCartoonBox(headPivot, 0.18, 0.18, 0.12, 2, 0.06, fur, s * 0.26, 0.42, 0.12)
  }
  body.add(headPivot)

  const legOffsets: Array<[number, number]> = [
    [-0.31, 0.42], [0.31, 0.42], [-0.31, -0.42], [0.31, -0.42],
  ]
  const legs = legOffsets.map(([x, z], i) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.58, z)
    addCartoonBox(pivot, 0.28, 0.48, 0.3, 2, 0.08, fur, 0, -0.24, 0)
    addCartoonBox(pivot, 0.3, 0.14, 0.36, 2, 0.05, dark, 0, -0.5, 0.03)
    group.add(pivot)
    return { pivot, side: i % 2 === 0 ? -1 : 1 }
  })

  group.userData.animation = makeQuadrupedAnimation(
    body,
    headPivot,
    tailPivot,
    legs,
    [],
    0.82,
    seed,
    'buffalo',
    { walkSpeed: 7.2, runSpeed: 12.0, maxLegSwing: 0.42 },
  )
  attachBlobShadow(group, 0.78, 1.08, 0.015)
  return group
}
