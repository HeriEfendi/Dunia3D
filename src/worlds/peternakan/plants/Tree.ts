import * as THREE from 'three'
import { mesh } from '../shared'
import { getBarkMaterial } from '../buildings/materials'

function createScallopedCone(radius: number, height: number, radialSegs: number, lobes: number, droop: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 3)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.02) {
      const angle = Math.atan2(z, x)
      const wave = 0.86 + 0.16 * Math.sin(angle * lobes) + 0.06 * Math.cos(angle * (lobes + 3))
      const factor = THREE.MathUtils.lerp(1, wave, THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1))
      pos.setX(i, x * factor)
      pos.setZ(i, z * factor)
      // Gentle natural bough droop around outer scalloped tips
      pos.setY(i, y - droop * (r / radius) * (0.5 + 0.5 * Math.sin(angle * lobes)))
    }
  }
  geo.computeVertexNormals()
  return geo
}

function createFlaredTrunk(height: number, topR: number, botR: number, bark: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 10, 4)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const t = (y + height * 0.5) / height // 0 at base, 1 at top
    if (t < 0.28) {
      const angle = Math.atan2(z, x)
      const flare = 1 + (1 - t / 0.28) * (0.34 + 0.22 * Math.sin(angle * 4))
      pos.setX(i, x * flare)
      pos.setZ(i, z * flare)
    }
  }
  geo.computeVertexNormals()
  const trunk = new THREE.Mesh(geo, bark)
  trunk.position.set(0, height * 0.5, 0)
  trunk.castShadow = true
  trunk.receiveShadow = true
  return trunk
}

const pineMaterials = [0x244f28, 0x2d6131, 0x387439, 0x458642].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 }),
)
const broadleafMaterials = [0x3b6e2d, 0x4a8235, 0x5c9640, 0x407630].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.90, metalness: 0 }),
)

/**
 * Detailed procedural tree with flared fissured-bark trunk and organic foliage.
 * Supports conifer (default) and lush broadleaf variants via `variant`.
 */
export function createTree(scale = 1, variant = 0): THREE.Group {
  const g = new THREE.Group()
  g.scale.setScalar(scale)
  const bark = getBarkMaterial(0x583c26)
  const isBroadleaf = Math.abs(variant) % 3 === 2

  if (isBroadleaf) {
    // Broadleaf oak/maple silhouette: sturdy flared trunk + forked branches + clustered matte canopy.
    g.add(createFlaredTrunk(2.55, 0.22, 0.36, bark))

    const branchSpecs: Array<[number, number, number, number, number]> = [
      [0.45, 0.30, 0.28, 2.25, 0.14],
      [-0.50, -0.25, -0.24, 2.35, -0.18],
      [0.10, 0.52, -0.32, 2.30, 0.08],
    ]
    for (const [rx, rz, ox, oy, oz] of branchSpecs) {
      const limb = mesh(g, new THREE.CylinderGeometry(0.08, 0.15, 1.35, 7), bark, [ox * 0.8, oy + 0.45, oz * 0.8])
      limb.rotation.x = rx
      limb.rotation.z = rz
    }

    const clusters: Array<[number, number, number, number, number, number, number]> = [
      [0, 3.65, 0, 1.45, 1.15, 1.35, 0],
      [-0.95, 3.25, 0.45, 0.95, 0.82, 0.92, 1],
      [0.98, 3.30, -0.32, 1.00, 0.85, 0.94, 2],
      [0.32, 3.40, 0.95, 0.88, 0.78, 0.86, 3],
      [-0.38, 3.45, -0.92, 0.92, 0.80, 0.88, 1],
      [0.12, 4.45, 0.08, 0.98, 0.82, 0.95, 2],
    ]
    for (const [x, y, z, sx, sy, sz, mIdx] of clusters) {
      const geo = new THREE.IcosahedronGeometry(1, 1)
      const blob = mesh(g, geo, broadleafMaterials[mIdx]!, [x, y, z])
      blob.scale.set(sx, sy, sz)
      blob.rotation.set(x * 0.4, z * 0.6, y * 0.2)
    }
    return g
  }

  // Layered conifer (spruce/pine) with flared trunk and scalloped drooping bough tiers.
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
