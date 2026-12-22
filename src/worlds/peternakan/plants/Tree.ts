import * as THREE from 'three'
import { mesh } from '../../../assets/core'
import { getBarkMaterial } from '../../../assets/buildings'
import { addCanopyClusters, createFlaredTrunk, createScallopedCone } from '../../../assets/plants'

const pineMaterials = [0x244f28, 0x2d6131, 0x387439, 0x458642].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 }),
)
const broadleafMaterials = [0x3b6e2d, 0x4a8235, 0x5c9640, 0x407630].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.90, metalness: 0 }),
)

/** Tree composed from the shared plant kit (`variant % 3 === 2` builds a broadleaf oak/maple, else conifer). */
export function createTree(scale = 1, variant = 0): THREE.Group {
  const g = new THREE.Group()
  g.scale.setScalar(scale)
  const bark = getBarkMaterial(0x583c26)
  const isBroadleaf = Math.abs(variant) % 3 === 2

  if (isBroadleaf) {
    g.add(createFlaredTrunk(2.55, 0.22, 0.36, bark))
    for (const [rx, rz, ox, oy, oz] of [
      [0.45, 0.30, 0.28, 2.25, 0.14],
      [-0.50, -0.25, -0.24, 2.35, -0.18],
      [0.10, 0.52, -0.32, 2.30, 0.08],
    ] as const) {
      const limb = mesh(g, new THREE.CylinderGeometry(0.08, 0.15, 1.35, 7), bark, [ox * 0.8, oy + 0.45, oz * 0.8])
      limb.rotation.x = rx
      limb.rotation.z = rz
    }
    addCanopyClusters(
      g,
      [
        { pos: [0, 3.65, 0], scale: [1.45, 1.15, 1.35], matIndex: 0 },
        { pos: [-0.95, 3.25, 0.45], scale: [0.95, 0.82, 0.92], matIndex: 1 },
        { pos: [0.98, 3.30, -0.32], scale: [1.00, 0.85, 0.94], matIndex: 2 },
        { pos: [0.32, 3.40, 0.95], scale: [0.88, 0.78, 0.86], matIndex: 3 },
        { pos: [-0.38, 3.45, -0.92], scale: [0.92, 0.80, 0.88], matIndex: 1 },
        { pos: [0.12, 4.45, 0.08], scale: [0.98, 0.82, 0.95], matIndex: 2 },
      ],
      broadleafMaterials,
    )
    return g
  }

  g.add(createFlaredTrunk(2.35, 0.20, 0.34, bark))
  const tiers: Array<[number, number, number, number, number, number]> = [
    [2.25, 2.15, 1.95, 7, 0.14, 0],
    [3.15, 1.78, 1.75, 6, 0.12, 1],
    [3.98, 1.40, 1.62, 7, 0.10, 2],
    [4.74, 1.02, 1.42, 6, 0.08, 2],
    [5.38, 0.66, 1.25, 5, 0.05, 3],
  ]
  const spinOffset = (variant * 0.73) % (Math.PI * 2)
  for (let i = 0; i < tiers.length; i++) {
    const [y, radius, height, lobes, droop, mIdx] = tiers[i]!
    const bough = mesh(g, createScallopedCone(radius, height, 14, lobes, droop), pineMaterials[mIdx]!, [0, y, 0])
    bough.rotation.y = spinOffset + i * 0.68
  }
  return g
}
