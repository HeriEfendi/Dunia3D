import * as THREE from 'three'
import { box, cylinder, mat, mesh } from '../../../assets/core'
import {
  addGableWall,
  addPitchedRoof,
  addWindow,
  getBrickMaterial,
  getIronMaterial,
  getRoofMaterial,
  getStoneMaterial,
  getWoodSidingMaterial,
} from '../../../assets/buildings'

/** Charming clapboard farmhouse with stone plinth, tiled roof, chimney, porch, shutters, and flower boxes. */
export function createFarmhouse(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'Farmhouse'

  const wallMat = getWoodSidingMaterial(0xfff3d6, 3, 2, false)
  const gableWallMat = getWoodSidingMaterial(0xfff3d6, 2.5, 1.5, false)
  const roofMat = getRoofMaterial('shingle', 0xd35400, 4, 2.5)
  const stone = getStoneMaterial(0xa8adb2, 3, 0.5)
  const brick = getBrickMaterial(0xc85a32, 1.2, 2.5)
  const trim = mat(0xffffff, 0.52)
  const wood = getWoodSidingMaterial(0x9e6334, 1.5, 1, true)
  const deckWood = getWoodSidingMaterial(0xb87a46, 2, 1.5, false)
  const shutterColor = 0x2ecc71
  const iron = getIronMaterial()
  const brass = new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.30, metalness: 0.62 })

  // Stone foundation plinth (y = 0..0.34).
  box(g, [7.18, 0.34, 6.18], stone, [0, 0.17, 0])

  // Main clapboard house volume.
  box(g, [7.0, 3.1, 6.0], wallMat, [0, 1.89, 0])

  // Painted corner trim boards.
  for (const x of [-3.5, 3.5]) {
    for (const z of [-3.0, 3.0]) {
      box(g, [0.22, 3.12, 0.22], trim, [x, 1.89, z])
    }
  }

  // Gable attic triangular walls & shingled pitched roof via shared building kit.
  addGableWall(g, [[-3.5, 0], [3.5, 0], [0, 2.25]], 5.98, 3.44, gableWallMat)
  addPitchedRoof(g, {
    halfSpan: 3.5,
    rise: 2.25,
    depth: 6.0,
    yBase: 3.44,
    overhangX: 0.58,
    overhangZ: 0.475,
    thickness: 0.18,
    roofMat,
    fasciaMat: trim,
    ridgeMat: mat(0xa04000, 0.54),
  })

  // Brick chimney with mortar cap and terracotta flue pot.
  box(g, [0.85, 2.6, 0.85], brick, [2.15, 5.25, -1.25])
  box(g, [1.02, 0.16, 1.02], stone, [2.15, 6.56, -1.25])
  cylinder(g, 0.18, 0.22, 0.36, mat(0x9a5540, 0.85), [2.15, 6.80, -1.25], 12)

  // Covered front porch (+Z) with deck, steps, posts, railings, and sloped awning.
  const porchDepth = 1.45
  const porchW = 4.6
  const porchZ = 3.0 + porchDepth / 2
  // Stone porch skirt + plank deck
  box(g, [porchW + 0.12, 0.26, porchDepth + 0.08], stone, [0, 0.13, porchZ])
  box(g, [porchW, 0.10, porchDepth], deckWood, [0, 0.31, porchZ])
  // Low front wooden step grounded at y = 0
  box(g, [1.55, 0.16, 0.38], deckWood, [0, 0.08, 3.0 + porchDepth + 0.18])
  // Porch awning roof
  const awning = box(g, [porchW + 0.32, 0.14, porchDepth + 0.36], roofMat, [0, 2.76, porchZ + 0.06])
  awning.rotation.x = 0.20
  box(g, [porchW + 0.34, 0.14, 0.08], trim, [0, 2.60, porchZ + porchDepth / 2 + 0.22])
  // Support posts and railings
  const postPositions = [-porchW / 2 + 0.12, -0.82, 0.82, porchW / 2 - 0.12]
  for (const px of postPositions) {
    box(g, [0.14, 2.28, 0.14], trim, [px, 1.50, 3.0 + porchDepth - 0.12])
    box(g, [0.22, 0.14, 0.22], stone, [px, 0.42, 3.0 + porchDepth - 0.12])
  }
  // Porch side railings with balusters
  for (const side of [-1, 1]) {
    const rx = side * 1.52
    box(g, [1.32, 0.08, 0.10], trim, [rx, 1.12, 3.0 + porchDepth - 0.12])
    box(g, [1.32, 0.06, 0.08], trim, [rx, 0.48, 3.0 + porchDepth - 0.12])
    for (let b = -2; b <= 2; b++) {
      box(g, [0.05, 0.62, 0.05], trim, [rx + b * 0.24, 0.80, 3.0 + porchDepth - 0.12])
    }
    // Side rail return to wall
    box(g, [0.10, 0.08, porchDepth - 0.12], trim, [side * (porchW / 2 - 0.12), 1.12, porchZ - 0.04])
  }

  // Hanging porch lantern casting warm visual accent.
  const lanternGlass = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffaa44,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  })
  box(g, [0.03, 0.22, 0.03], iron, [0.55, 2.52, 3.45])
  mesh(g, new THREE.CylinderGeometry(0.08, 0.06, 0.18, 6), lanternGlass, [0.55, 2.34, 3.45])
  cylinder(g, 0.02, 0.11, 0.07, iron, [0.55, 2.45, 3.45], 6)

  // Paneled front door with white casing & brass handle.
  box(g, [1.24, 2.18, 0.12], trim, [0, 1.44, 3.01])
  box(g, [1.02, 2.02, 0.10], wood, [0, 1.36, 3.04])
  for (const py of [0.85, 1.75]) {
    for (const px of [-0.22, 0.22]) {
      box(g, [0.32, 0.62, 0.05], mat(0x633e24, 0.85), [px, py, 3.08])
    }
  }
  mesh(g, new THREE.SphereGeometry(0.045, 10, 8), brass, [0.36, 1.32, 3.12])

  // Front windows with shutters & attic window.
  for (const x of [-2.15, 2.15]) {
    addWindow(g, 1.02, 1.12, [x, 1.88, 3.01], 0, 0xf7f2e7, shutterColor)
  }
  addWindow(g, 0.82, 0.92, [0, 4.30, 3.00], 0, 0xf7f2e7)

  // Rear windows.
  for (const x of [-1.85, 1.85]) {
    addWindow(g, 1.02, 1.12, [x, 1.88, -3.01], Math.PI, 0xf7f2e7, shutterColor)
  }
  addWindow(g, 0.82, 0.92, [0, 4.30, -3.00], Math.PI, 0xf7f2e7)

  // Side windows with flower boxes!
  const foliageMat = mat(0x2ecc71, 0.56)
  const flowerColors = [0xff6b81, 0xf1c40f, 0x3498db]
  for (const side of [-1, 1]) {
    for (const wz of [-1.25, 1.25]) {
      addWindow(g, 0.96, 1.06, [side * 3.51, 1.88, wz], side * Math.PI / 2, 0xf7f2e7, shutterColor)
      // Planter box beneath window sill
      box(g, [0.24, 0.18, 0.92], wood, [side * 3.63, 1.24, wz])
      for (let f = -1; f <= 1; f++) {
        mesh(g, new THREE.SphereGeometry(0.11, 8, 6), foliageMat, [side * 3.64, 1.38, wz + f * 0.25])
        mesh(g, new THREE.SphereGeometry(0.045, 6, 5), mat(flowerColors[(f + 2) % 3]!, 0.7), [side * 3.69, 1.46, wz + f * 0.25])
      }
    }
  }

  return g
}
