import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mesh } from '../../../assets/core'
import { getBarkMaterial } from '../../../assets/buildings'
import { addCanopyClusters, createBushCluster, createFlaredTrunk, createPalmTree, createScallopedCone } from '../../../assets/plants'

const vertexColorFoliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0 })
const mergedFoliageCache = new Map<string, THREE.BufferGeometry>()
const mergedTrunkCache = new Map<string, THREE.BufferGeometry>()

function bakeColoredGeo(raw: THREE.BufferGeometry, colorHex: number, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  g.deleteAttribute('uv')
  if (!g.attributes.normal) g.computeVertexNormals()
  g.applyMatrix4(matrix)
  const count = g.attributes.position.count
  const c = new THREE.Color(colorHex)
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

function getMergedBroadleafCanopy(cacheKey: string, palette: number[]): THREE.BufferGeometry {
  const cached = mergedFoliageCache.get(cacheKey)
  if (cached) return cached
  const baseGeo = new THREE.IcosahedronGeometry(1, 1)
  const clusters: Array<{ pos: [number, number, number]; scale: [number, number, number]; matIndex: number }> = [
    { pos: [0, 3.65, 0], scale: [1.45, 1.15, 1.35], matIndex: 0 },
    { pos: [-0.95, 3.25, 0.45], scale: [0.95, 0.82, 0.92], matIndex: 1 },
    { pos: [0.98, 3.30, -0.32], scale: [1.00, 0.85, 0.94], matIndex: 2 },
    { pos: [0.32, 3.40, 0.95], scale: [0.88, 0.78, 0.86], matIndex: 3 },
    { pos: [-0.38, 3.45, -0.92], scale: [0.92, 0.80, 0.88], matIndex: 1 },
    { pos: [0.12, 4.45, 0.08], scale: [0.98, 0.82, 0.95], matIndex: 2 },
  ]
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()
  const parts = clusters.map((cl) => {
    p.set(...cl.pos)
    e.set(cl.pos[0] * 0.4, cl.pos[2] * 0.6, cl.pos[1] * 0.2)
    q.setFromEuler(e)
    s.set(...cl.scale)
    return bakeColoredGeo(baseGeo, palette[cl.matIndex % palette.length]!, m.compose(p, q, s))
  })
  baseGeo.dispose()
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  if (!merged) throw new Error(`Failed to merge broadleaf canopy: ${cacheKey}`)
  mergedFoliageCache.set(cacheKey, merged)
  return merged
}

function getMergedBroadleafTrunk(bark: THREE.Material): THREE.BufferGeometry {
  const cached = mergedTrunkCache.get('broadleaf')
  if (cached) return cached
  const trunkMesh = createFlaredTrunk(2.55, 0.22, 0.36, bark)
  const parts: THREE.BufferGeometry[] = []
  const tRaw = trunkMesh.geometry.index ? trunkMesh.geometry.toNonIndexed() : trunkMesh.geometry.clone()
  tRaw.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 1.275, 0))
  parts.push(tRaw)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3(1, 1, 1)
  for (const [rx, rz, ox, oy, oz] of [
    [0.45, 0.30, 0.28, 2.25, 0.14],
    [-0.50, -0.25, -0.24, 2.35, -0.18],
    [0.10, 0.52, -0.32, 2.30, 0.08],
  ] as const) {
    const lRaw = limbGeo.index ? limbGeo.toNonIndexed() : limbGeo.clone()
    p.set(ox * 0.8, oy + 0.45, oz * 0.8)
    e.set(rx, 0, rz)
    q.setFromEuler(e)
    lRaw.applyMatrix4(m.compose(p, q, s))
    parts.push(lRaw)
  }
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  if (!merged) throw new Error('Failed to merge broadleaf trunk')
  mergedTrunkCache.set('broadleaf', merged)
  return merged
}

const pinePalette = [0x229954, 0x27ae60, 0x2ecc71, 0x52d679]
const broadleafPalette = [0x27ae60, 0x2ecc71, 0x58d66b, 0x45c465]
const sakuraPalette = [0xf7a8c4, 0xfbc4d8, 0xf48fb1, 0xffd7e5]
const autumnPalette = [0xd35400, 0xe67e22, 0xc0392b, 0xf39c12]
const cypressMaterials = [0x1c6b43, 0x238252, 0x2d9e64].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0 }),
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

const fruitGeo = new THREE.SphereGeometry(0.18, 8, 8)
const fruitMatCache = new Map<number, THREE.MeshStandardMaterial>()
const limbGeo = new THREE.CylinderGeometry(0.08, 0.15, 1.35, 7)
const bambooStalkMat = new THREE.MeshStandardMaterial({ color: 0x5ca642, roughness: 0.54 })
const bambooLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b8e3e, roughness: 0.68 })
const bambooStalkGeoCache = new Map<number, THREE.CylinderGeometry>()
const flowerColors = [0xe74c3c, 0xf1c40f, 0xff7eb9, 0x5dade2, 0xffffff]
const flowerGeo = new THREE.SphereGeometry(0.11, 7, 7)
const flowerMaterials = flowerColors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.48 }))

function addFruitDots(parent: THREE.Object3D, color: number): void {
  let mat = fruitMatCache.get(color)
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42 })
    fruitMatCache.set(color, mat)
  }
  for (const [fx, fy, fz] of [
    [-0.95, 3.25, 0.75],
    [0.98, 3.45, 0.45],
    [0.35, 3.65, 1.05],
    [-0.35, 3.55, -0.98],
    [0.18, 4.35, 0.62],
    [-0.78, 3.95, -0.25],
  ] as const) {
    mesh(parent, fruitGeo, mat, [fx, fy, fz])
  }
}

function buildBroadleaf(g: THREE.Group, paletteKey: string, palette: number[], bark: THREE.Material, fruitColor?: number): void {
  mesh(g, getMergedBroadleafTrunk(bark), bark, [0, 0, 0])
  mesh(g, getMergedBroadleafCanopy(paletteKey, palette), vertexColorFoliageMat, [0, 0, 0])
  if (fruitColor !== undefined) addFruitDots(g, fruitColor)
}

function getMergedPineCanopy(variantKey: number): THREE.BufferGeometry {
  const bucket = ((variantKey % 4) + 4) % 4
  const key = `pine:${bucket}`
  const cached = mergedFoliageCache.get(key)
  if (cached) return cached
  const tiers: Array<[number, number, number, number, number, number]> = [
    [2.25, 2.15, 1.95, 7, 0.14, 0],
    [3.15, 1.78, 1.75, 6, 0.12, 1],
    [3.98, 1.40, 1.62, 7, 0.10, 2],
    [4.74, 1.02, 1.42, 6, 0.08, 2],
    [5.38, 0.66, 1.25, 5, 0.05, 3],
  ]
  const spinOffset = (bucket * 0.73) % (Math.PI * 2)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3(1, 1, 1)
  const parts = tiers.map(([y, radius, height, lobes, droop, mIdx], i) => {
    const raw = createScallopedCone(radius, height, 10, lobes, droop)
    p.set(0, y, 0)
    e.set(0, spinOffset + i * 0.68, 0)
    q.setFromEuler(e)
    return bakeColoredGeo(raw, pinePalette[mIdx]!, m.compose(p, q, s))
  })
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  if (!merged) throw new Error(`Failed to merge pine canopy: ${key}`)
  mergedFoliageCache.set(key, merged)
  return merged
}

export function createTreeVariety(kind: TreeVariety, scale = 1, variant = 0): THREE.Group {
  const g = new THREE.Group()
  g.scale.setScalar(scale)
  const bark = getBarkMaterial(0x8c5a34)

  switch (kind) {
    case 'oak':
      buildBroadleaf(g, 'broadleaf', broadleafPalette, bark)
      return g
    case 'apple':
      buildBroadleaf(g, 'broadleaf', broadleafPalette, bark, 0xe74c3c)
      return g
    case 'orange':
      buildBroadleaf(g, 'broadleaf', broadleafPalette, bark, 0xf39c12)
      return g
    case 'mango':
      buildBroadleaf(g, 'broadleaf', broadleafPalette, bark, 0xf1c40f)
      return g
    case 'sakura':
      buildBroadleaf(g, 'sakura', sakuraPalette, getBarkMaterial(0x6b4735))
      return g
    case 'autumn':
      buildBroadleaf(g, 'autumn', autumnPalette, getBarkMaterial(0x6d4b33))
      return g
    case 'palm':
      g.add(createPalmTree(5.2, variant * 0.4))
      return g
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
      for (const [bx, bz, bh, lean] of [
        [0, 0, 4.4, 0.05],
        [-0.36, 0.24, 3.8, -0.08],
        [0.34, 0.2, 4.0, 0.09],
        [-0.22, -0.32, 3.5, -0.05],
        [0.26, -0.28, 3.2, 0.07],
      ] as const) {
        let stalkGeo = bambooStalkGeoCache.get(bh)
        if (!stalkGeo) {
          stalkGeo = new THREE.CylinderGeometry(0.085, 0.105, bh, 7)
          bambooStalkGeoCache.set(bh, stalkGeo)
        }
        const stalk = mesh(g, stalkGeo, bambooStalkMat, [bx, bh * 0.5, bz])
        stalk.rotation.z = lean
        addCanopyClusters(g, [
          { pos: [bx + lean * 2, bh + 0.15, bz], scale: [0.46, 0.26, 0.42], matIndex: 0 },
          { pos: [bx + lean * 1.4 + 0.22, bh - 0.55, bz], scale: [0.34, 0.2, 0.3], matIndex: 0 },
        ], [bambooLeafMat])
      }
      return g
    }
    case 'bush':
      g.add(createBushCluster(1.25))
      return g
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
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r = 0.28 + (i % 2) * 0.26
        mesh(
          g,
          flowerGeo,
          flowerMaterials[i % flowerMaterials.length]!,
          [Math.cos(a) * r, 0.46 + (i % 2) * 0.08, Math.sin(a) * r],
        )
      }
      return g
    }
    case 'pine':
    default: {
      g.add(createFlaredTrunk(2.35, 0.20, 0.34, bark))
      const crown = mesh(g, getMergedPineCanopy(variant), vertexColorFoliageMat, [0, 0, 0])
      crown.rotation.y = (variant * 0.73) % (Math.PI * 2)
      return g
    }
  }
}

/** Tree composed from the shared plant kit (`variant % 3 === 2` builds a broadleaf oak/maple, else conifer). */
export function createTree(scale = 1, variant = 0): THREE.Group {
  return createTreeVariety(Math.abs(variant) % 3 === 2 ? 'oak' : 'pine', scale, variant)
}
