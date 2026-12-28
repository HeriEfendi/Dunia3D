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

/** Reusable curved coconut palm tree with segmented trunk, coconuts, and drooping fronds. */
export function createPalmTree(height = 5.2, spinOffset = 0): THREE.Group {
  const g = new THREE.Group()
  const trunkA = new THREE.MeshStandardMaterial({ color: 0x8f633a, roughness: 0.78 })
  const trunkB = new THREE.MeshStandardMaterial({ color: 0x6d4827, roughness: 0.82 })
  const leafA = new THREE.MeshStandardMaterial({ color: 0x258e49, roughness: 0.65 })
  const leafB = new THREE.MeshStandardMaterial({ color: 0x3cc068, roughness: 0.62 })
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5d3a1f, roughness: 0.72 })

  const segs = 5
  const segH = height / segs
  let cx = 0
  let cy = 0
  for (let i = 0; i < segs; i++) {
    const t = i / segs
    const r = 0.28 - t * 0.1
    const lean = Math.sin(t * Math.PI * 0.5)
    const seg = mesh(
      g,
      new THREE.CylinderGeometry(r * 0.92, r, segH + 0.08, 8),
      i % 2 === 0 ? trunkA : trunkB,
      [cx + lean * 0.12, cy + segH * 0.5, 0],
    )
    seg.rotation.z = -lean * 0.16
    cx += lean * 0.14
    cy += segH * 0.96
  }
  for (const [ox, oz] of [[0.2, 0.15], [-0.18, 0.14], [0.02, -0.22]] as const) {
    mesh(g, new THREE.SphereGeometry(0.16, 8, 8), cocoMat, [cx + ox, cy - 0.18, oz])
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + spinOffset
    const frond = new THREE.Group()
    frond.position.set(cx, cy + 0.05, 0)
    frond.rotation.y = -a
    g.add(frond)
    const matLeaf = i % 2 === 0 ? leafA : leafB
    const inner = mesh(frond, new THREE.BoxGeometry(1.45, 0.12, 0.56), matLeaf, [0.72, 0.06, 0])
    inner.rotation.z = 0.14
    const outer = mesh(frond, new THREE.BoxGeometry(1.35, 0.09, 0.42), matLeaf, [1.9, -0.22, 0])
    outer.rotation.z = -0.34
  }
  return g
}

/** Reusable layered bush cluster resting at y = 0. */
export function createBushCluster(scale = 1, color = '#2f9e52'): THREE.Group {
  const g = new THREE.Group()
  g.scale.setScalar(scale)
  const leafA = new THREE.MeshStandardMaterial({ color, roughness: 0.76 })
  const leafB = new THREE.MeshStandardMaterial({ color: '#45b864', roughness: 0.74 })
  addCanopyClusters(g, [
    { pos: [0, 0.4, 0], scale: [0.58, 0.42, 0.55], matIndex: 0 },
    { pos: [0.38, 0.32, 0.22], scale: [0.42, 0.34, 0.4], matIndex: 1 },
    { pos: [-0.34, 0.3, -0.16], scale: [0.38, 0.3, 0.38], matIndex: 1 },
  ], [leafA, leafB])
  return g
}
