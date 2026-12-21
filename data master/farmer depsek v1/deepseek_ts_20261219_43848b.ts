import * as THREE from 'three'
import type { FarmerMaterials } from '../types'
import { addLathe, addSphere } from '../utils/geometry'

/**
 * Skull + face + jaw, built for realistic human proportions:
 *   width  ~0.156 m, height ~0.226 m, depth ~0.19 m  (adult male, no hair).
 * Eyes are NOT built here — see parts/eyes.ts.
 * Hair/beard are NOT built here — see parts/hair.ts.
 */
export function buildHead(parent: THREE.Object3D, mats: FarmerMaterials): THREE.Group {
  const head = new THREE.Group()
  head.position.set(0, 1.715, 0)
  parent.add(head)

  // Cranium — slightly taller than wide, deeper front-to-back.
  addSphere(head, mats.skin, [0, 0.02, -0.01], [0.075, 0.085, 0.088], 32, 24)

  // Lower face / jaw — narrower than cranium, pushed slightly forward.
  addSphere(head, mats.skin, [0, -0.045, 0.015], [0.065, 0.075, 0.075], 28, 20)

  // Forehead highlight (subtle, keeps skinLight useful).
  addSphere(head, mats.skinLight, [0, 0.055, 0.055], [0.058, 0.042, 0.042], 24, 16)

  // Ears — proper height ~0.06 m, at x = ±0.078.
  for (const side of [-1, 1]) {
    addSphere(head, mats.skin, [side * 0.078, -0.01, -0.005], [0.020, 0.036, 0.028], 16, 12)
    addSphere(head, mats.skinLight, [side * 0.087, -0.012, 0.012], [0.007, 0.018, 0.010], 12, 8)
  }

  // Nose — realistic width 0.03 m, positioned at y ≈ -0.02.
  addSphere(head, mats.skin, [0, 0.002, 0.088], [0.018, 0.028, 0.026], 18, 14)  // bridge
  addSphere(head, mats.skinLight, [0, -0.018, 0.1], [0.020, 0.016, 0.020], 16, 12)  // tip
  addSphere(head, mats.skin, [-0.015, -0.023, 0.093], [0.007, 0.005, 0.007], 10, 8)  // nostril L
  addSphere(head, mats.skin, [0.015, -0.023, 0.093], [0.007, 0.005, 0.007], 10, 8)   // nostril R

  // Mouth (line + upper/lower lip silhouette).
  const mouthLine = addSphere(head, mats.mouth, [0, -0.055, 0.083], [0.024, 0.0035, 0.006], 16, 8)
  mouthLine.scale.set(0.024, 0.0035, 0.006)
  addSphere(head, mats.skin, [0, -0.048, 0.082], [0.025, 0.005, 0.007], 14, 8)  // upper lip
  addSphere(head, mats.skin, [0, -0.062, 0.079], [0.024, 0.006, 0.007], 14, 8)  // lower lip

  // Jaw pivot — a child group for mouth-open animation (currently holds a marker).
  const jaw = new THREE.Group()
  jaw.position.set(0, -0.05, 0)
  head.add(jaw)
  jaw.add(new THREE.Object3D())

  // Neck (child of head's parent so it stays fixed when head turns).
  addLathe(
    parent,
    [[0.045, -0.045], [0.052, -0.025], [0.052, 0.055], [0.043, 0.075]],
    mats.skin,
    [0, 1.585, 0],
    24,
  )

  return head
}