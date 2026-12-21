import * as THREE from 'three'
import type { FarmerMaterials, LimbEntry } from '../types'
import { addLathe, addMesh, addSegment, addSphere, addTube } from '../utils/geometry'

/** Legs + boots. Ground contact is at y = 0 in local space (pivot at hip 0.92). */
export function buildLegs(parent: THREE.Object3D, mats: FarmerMaterials): LimbEntry[] {
  const legs: LimbEntry[] = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.108, 0.92, 0)
    parent.add(pivot)

    // Trousers — slightly tapered thigh → calf → ankle.
    addLathe(
      pivot,
      [
        [0.062, -0.84], [0.068, -0.82], [0.068, -0.78],
        [0.071, -0.62], [0.078, -0.45], [0.088, -0.26],
        [0.100, -0.11], [0.104, -0.015], [0.096, 0.035],
      ],
      mats.denim,
      [0, 0, 0],
      28,
    )

    // Outer seam + rolled hem.
    addTube(
      pivot,
      [
        [side * 0.066, -0.78, 0.018],
        [side * 0.072, -0.55, 0.025],
        [side * 0.084, -0.30, 0.035],
        [side * 0.092, -0.09, 0.025],
      ],
      0.0021, mats.stitch, 28,
    )
    const cuff = addMesh(pivot, new THREE.TorusGeometry(0.066, 0.008, 8, 28), mats.denim, new THREE.Vector3(0, -0.79, 0))
    cuff.rotation.x = Math.PI / 2

    // Boot shaft (lathe) — overlaps trouser hem at -0.84 to -0.70.
    addLathe(
      pivot,
      [[0.055, -0.86], [0.060, -0.82], [0.061, -0.74], [0.058, -0.69]],
      mats.leather,
      [0, 0, 0],
      24,
    )
    // Rounded toe cap.
    addSphere(pivot, mats.leather, [0, -0.845, 0.072], [0.076, 0.048, 0.142], 24, 16)
    // Flat sole (flattened sphere) — bottom at local y = -0.92, world y = 0.
    addSphere(pivot, mats.sole, [0, -0.912, 0.072], [0.079, 0.008, 0.148], 24, 12)
    // Toe stitching.
    addTube(
      pivot,
      [[-0.052, -0.82, 0.12], [-0.03, -0.81, 0.165], [0.02, -0.81, 0.172], [0.052, -0.82, 0.12]],
      0.0018, mats.dark, 16,
    )

    legs.push({ pivot, side })
  }
  return legs
}

/** Exported so factory can verify ground contact. */
export const LEG_GROUND_OFFSET = 0.0