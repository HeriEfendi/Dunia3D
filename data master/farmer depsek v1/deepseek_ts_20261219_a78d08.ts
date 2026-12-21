import * as THREE from 'three'
import type { FarmerMaterials } from '../types'

function addCard(
  parent: THREE.Object3D,
  material: THREE.Material,
  width: number,
  height: number,
  position: [number, number, number],
  rotation: [number, number, number],
) {
  const geo = new THREE.PlaneGeometry(width, height)
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.castShadow = true
  mesh.receiveShadow = false
  parent.add(mesh)
  return mesh
}

/**
 * Hair cards: eyebrows, moustache, beard, and a few head-hair wisps
 * visible under the hat. All built from alpha-textured planes.
 */
export function buildHair(head: THREE.Group, mats: FarmerMaterials): void {
  const card = mats.hairCard

  // ---- Eyebrows (3 small cards per side) ----
  for (const side of [-1, 1]) {
    addCard(head, card, 0.028, 0.012, [side * 0.036, 0.040, 0.088], [0, 0, -side * 0.12])
    addCard(head, card, 0.024, 0.010, [side * 0.052, 0.043, 0.081], [0, 0, -side * 0.25])
    addCard(head, card, 0.018, 0.009, [side * 0.022, 0.038, 0.092], [0, 0, 0])
  }

  // ---- Moustache (2 cards, one per side) ----
  for (const side of [-1, 1]) {
    addCard(head, card, 0.026, 0.011, [side * 0.014, -0.042, 0.088], [0, 0, -side * 0.15])
  }

  // ---- Beard (chin + cheeks) — a handful of cards following the jaw ----
  const beardCards: Array<{ pos: [number, number, number]; rot: [number, number, number]; size: [number, number] }> = [
    { pos: [0, -0.085, 0.055], rot: [0.3, 0, 0], size: [0.045, 0.05] },
    { pos: [0, -0.075, 0.072], rot: [0.2, 0, 0], size: [0.04, 0.04] },
    { pos: [-0.028, -0.07, 0.06], rot: [0.2, 0.4, 0], size: [0.03, 0.045] },
    { pos: [0.028, -0.07, 0.06], rot: [0.2, -0.4, 0], size: [0.03, 0.045] },
    { pos: [-0.05, -0.05, 0.035], rot: [0.1, 0.7, 0], size: [0.025, 0.045] },
    { pos: [0.05, -0.05, 0.035], rot: [0.1, -0.7, 0], size: [0.025, 0.045] },
    { pos: [-0.045, -0.02, 0.055], rot: [0, 0.6, 0], size: [0.022, 0.035] },
    { pos: [0.045, -0.02, 0.055], rot: [0, -0.6, 0], size: [0.022, 0.035] },
  ]
  for (const bc of beardCards) {
    addCard(head, card, bc.size[0], bc.size[1], bc.pos, bc.rot)
  }

  // ---- Head hair wisps under the hat (temple + back) ----
  const hairCards: Array<{ pos: [number, number, number]; rot: [number, number, number]; size: [number, number] }> = [
    { pos: [-0.075, 0.03, 0.03], rot: [0, 0.9, 0.3], size: [0.025, 0.05] },
    { pos: [0.075, 0.03, 0.03], rot: [0, -0.9, -0.3], size: [0.025, 0.05] },
    { pos: [-0.06, 0.04, -0.05], rot: [0.2, 1.2, 0], size: [0.03, 0.05] },
    { pos: [0.06, 0.04, -0.05], rot: [0.2, -1.2, 0], size: [0.03, 0.05] },
    { pos: [0, 0.04, -0.075], rot: [0.4, 0, 0], size: [0.04, 0.05] },
  ]
  for (const hc of hairCards) {
    addCard(head, card, hc.size[0], hc.size[1], hc.pos, hc.rot)
  }
}