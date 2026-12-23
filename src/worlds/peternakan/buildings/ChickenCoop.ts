import * as THREE from 'three'
import { box, mat } from '../../../assets/core'
import {
  addGableWall,
  addPitchedRoof,
  getIronMaterial,
  getRoofMaterial,
  getStoneMaterial,
  getWoodSidingMaterial,
} from '../../../assets/buildings'

/** Elevated timber chicken coop with ramp, side nesting box, screened vent window, and shingled roof. */
export function createChickenCoop(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'ChickenCoop'

  const wallMat = getWoodSidingMaterial(0xd98a45, 2, 1.2, true)
  const trimMat = getWoodSidingMaterial(0x9e5b27, 1, 1, true)
  const roofMat = getRoofMaterial('shingle', 0xc0392b, 2.5, 1.5)
  const stone = getStoneMaterial(0xb5babf, 1, 1)
  const darkInterior = mat(0x2f231a, 0.72)
  const wireMat = mat(0x7b8894, 0.42)
  const iron = getIronMaterial()

  // Sturdy corner stilts seated on concrete foot pads (y = 0..0.44).
  for (const [x, z] of [[-1.08, -0.78], [1.08, -0.78], [-1.08, 0.78], [1.08, 0.78]]) {
    box(g, [0.22, 0.08, 0.22], stone, [x, 0.04, z])
    box(g, [0.12, 0.44, 0.12], trimMat, [x, 0.26, z])
  }
  // Cross tie beams under floor
  box(g, [2.32, 0.10, 0.10], trimMat, [0, 0.42, -0.78])
  box(g, [2.32, 0.10, 0.10], trimMat, [0, 0.42, 0.78])
  box(g, [0.10, 0.10, 1.66], trimMat, [-1.08, 0.42, 0])
  box(g, [0.10, 0.10, 1.66], trimMat, [1.08, 0.42, 0])

  // Planked timber coop house box (y = 0.44..1.72).
  box(g, [2.40, 1.28, 1.80], wallMat, [0, 1.08, 0])
  // Corner framing posts
  for (const x of [-1.20, 1.20]) for (const z of [-0.90, 0.90]) {
    box(g, [0.10, 1.30, 0.10], trimMat, [x, 1.08, z])
  }

  // Gable walls & overhanging shingled roof via shared building kit.
  addGableWall(g, [[-1.20, 0], [1.20, 0], [0, 0.80]], 1.78, 1.72, wallMat)
  addPitchedRoof(g, {
    halfSpan: 1.20,
    rise: 0.80,
    depth: 1.80,
    yBase: 1.72,
    overhangX: 0.34,
    overhangZ: 0.24,
    thickness: 0.11,
    roofMat,
    ridgeMat: trimMat,
  })

  // Chicken pop-hole doorway (+Z) with framed casing and hinged drop door tilted to side.
  box(g, [0.58, 0.72, 0.08], trimMat, [0, 0.82, 0.91])
  box(g, [0.46, 0.62, 0.06], darkInterior, [0, 0.79, 0.93])

  // Slatted wooden ramp leading cleanly from pop-hole threshold down to ground (y = 0.00).
  const rampLen = Math.hypot(0.82, 0.48)
  const rampAngle = Math.atan2(0.48, 0.82)
  const ramp = new THREE.Group()
  ramp.position.set(0, 0.24, 1.32)
  ramp.rotation.x = rampAngle
  g.add(ramp)
  box(ramp, [0.46, 0.05, rampLen], wallMat, [0, 0, 0])
  for (let i = -3; i <= 3; i++) {
    box(ramp, [0.42, 0.035, 0.04], trimMat, [0, 0.04, i * 0.13])
  }

  // Screened wire-mesh vent window beside doorway.
  for (const sx of [-0.72, 0.72]) {
    box(g, [0.54, 0.46, 0.07], trimMat, [sx, 1.22, 0.91])
    box(g, [0.44, 0.36, 0.05], darkInterior, [sx, 1.22, 0.925])
    for (let i = -2; i <= 2; i++) {
      box(g, [0.018, 0.36, 0.02], wireMat, [sx + i * 0.085, 1.22, 0.95])
    }
    for (let i = -1; i <= 1; i++) {
      box(g, [0.44, 0.018, 0.02], wireMat, [sx, 1.22 + i * 0.10, 0.95])
    }
  }

  // Side nesting box extension (+X) with sloped hinged roof lid and iron latch.
  box(g, [0.46, 0.56, 1.32], wallMat, [1.43, 0.82, 0])
  const lid = box(g, [0.56, 0.07, 1.42], roofMat, [1.45, 1.15, 0])
  lid.rotation.z = -0.26
  box(g, [0.04, 0.12, 0.06], iron, [1.66, 0.98, 0])

  // Side human-access hinged door (-X).
  box(g, [0.08, 1.02, 0.78], trimMat, [-1.21, 1.02, 0])
  box(g, [0.05, 0.90, 0.66], wallMat, [-1.24, 1.02, 0])
  box(g, [0.06, 0.08, 0.12], iron, [-1.26, 1.02, 0.24])

  return g
}
