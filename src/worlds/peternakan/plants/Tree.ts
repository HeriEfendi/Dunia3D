import * as THREE from 'three'
import { mesh } from '../../../assets/core'
import { getBarkMaterial } from '../../../assets/buildings'
import { addCanopyClusters, createFlaredTrunk, createScallopedCone } from '../../../assets/plants'

const pineMaterials = [0x229954, 0x27ae60, 0x2ecc71, 0x52d679].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.56, metalness: 0 }),
)
const cypressMaterials = [0x1c6b43, 0x238252, 0x2d9e64].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0 }),
)
const broadleafMaterials = [0x27ae60, 0x2ecc71, 0x58d66b, 0x45c465].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.54, metalness: 0 }),
)
const sakuraMaterials = [0xf7a8c4, 0xfbc4d8, 0xf48fb1, 0xffd7e5].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0 }),
)
const autumnMaterials = [0xd35400, 0xe67e22, 0xc0392b, 0xf39c12].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0 }),
)
const bushMaterials = [0x27ae60, 0x34b86a, 0x4bd17a].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0 }),
)

export type TreeVariety =
  | 'pine'
  | 'oak'
  | 'apple'
  | 'orange'
  | 'mango'
  | 'palm'
  | 'sakura'
  | 'autumn'
  | 'cypress'
  | 'bamboo'
  | 'bush'
  | 'flowers'

function addFruitDots(parent: THREE.Object3D, color: number): void {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42 })
  const geo = new THREE.SphereGeometry(0.18, 8, 8)
  for (const [fx, fy, fz] of [
    [-0.95, 3.25, 0.75],
    [0.98, 3.45, 0.45],
    [0.35, 3.65, 1.05],
    [-0.35, 3.55, -0.98],
    [0.18, 4.35, 0.62],
    [-0.78, 3.95, -0.25],
  ] as const) {
    mesh(parent, geo, mat, [fx, fy, fz])
  }
}

function buildBroadleaf(g: THREE.Group, materials: THREE.Material[], bark: THREE.Material, fruitColor?: number): void {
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
    materials,
  )
  if (fruitColor !== undefined) addFruitDots(g, fruitColor)
}

export function createTreeVariety(kind: TreeVariety, scale = 1, variant = 0): THREE.Group {
  const g = new THREE.Group()
  g.scale.setScalar(scale)
  const bark = getBarkMaterial(0x8c5a34)

  switch (kind) {
    case 'oak':
      buildBroadleaf(g, broadleafMaterials, bark)
      return g
    case 'apple':
      buildBroadleaf(g, broadleafMaterials, bark, 0xe74c3c)
      return g
    case 'orange':
      buildBroadleaf(g, broadleafMaterials, bark, 0xf39c12)
      return g
    case 'mango':
      buildBroadleaf(g, broadleafMaterials, bark, 0xf1c40f)
      return g
    case 'sakura':
      buildBroadleaf(g, sakuraMaterials, getBarkMaterial(0x6b4735))
      return g
    case 'autumn':
      buildBroadleaf(g, autumnMaterials, getBarkMaterial(0x6d4b33))
      return g
    case 'palm': {
      const trunkA = new THREE.MeshStandardMaterial({ color: 0x8f633a, roughness: 0.78 })
      const trunkB = new THREE.MeshStandardMaterial({ color: 0x6d4827, roughness: 0.82 })
      const leafA = new THREE.MeshStandardMaterial({ color: 0x258e49, roughness: 0.65 })
      const leafB = new THREE.MeshStandardMaterial({ color: 0x3cc068, roughness: 0.62 })
      const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5d3a1f, roughness: 0.72 })
      const height = 5.2
      const segs = 5
      const segH = height / segs
      let cx = 0
      let cy = 0
      for (let i = 0; i < segs; i++) {
        const t = i / segs
        const r = 0.28 - t * 0.1
        const seg = mesh(g, new THREE.CylinderGeometry(r * 0.92, r, segH + 0.08, 8), i % 2 === 0 ? trunkA : trunkB, [cx + Math.sin(t * Math.PI * 0.5) * 0.12, cy + segH * 0.5, 0])
        seg.rotation.z = -Math.sin(t * Math.PI * 0.5) * 0.16
        cx += Math.sin(t * Math.PI * 0.5) * 0.14
        cy += segH * 0.96
      }
      for (const [ox, oz] of [[0.2, 0.15], [-0.18, 0.14], [0.02, -0.22]] as const) {
        mesh(g, new THREE.SphereGeometry(0.16, 8, 8), cocoMat, [cx + ox, cy - 0.18, oz])
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + variant * 0.4
        const frond = new THREE.Group()
        frond.position.set(cx, cy + 0.05, 0)
        frond.rotation.y = -a
        g.add(frond)
        const inner = mesh(frond, new THREE.BoxGeometry(1.45, 0.12, 0.56), i % 2 === 0 ? leafA : leafB, [0.72, 0.06, 0])
        inner.rotation.z = 0.14
        const outer = mesh(frond, new THREE.BoxGeometry(1.35, 0.09, 0.42), i % 2 === 0 ? leafA : leafB, [1.9, -0.22, 0])
        outer.rotation.z = -0.34
      }
      return g
    }
    case 'cypress': {
      g.add(createFlaredTrunk(1.6, 0.16, 0.26, bark))
      const levels: Array<[number, number, number, number]> = [
        [2.0, 0.95, 2.2, 0],
        [3.2, 0.82, 2.1, 1],
        [4.35, 0.65, 1.9, 1],
        [5.35, 0.44, 1.6, 2],
      ]
      for (let i = 0; i < levels.length; i++) {
        const [y, r, h, mIdx] = levels[i]!
        const bough = mesh(g, createScallopedCone(r, h, 10, 6, 0.08), cypressMaterials[mIdx]!, [0, y, 0])
        bough.rotation.y = i * 0.55 + variant * 0.4
      }
      return g
    }
    case 'bamboo': {
      const stalkMat = new THREE.MeshStandardMaterial({ color: 0x5ca642, roughness: 0.54 })
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8e3e, roughness: 0.68 })
      for (const [bx, bz, bh, lean] of [
        [0, 0, 4.4, 0.05],
        [-0.36, 0.24, 3.8, -0.08],
        [0.34, 0.2, 4.0, 0.09],
        [-0.22, -0.32, 3.5, -0.05],
        [0.26, -0.28, 3.2, 0.07],
      ] as const) {
        const stalk = mesh(g, new THREE.CylinderGeometry(0.085, 0.105, bh, 7), stalkMat, [bx, bh * 0.5, bz])
        stalk.rotation.z = lean
        addCanopyClusters(g, [
          { pos: [bx + lean * 2, bh + 0.15, bz], scale: [0.46, 0.26, 0.42], matIndex: 0 },
          { pos: [bx + lean * 1.4 + 0.22, bh - 0.55, bz], scale: [0.34, 0.2, 0.3], matIndex: 0 },
        ], [leafMat])
      }
      return g
    }
    case 'bush': {
      addCanopyClusters(
        g,
        [
          { pos: [0, 0.48, 0], scale: [0.75, 0.54, 0.72], matIndex: 0 },
          { pos: [-0.52, 0.38, 0.28], scale: [0.54, 0.44, 0.5], matIndex: 1 },
          { pos: [0.52, 0.4, -0.22], scale: [0.52, 0.42, 0.5], matIndex: 2 },
          { pos: [0.12, 0.36, 0.5], scale: [0.46, 0.38, 0.44], matIndex: 1 },
        ],
        bushMaterials,
      )
      return g
    }
    case 'flowers': {
      addCanopyClusters(
        g,
        [
          { pos: [0, 0.28, 0], scale: [0.68, 0.26, 0.65], matIndex: 0 },
          { pos: [-0.45, 0.22, 0.28], scale: [0.45, 0.22, 0.45], matIndex: 1 },
          { pos: [0.45, 0.24, -0.2], scale: [0.48, 0.22, 0.44], matIndex: 2 },
        ],
        bushMaterials,
      )
      const flowerColors = [0xe74c3c, 0xf1c40f, 0xff7eb9, 0x5dade2, 0xffffff]
      const fGeo = new THREE.SphereGeometry(0.11, 7, 7)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r = 0.28 + (i % 2) * 0.26
        mesh(
          g,
          fGeo,
          new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length]!, roughness: 0.48 }),
          [Math.cos(a) * r, 0.46 + (i % 2) * 0.08, Math.sin(a) * r],
        )
      }
      return g
    }
    case 'pine':
    default: {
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
  }
}

/** Tree composed from the shared plant kit (`variant % 3 === 2` builds a broadleaf oak/maple, else conifer). */
export function createTree(scale = 1, variant = 0): THREE.Group {
  return createTreeVariety(Math.abs(variant) % 3 === 2 ? 'oak' : 'pine', scale, variant)
}
