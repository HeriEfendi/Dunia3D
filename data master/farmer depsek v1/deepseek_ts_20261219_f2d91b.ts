import * as THREE from 'three'
import type { FarmerMaterials } from '../types'
import { addLathe, addMesh, addSphere } from '../utils/geometry'

/** Straw hat scaled to the narrower head. Crown radius ~0.11 m, brim ~0.20 m. */
export function buildHat(head: THREE.Group, mats: FarmerMaterials): void {
  // Brim (flattened sphere for a soft upward curve).
  addSphere(head, mats.straw, [0, 0.098, 0], [0.20, 0.014, 0.195], 40, 12)

  // Tapered crown.
  addLathe(
    head,
    [
      [0.088, 0.095], [0.105, 0.104], [0.109, 0.122],
      [0.100, 0.198], [0.091, 0.212], [0.012, 0.212],
    ],
    mats.straw,
    [0, 0, 0],
    36,
  )

  const band = addMesh(head, new THREE.TorusGeometry(0.104, 0.011, 8, 40), mats.hatBand, new THREE.Vector3(0, 0.114, 0))
  band.rotation.x = Math.PI / 2

  // Decorative weave rings.
  for (const radius of [0.125, 0.155, 0.18]) {
    const ring = addMesh(
      head,
      new THREE.TorusGeometry(radius, 0.0012, 4, 64),
      new THREE.MeshStandardMaterial({ color: 0xa98b4e, roughness: 0.96 }),
      new THREE.Vector3(0, 0.099, 0),
    )
    ring.rotation.x = Math.PI / 2
  }
}