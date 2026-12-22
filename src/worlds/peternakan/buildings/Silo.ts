import * as THREE from 'three'
import { box, cylinder, mat, mesh } from '../../../assets/core'
import {
  getCorrugatedMetalMaterial,
  getIronMaterial,
  getStoneMaterial,
} from '../../../assets/buildings'

/** Galvanized steel grain silo with concrete base, dome ribs, external chute, and caged ladder. */
export function createSilo(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'Silo'

  const steel = getCorrugatedMetalMaterial(0xc0cbd3, 5, 3)
  const roofSteel = getCorrugatedMetalMaterial(0x93a0aa, 4, 2)
  const bandMat = mat(0x6d7982, 0.45)
  const concrete = getStoneMaterial(0x94948d, 3, 0.5)
  const iron = getIronMaterial()

  // Grounded concrete foundation pad (y = 0..0.38).
  cylinder(g, 1.98, 2.04, 0.38, concrete, [0, 0.19, 0], 28)

  // Galvanized corrugated silo cylinder body.
  cylinder(g, 1.80, 1.80, 9.0, steel, [0, 4.88, 0], 32)

  // Bolted horizontal steel tension hoops.
  for (const y of [1.4, 2.8, 4.2, 5.6, 7.0, 8.4, 9.25]) {
    const hoop = mesh(g, new THREE.TorusGeometry(1.82, 0.042, 8, 36), bandMat, [0, y, 0])
    hoop.rotation.x = Math.PI / 2
  }

  // Segmented dome roof cap with radial standing seam ribs.
  const capGeo = new THREE.SphereGeometry(1.83, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)
  capGeo.scale(1, 0.72, 1)
  mesh(g, capGeo, roofSteel, [0, 9.35, 0])

  const ribCount = 12
  for (let i = 0; i < ribCount; i++) {
    const angle = (i / ribCount) * Math.PI * 2
    const pts: THREE.Vector3[] = []
    for (let j = 0; j <= 8; j++) {
      const phi = (j / 8) * (Math.PI * 0.48)
      const r = 1.84 * Math.sin(phi)
      const y = 9.35 + 1.84 * 0.72 * Math.cos(phi)
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    mesh(g, new THREE.TubeGeometry(curve, 10, 0.022, 6, false), bandMat, [0, 0, 0])
  }

  // Roof apex ventilator hood.
  cylinder(g, 0.34, 0.38, 0.36, bandMat, [0, 10.76, 0], 16)
  cylinder(g, 0.08, 0.48, 0.24, roofSteel, [0, 11.04, 0], 16)

  // Exterior grain chute housing down the front (+Z).
  box(g, [0.76, 8.85, 0.58], roofSteel, [0, 4.82, 1.92])
  box(g, [0.84, 0.14, 0.66], bandMat, [0, 9.26, 1.92])
  // Small ground-level steel unloading door at chute base.
  box(g, [0.62, 1.15, 0.12], iron, [0, 0.96, 2.22])
  box(g, [0.10, 0.22, 0.08], bandMat, [0.20, 0.98, 2.29])

  // Side ladder with safety cage hoops climbing alongside the chute.
  const ladderX = 0.78
  const ladderZ = 1.98
  for (const dx of [-0.20, 0.20]) {
    box(g, [0.04, 9.1, 0.04], iron, [ladderX + dx, 4.85, ladderZ])
  }
  for (let y = 0.8; y <= 9.1; y += 0.38) {
    box(g, [0.42, 0.028, 0.028], iron, [ladderX, y, ladderZ])
  }
  for (let y = 2.8; y <= 9.0; y += 1.05) {
    const cage = mesh(g, new THREE.TorusGeometry(0.36, 0.02, 6, 16, Math.PI * 1.45), iron, [ladderX, y, ladderZ + 0.14])
    cage.rotation.x = Math.PI / 2
    cage.rotation.z = -Math.PI * 0.225
  }

  return g
}
