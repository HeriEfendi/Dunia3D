import * as THREE from 'three'
import { mesh, type Vec3 } from '../core'

const trunkGeoCache = new Map<string, THREE.BufferGeometry>()
const coneGeoCache = new Map<string, THREE.BufferGeometry>()
let sharedCanopyGeo: THREE.IcosahedronGeometry | null = null

/** Reusable flared tree trunk with root buttresses resting at y = 0. */
export function createFlaredTrunk(height: number, topR: number, botR: number, bark: THREE.Material): THREE.Mesh {
  const key = `${height}|${topR}|${botR}`
  let geo = trunkGeoCache.get(key)
  if (!geo) {
    geo = new THREE.CylinderGeometry(topR, botR, height, 10, 4)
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
    trunkGeoCache.set(key, geo)
  }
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
  const key = `${radius}|${height}|${radialSegs}|${lobes}|${droop}`
  const cached = coneGeoCache.get(key)
  if (cached) return cached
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
  coneGeoCache.set(key, geo)
  return geo
}

export interface CanopyCluster {
  pos: Vec3
  scale: Vec3
  matIndex: number
}

/** Reusable multi-cluster broadleaf foliage crown builder (for oak, maple, apple/fruit trees, bushes). */
export function addCanopyClusters(parent: THREE.Object3D, clusters: CanopyCluster[], materials: THREE.Material[]): void {
  if (!sharedCanopyGeo) sharedCanopyGeo = new THREE.IcosahedronGeometry(1, 1)
  for (const c of clusters) {
    const blob = mesh(parent, sharedCanopyGeo, materials[c.matIndex % materials.length]!, c.pos)
    blob.scale.set(...c.scale)
    blob.rotation.set(c.pos[0] * 0.4, c.pos[2] * 0.6, c.pos[1] * 0.2)
  }
}

/** Reusable curved coconut palm tree with segmented trunk, coconuts, and drooping fronds. */
export function createPalmTree(height = 5.2, spinOffset = 0): THREE.Group {
  const g = new THREE.Group()
  const trunkA = new THREE.MeshStandardMaterial({ color: 0x9b6b42, roughness: 0.78 })
  const trunkB = new THREE.MeshStandardMaterial({ color: 0x7c5230, roughness: 0.82 })
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6ca848, roughness: 0.7 })
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f9440, roughness: 0.62 })
  const leafMid = new THREE.MeshStandardMaterial({ color: 0x45b549, roughness: 0.6 })
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x5bc656, roughness: 0.58 })
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x6e4422, roughness: 0.72 })

  const segs = 6
  const segH = height / segs
  let cx = 0
  let cy = 0
  for (let i = 0; i < segs; i++) {
    const t = i / segs
    const r = 0.29 - t * 0.1
    const lean = Math.sin(t * Math.PI * 0.5)
    const seg = mesh(
      g,
      new THREE.CylinderGeometry(r * 0.88, r * 1.05, segH + 0.06, 8),
      i % 2 === 0 ? trunkA : trunkB,
      [cx + lean * 0.1, cy + segH * 0.5, 0],
    )
    seg.rotation.z = -lean * 0.15
    cx += lean * 0.12
    cy += segH * 0.94
  }

  // Cluster of coconuts nestled beneath the crown
  for (const [ox, oz, oy] of [[0.2, 0.14, -0.18], [-0.19, 0.13, -0.2], [0.02, -0.22, -0.16], [0.06, 0.18, -0.34]] as const) {
    mesh(g, new THREE.SphereGeometry(0.16, 10, 10), cocoMat, [cx + ox, cy + oy, oz])
  }

  // Helper to build one stylized arched, feathered palm frond matching the reference look
  const addFrond = (angle: number, scale: number, pitchOffset: number, leafMat: THREE.MeshStandardMaterial) => {
    const frond = new THREE.Group()
    frond.position.set(cx, cy + 0.06, 0)
    frond.rotation.y = -angle
    frond.rotation.z = pitchOffset
    frond.scale.setScalar(scale)
    g.add(frond)

    const nodes = 6
    const segLen = 0.48
    let px = 0
    let py = 0
    let pitch = 0.48
    const leafletGeo = new THREE.BoxGeometry(0.32, 0.055, 0.56)

    for (let s = 0; s < nodes; s++) {
      const f = s / (nodes - 1)
      // Central arched midrib segment
      const dx = Math.cos(pitch) * segLen
      const dy = Math.sin(pitch) * segLen
      const mx = px + dx * 0.5
      const my = py + dy * 0.5
      const spine = mesh(frond, new THREE.BoxGeometry(segLen + 0.06, 0.075 - f * 0.03, 0.085 - f * 0.035), stemMat, [mx, my, 0])
      spine.rotation.z = pitch

      // Paired angled feather leaflets on both sides (widest in middle, tapering near tip)
      const widthScale = Math.sin(Math.min(1, f * 0.85 + 0.2) * Math.PI) * 0.92 + 0.26
      const droop = 0.26 + f * 0.34
      for (const side of [-1, 1] as const) {
        const blade = mesh(frond, leafletGeo, leafMat, [mx, my - 0.02, side * (0.27 * widthScale)])
        blade.scale.set(0.85 + (1 - f) * 0.25, 1, widthScale)
        blade.rotation.y = -side * (0.42 - f * 0.14)
        blade.rotation.x = side * droop
        blade.rotation.z = pitch * 0.55
      }

      px += dx
      py += dy
      pitch -= 0.24 + f * 0.04
    }

    // Pointed terminal frond tip
    const tip = mesh(frond, new THREE.BoxGeometry(0.46, 0.05, 0.2), leafMat, [px + Math.cos(pitch) * 0.2, py + Math.sin(pitch) * 0.2, 0])
    tip.rotation.z = pitch - 0.12
  }

  // Lower tier: 5 fuller gracefully drooping fronds
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + spinOffset
    addFrond(a, 1.06, -0.05, i % 2 === 0 ? leafDark : leafMid)
  }
  // Upper tier: 3 slightly shorter sun-lit arched fronds for layered fullness
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + spinOffset + 0.55
    addFrond(a, 0.82, 0.28, i % 2 === 0 ? leafLight : leafMid)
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
