import * as THREE from 'three'
import { addShadowMesh, createTaperedTubeGeometry, ell, mat } from '../core'
import { addAnimalEye } from './common'
import type { AnimalRigLike } from './clip-retarget'

/** Lightweight Three.js-native Shepherd preset using reusable animal primitives (no model file). */
export function createShepherdDog(seed = 1): THREE.Group {
  const dog = new THREE.Group()
  dog.name = `ShepherdDog_${seed}`
  const tan = mat(0xb57b45, 0.92)
  const cream = mat(0xe2cfad, 0.9)
  const saddle = mat(0x34251f, 0.94)
  const innerEar = mat(0x704538, 0.92)
  const nose = mat(0x211b19, 0.55)
  const eyeSocket = mat(0x34251f, 0.8)
  const iris = mat(0x75452a, 0.36)
  const pupil = mat(0x100d0c, 0.25)
  const shine = new THREE.MeshBasicMaterial({ color: 0xfff7e9 })

  // Long chest and compact waist create the recognisable Shepherd silhouette.
  ell(dog, tan, [0.31, 0.32, 0.62], [0, 0.72, -0.04], 16)
  ell(dog, saddle, [0.292, 0.285, 0.42], [0, 0.77, -0.24], 14)
  ell(dog, cream, [0.19, 0.21, 0.38], [0, 0.63, 0.19], 14)
  ell(dog, tan, [0.255, 0.33, 0.34], [0, 0.91, 0.43], 16).rotation.x = -0.24

  const head = new THREE.Group()
  head.name = 'DogHead'
  head.position.set(0, 1.0, 0.64)
  dog.add(head)
  ell(head, tan, [0.205, 0.205, 0.25], [0, 0, 0.02], 16)
  ell(head, cream, [0.145, 0.105, 0.205], [0, -0.095, 0.20], 14)
  ell(head, nose, [0.063, 0.047, 0.062], [0, -0.065, 0.365], 12)
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.30, 7), tan)
    ear.position.set(side * 0.135, 0.225, 0.0)
    ear.rotation.z = -side * 0.16
    head.add(ear)
    ell(head, innerEar, [0.048, 0.115, 0.018], [side * 0.135, 0.235, 0.058], 8)
    addAnimalEye(head, {
      position: [side * 0.155, 0.055, 0.18], yaw: side * 0.65,
      socketMat: eyeSocket, irisMat: iris, pupilMat: pupil, highlightMat: shine, side, scale: 0.72,
    })
  }

  const legs: Array<{ pivot: THREE.Group; side: number; knee: THREE.Group; ankle: THREE.Group }> = []
  for (const z of [0.35, -0.42]) for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.name = z > 0 ? 'DogFrontLeg' : 'DogHindLeg'
    pivot.position.set(side * 0.20, 0.68, z)
    dog.add(pivot)
    const upper = ell(pivot, z > 0 ? tan : saddle, [0.095, 0.25, 0.105], [0, -0.13, 0], 10)
    if (z < 0) upper.rotation.z = -side * 0.12
    const knee = new THREE.Group()
    knee.name = 'DogKnee'
    knee.position.y = -0.29
    pivot.add(knee)
    ell(knee, tan, [0.060, 0.20, 0.065], [0, -0.10, 0.015], 9)
    const ankle = new THREE.Group()
    ankle.name = 'DogAnkle'
    ankle.position.y = -0.20
    knee.add(ankle)
    ell(ankle, saddle, [0.09, 0.065, 0.115], [0, -0.02, 0.035], 10)
    legs.push({ pivot, side, knee, ankle })
  }

  const tail = new THREE.Group()
  tail.name = 'DogTail'
  tail.position.set(0, 0.82, -0.57)
  dog.add(tail)
  addShadowMesh(tail, createTaperedTubeGeometry([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.04, -0.20),
    new THREE.Vector3(0, 0.10, -0.39), new THREE.Vector3(0, 0.16, -0.50),
  ], 0.075, 0.035, 10, 8, 0.9), saddle)

  const animation: AnimalRigLike = { legs, head, tail }
  dog.userData.animation = animation
  dog.userData.assetId = 'animal.dog.shepherd.v1'
  dog.userData.variant = 'shepherd'
  return dog
}
