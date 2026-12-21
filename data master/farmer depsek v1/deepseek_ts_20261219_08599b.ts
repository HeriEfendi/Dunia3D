import * as THREE from 'three'
import type { EyeEntry, EyelidEntry, FarmerMaterials } from '../types'
import { addSphere } from '../utils/geometry'

/** Inter-pupillary distance for an adult ≈ 6.3 cm → ±0.0315 m. */
export const IPD = 0.063
export const EYE_Y = 0.015
export const EYE_Z = 0.07
export const EYEBALL_RADIUS = 0.012

export interface EyesResult {
  eyes: EyeEntry[]
  eyelids: { upper: EyelidEntry[]; lower: EyelidEntry[] }
}

export function buildEyes(head: THREE.Group, mats: FarmerMaterials): EyesResult {
  const eyes: EyeEntry[] = []
  const upperLids: EyelidEntry[] = []
  const lowerLids: EyelidEntry[] = []

  const r = EYEBALL_RADIUS

  for (const side of [-1, 1]) {
    const socket = new THREE.Group()
    socket.position.set(side * IPD / 2, EYE_Y, EYE_Z)
    head.add(socket)

    // Eye group — rotates for gaze. All children centered on the socket.
    const eyeGroup = new THREE.Group()
    socket.add(eyeGroup)

    // Eyeball: glossy sphere.
    const eyeball = addSphere(eyeGroup, mats.eyeball, [0, 0, 0], [r, r, r], 24, 16)

    // Iris as a shallow forward disc (slightly larger than eye front area).
    const iris = addSphere(eyeGroup, mats.iris, [0, 0, r * 0.92], [r * 0.52, r * 0.52, r * 0.12], 20, 12)

    // Pupil.
    const pupil = addSphere(eyeGroup, mats.pupil, [0, 0, r * 0.99], [r * 0.22, r * 0.22, r * 0.06], 14, 10)

    // Cornea: transparent shell in front of iris for depth.
    const cornea = addSphere(eyeGroup, mats.cornea, [0, 0, 0.001], [r * 0.98, r * 0.98, r * 0.98], 20, 14)
    cornea.castShadow = false
    cornea.receiveShadow = false
    cornea.renderOrder = 1

    eyes.push({ group: eyeGroup, socket })

    // Upper eyelid: shallow top cap that swings from "up" (open) to "front" (closed).
    const upperPivot = new THREE.Group()
    upperPivot.position.copy(socket.position)
    head.add(upperPivot)
    const upperGeo = new THREE.SphereGeometry(r * 1.06, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45)
    const upperMesh = new THREE.Mesh(upperGeo, mats.eyelid)
    upperMesh.castShadow = true
    upperPivot.add(upperMesh)
    upperLids.push({ pivot: upperPivot, side, role: 'upper' })

    // Lower eyelid: bottom cap, swings opposite direction.
    const lowerPivot = new THREE.Group()
    lowerPivot.position.copy(socket.position)
    head.add(lowerPivot)
    const lowerGeo = new THREE.SphereGeometry(r * 1.06, 20, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45)
    const lowerMesh = new THREE.Mesh(lowerGeo, mats.eyelid)
    lowerMesh.castShadow = true
    lowerPivot.add(lowerMesh)
    lowerLids.push({ pivot: lowerPivot, side, role: 'lower' })

    // (eyeball, iris, pupil, cornea already added above — keep references alive.)
    void eyeball
    void iris
    void pupil
  }

  return {
    eyes,
    eyelids: { upper: upperLids, lower: lowerLids },
  }
}