import * as THREE from 'three'
import { mesh, type Vec3 } from '../core'

/** Reusable flared tree trunk with root buttresses resting at y = 0. */
export function createFlaredTrunk(height: number, topR: number, botR: number, bark: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 10, 4)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const t = (y + height * 0.5) / height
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

/** Reusable scalloped drooping conifer bough tier geometry. */
export function createScallopedCone(
  radius: number,
  height: number,
  radialSegs: number,
  lobes: number,
  droop: number,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 3)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.02) {
      const angle = Math.atan2(z, x)
      const wave = 0.86 + 0.16 * Math.sin(angle * lobes) + 0.06 * Math.cos(angle * (lobes + 3))
      const factor = THREE.MathUtils.lerp(1, wave, THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1))
      pos.setX(i, x * factor)
      pos.setZ(i, z * factor)
      pos.setY(i, y - droop * (r / radius) * (0.5 + 0.5 * Math.sin(angle * lobes)))
    }
  }
  geo.computeVertexNormals()
  return geo
}

export interface CanopyCluster {
  pos: Vec3
  scale: Vec3
  matIndex: number
}

/** Reusable multi-cluster broadleaf foliage crown builder (for oak, maple, apple/fruit trees, bushes). */
export function addCanopyClusters(parent: THREE.Object3D, clusters: CanopyCluster[], materials: THREE.Material[]): void {
  const geo = new THREE.IcosahedronGeometry(1, 1)
  for (const c of clusters) {
    const blob = mesh(parent, geo, materials[c.matIndex % materials.length]!, c.pos)
    blob.scale.set(...c.scale)
    blob.rotation.set(c.pos[0] * 0.4, c.pos[2] * 0.6, c.pos[1] * 0.2)
  }
}
