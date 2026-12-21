import * as THREE from 'three'
import { box, cylinder, mat, mesh } from '../shared'
import {
  addWindow,
  getIronMaterial,
  getRoofMaterial,
  getStoneMaterial,
  getWoodSidingMaterial,
} from './materials'

/** Classic red gambrel-roof barn with stone foundation, sliding doors, hayloft hoist, and cupola. */
export function createBarn(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'Barn'

  const siding = getWoodSidingMaterial(0x9b2f26, 3, 1.5, true)
  const gableSiding = getWoodSidingMaterial(0x9b2f26, 2.5, 1.2, true)
  const roofMat = getRoofMaterial('metal', 0x3b3835, 4, 2)
  const stone = getStoneMaterial(0x88867f, 4, 0.6)
  const trim = mat(0xf3ede0, 0.80)
  const darkWood = getWoodSidingMaterial(0x523522, 1, 1, true)
  const darkInterior = mat(0x1f1916, 0.96)
  const iron = getIronMaterial()

  // Grounded stone foundation plinth (y = 0..0.34).
  box(g, [10.16, 0.34, 8.16], stone, [0, 0.17, 0])

  // Main red board-and-batten timber walls.
  box(g, [10, 4.7, 8], siding, [0, 2.69, 0])

  // White vertical corner trim boards & horizontal top frieze.
  for (const x of [-5, 5]) {
    for (const z of [-4, 4]) {
      box(g, [0.24, 4.72, 0.24], trim, [x, 2.69, z])
    }
  }
  for (const z of [-4.02, 4.02]) {
    box(g, [10.2, 0.18, 0.12], trim, [0, 4.98, z])
  }

  // Iconic gambrel gable walls (base y = 5.04 -> knee y = 6.95 -> ridge y = 8.45).
  const profile: Array<[number, number]> = [
    [-5.0, 0.0],
    [5.0, 0.0],
    [3.15, 1.92],
    [0.0, 3.38],
    [-3.15, 1.92],
  ]
  const gableShape = new THREE.Shape()
  gableShape.moveTo(profile[0]![0], profile[0]![1])
  for (let i = 1; i < profile.length; i++) gableShape.lineTo(profile[i]![0], profile[i]![1])
  gableShape.closePath()
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 7.98, bevelEnabled: false })
  gableGeo.translate(0, 0, -3.99)
  mesh(g, gableGeo, gableSiding, [0, 5.04, 0])

  // Sloped standing-seam gambrel roof panels with eaves overhang and white fascia.
  const segments: Array<[number, number, number, number]> = [
    [5.0, 0.0, 3.15, 1.92],
    [3.15, 1.92, 0.0, 3.38],
  ]
  for (const side of [-1, 1]) {
    for (let i = 0; i < segments.length; i++) {
      const [x1, y1, x2, y2] = segments[i]!
      const dx = (x2 - x1) * side
      const dy = y2 - y1
      const len = Math.hypot(dx, dy) + (i === 0 ? 0.55 : 0.20)
      const angle = Math.atan2(dy, dx)
      const mx = side * ((x1 + x2) / 2) + (i === 0 ? side * 0.18 : 0)
      const my = 5.04 + (y1 + y2) / 2 + (i === 0 ? -0.10 : 0.09)

      const sheet = box(g, [len, 0.16, 8.72], roofMat, [mx, my, 0])
      sheet.rotation.z = angle
      // White fascia edge trim front and back
      for (const fz of [-4.32, 4.32]) {
        const fascia = box(g, [len + 0.04, 0.20, 0.09], trim, [mx, my - 0.02, fz])
        fascia.rotation.z = angle
      }
    }
  }
  // Metal ridge cap along peak
  box(g, [0.34, 0.16, 8.76], iron, [0, 8.50, 0])

  // Double sliding barn doors (+Z front) with recessed boards, white X-braces, iron rail & handles.
  box(g, [3.4, 3.7, 0.14], trim, [0, 2.02, 4.02])
  box(g, [3.08, 3.55, 0.12], darkWood, [0, 1.95, 4.05])
  box(g, [0.08, 3.55, 0.10], trim, [0, 1.95, 4.10]) // center seam
  for (const side of [-1, 1]) {
    const doorX = side * 0.78
    // X-braces per door leaf
    for (const rot of [0.43, -0.43]) {
      const brace = box(g, [0.13, 3.52, 0.07], trim, [doorX, 1.95, 4.12])
      brace.rotation.z = rot
    }
    // Outer vertical frame stiles
    box(g, [0.13, 3.55, 0.08], trim, [doorX - 0.70, 1.95, 4.12])
    box(g, [0.13, 3.55, 0.08], trim, [doorX + 0.70, 1.95, 4.12])
    box(g, [1.54, 0.13, 0.08], trim, [doorX, 3.66, 4.12])
    box(g, [1.54, 0.13, 0.08], trim, [doorX, 0.24, 4.12])
    // Iron pull handle
    box(g, [0.05, 0.34, 0.10], iron, [side * 0.18, 1.75, 4.18])
  }
  // Overhead sliding door iron track rail and roller hangers
  box(g, [6.4, 0.10, 0.10], iron, [0, 3.92, 4.16])
  for (const hx of [-1.25, -0.35, 0.35, 1.25]) {
    box(g, [0.08, 0.28, 0.12], iron, [hx, 3.82, 4.17])
  }

  // Hayloft opening with hinged shutters and projecting wooden hoist beam + pulley.
  box(g, [1.46, 1.56, 0.14], trim, [0, 6.20, 4.02])
  box(g, [1.22, 1.32, 0.10], darkInterior, [0, 6.20, 4.05])
  for (const side of [-1, 1]) {
    const shutter = box(g, [0.62, 1.32, 0.08], siding, [side * 0.90, 6.20, 4.18])
    shutter.rotation.y = side * -0.45
    box(g, [0.12, 0.06, 0.04], iron, [side * 0.64, 6.55, 4.12])
    box(g, [0.12, 0.06, 0.04], iron, [side * 0.64, 5.85, 4.12])
  }
  // Hoist beam & pulley under peak
  box(g, [0.18, 0.18, 1.25], darkWood, [0, 7.82, 4.45])
  cylinder(g, 0.12, 0.12, 0.08, iron, [0, 7.58, 4.92], 12).rotation.z = Math.PI / 2

  // Rear matching double barn door (-Z) simplified with X-brace.
  box(g, [2.6, 3.2, 0.12], trim, [0, 1.80, -4.02])
  box(g, [2.3, 3.0, 0.10], darkWood, [0, 1.75, -4.05])
  for (const rot of [0.62, -0.62]) {
    const brace = box(g, [0.12, 3.4, 0.06], trim, [0, 1.75, -4.11])
    brace.rotation.z = rot
  }

  // Side multi-pane windows (3 per flank).
  for (const side of [-1, 1]) {
    for (const wz of [-2.4, 0, 2.4]) {
      addWindow(g, 1.05, 1.05, [side * 5.01, 2.85, wz], side * Math.PI / 2, 0xf3ede0)
    }
  }

  // Ventilated roof cupola with pyramidal cap & iron weathervane.
  const cupola = new THREE.Group()
  cupola.position.set(0, 8.45, 0)
  g.add(cupola)
  box(cupola, [1.55, 1.15, 1.55], siding, [0, 0.55, 0])
  for (const x of [-0.76, 0.76]) for (const z of [-0.76, 0.76]) {
    box(cupola, [0.12, 1.18, 0.12], trim, [x, 0.55, z])
  }
  for (const side of [-1, 1]) {
    // Louvered vent frames
    box(cupola, [0.85, 0.62, 0.08], darkInterior, [0, 0.58, side * 0.78])
    box(cupola, [0.08, 0.62, 0.85], darkInterior, [side * 0.78, 0.58, 0])
    for (let l = -1; l <= 1; l++) {
      box(cupola, [0.82, 0.06, 0.12], trim, [0, 0.58 + l * 0.18, side * 0.80])
      box(cupola, [0.12, 0.06, 0.82], trim, [side * 0.80, 0.58 + l * 0.18, 0])
    }
  }
  const cap = mesh(cupola, new THREE.ConeGeometry(1.32, 0.95, 4), roofMat, [0, 1.56, 0])
  cap.rotation.y = Math.PI / 4
  cylinder(cupola, 0.025, 0.025, 0.95, iron, [0, 2.38, 0], 8)
  box(cupola, [0.78, 0.04, 0.04], iron, [0, 2.66, 0])
  box(cupola, [0.04, 0.04, 0.78], iron, [0, 2.66, 0])

  return g
}
