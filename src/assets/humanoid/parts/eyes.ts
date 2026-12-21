import * as THREE from 'three'
import * as geometry from '../../core/geometry'
import { makeMaterial } from '../materials/basic'
import type { HumanoidEye, HumanoidEyelid } from '../types'

export const IPD = 0.066
export const EYE_Y = 0.020
export const EYE_Z = 0.079
export const EYEBALL_RADIUS = 0.011

export interface EyesResult {
  eyes: HumanoidEye[]
  eyelids: { upper: HumanoidEyelid[]; lower: HumanoidEyelid[] }
}

/** Build articulated humanoid eyes, blinking eyelids, and brows. */
export function buildEyes(
  head: THREE.Group,
  skin: THREE.Material,
  brow: THREE.Material,
  irisColor = 0x5c3e2a,
): EyesResult {
  const eyes: HumanoidEye[] = []
  const upper: HumanoidEyelid[] = []
  const lower: HumanoidEyelid[] = []

  for (const side of [-1, 1]) {
    const socket = new THREE.Group()
    socket.position.set(side * (IPD * 0.5), EYE_Y, EYE_Z)
    socket.rotation.y = side * 0.16
    head.add(socket)

    const group = new THREE.Group()
    socket.add(group)
    geometry.addSphere(group, makeMaterial(0x493932, 0.78), [0, 0, -0.001], [0.014, 0.011, 0.006], 16, 10)
    geometry.addSphere(group, makeMaterial(0xe9e0d2, 0.35), [0, 0, 0.004], [0.0115, 0.009, 0.0055], 16, 10)
    geometry.addSphere(group, makeMaterial(irisColor, 0.42), [0, -0.0005, 0.0085], [0.006, 0.0064, 0.0032], 12, 8)
    geometry.addSphere(group, makeMaterial(0x1e1815, 0.5), [0, -0.0005, 0.011], [0.0032, 0.0038, 0.002], 10, 6)
    geometry.addSphere(group, makeMaterial(0xffffff, 0.16), [-0.002, 0.003, 0.0122], [0.0016, 0.0016, 0.001], 8, 6)

    for (const role of ['upper', 'lower'] as const) {
      const pivot = new THREE.Group()
      pivot.position.set(0, 0, 0.004)
      group.add(pivot)
      const geometryRange = role === 'upper' ? 0 : Math.PI
      geometry.addMesh(
        pivot,
        new THREE.SphereGeometry(0.0125, 18, 8, 0, Math.PI * 2, geometryRange, Math.PI / 2),
        skin,
        new THREE.Vector3(0, role === 'upper' ? 0.0045 : -0.0045, 0.0018),
      )
      const entry = { pivot, side, role }
      ;(role === 'upper' ? upper : lower).push(entry)
    }

    geometry.addTube(
      head,
      [[side * 0.056, 0.044, 0.075], [side * 0.036, 0.050, 0.088], [side * 0.016, 0.045, 0.089]],
      0.0032,
      brow,
      12,
    )
    eyes.push({ group, socket })
  }
  return { eyes, eyelids: { upper, lower } }
}
