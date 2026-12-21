import * as THREE from 'three'
import type { ArmEntry, FarmerMaterials } from '../types'
import { addMesh, addSegment, addSphere } from '../utils/geometry'

export function buildArms(parent: THREE.Object3D, mats: FarmerMaterials): ArmEntry[] {
  const arms: ArmEntry[] = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.245, 1.485, 0)
    parent.add(pivot)

    addSphere(pivot, mats.shirt, [0, -0.015, 0], [0.078, 0.09, 0.083])
    addSegment(pivot, new THREE.Vector3(0, -0.035, 0), new THREE.Vector3(side * 0.008, -0.325, 0), 0.075, 0.064, mats.shirt, 20)
    addSphere(pivot, mats.shirt, [side * 0.008, -0.325, 0], [0.064, 0.068, 0.064])

    const cuff = addMesh(pivot, new THREE.TorusGeometry(0.061, 0.006, 8, 24), mats.shirt, new THREE.Vector3(side * 0.008, -0.335, 0))
    cuff.rotation.x = Math.PI / 2

    const forearm = new THREE.Group()
    forearm.position.set(side * 0.008, -0.345, 0)
    pivot.add(forearm)

    addSegment(forearm, new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 0.008, -0.315, 0.005), 0.052, 0.036, mats.skin, 18)
    addSphere(forearm, mats.skin, [side * 0.008, -0.315, 0.005], [0.037, 0.045, 0.038], 18, 12)

    const hand = new THREE.Group()
    hand.position.set(side * 0.008, -0.345, 0.008)
    forearm.add(hand)
    addSphere(hand, mats.skin, [0, -0.012, 0], [0.043, 0.052, 0.031], 18, 12)

    for (let finger = 0; finger < 4; finger++) {
      const x = (finger - 1.5) * 0.018
      const length = finger === 1 || finger === 2 ? 0.055 : 0.047
      addSegment(
        hand,
        new THREE.Vector3(x, -0.038, 0.008),
        new THREE.Vector3(x + side * 0.003, -0.038 - length, 0.011),
        0.008, 0.006, mats.skin, 8,
      )
    }
    addSegment(
      hand,
      new THREE.Vector3(side * -0.03, -0.006, 0.012),
      new THREE.Vector3(side * -0.055, -0.04, 0.024),
      0.011, 0.008, mats.skin, 8,
    )

    arms.push({ pivot, side, forearm, hand })
  }
  return arms
}