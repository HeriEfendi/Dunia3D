import * as THREE from 'three'

export type CropKind = 'rice' | 'corn'

export interface CropPatchHandle {
  kind: CropKind
  label: string
  group: THREE.Group
  /** Local center relative to parent zone group */
  cx: number
  cz: number
  width: number
  depth: number
  getGrowth: () => number
  isRipe: () => boolean
  harvest: () => boolean
  update: (dt: number, time: number) => void
}

// Shared geometries & materials for minimal draw calls and zero leak
let sharedRiceBladeGeo: THREE.BufferGeometry | null = null
let sharedRicePanicleGeo: THREE.BufferGeometry | null = null
let sharedCornStalkGeo: THREE.BufferGeometry | null = null
let sharedCornLeafGeo: THREE.BufferGeometry | null = null
let sharedCornCobGeo: THREE.BufferGeometry | null = null
let sharedCornTasselGeo: THREE.BufferGeometry | null = null

const colorYoungRice = new THREE.Color('#4ade80')
const colorMidRice = new THREE.Color('#16a34a')
const colorRipeRice = new THREE.Color('#eab308')
const colorScratch = new THREE.Color()

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

function getRiceBladeGeo(): THREE.BufferGeometry {
  if (!sharedRiceBladeGeo) {
    // Tapered slender arching rice blade (pivot at bottom y=0)
    const geo = new THREE.PlaneGeometry(0.085, 0.72, 1, 4)
    geo.translate(0, 0.36, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = y / 0.72
      // Taper cleanly to a pointed tip & arch outward gracefully
      const taper = 1 - t * 0.88
      const bend = t * t * 0.22
      pos.setXYZ(i, x * taper, y, bend)
    }
    geo.computeVertexNormals()
    sharedRiceBladeGeo = geo
  }
  return sharedRiceBladeGeo
}

function getRicePanicleGeo(): THREE.BufferGeometry {
  if (!sharedRicePanicleGeo) {
    // Heavy drooping rice grain head (malai padi)
    const geo = new THREE.ConeGeometry(0.055, 0.34, 6)
    geo.translate(0, 0.17, 0)
    geo.rotateX(0.95)
    geo.computeVertexNormals()
    sharedRicePanicleGeo = geo
  }
  return sharedRicePanicleGeo
}

function getCornStalkGeo(): THREE.BufferGeometry {
  if (!sharedCornStalkGeo) {
    const geo = new THREE.CylinderGeometry(0.042, 0.068, 1.85, 6)
    geo.translate(0, 0.925, 0)
    sharedCornStalkGeo = geo
  }
  return sharedCornStalkGeo
}

function getCornLeafGeo(): THREE.BufferGeometry {
  if (!sharedCornLeafGeo) {
    // Wide arching corn leaf blade (pivot at stem base)
    const geo = new THREE.PlaneGeometry(0.18, 0.68, 1, 3)
    geo.translate(0, 0.34, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = y / 0.68
      const taper = 1 - t * 0.82
      const droop = t * t * 0.34
      pos.setXYZ(i, x * taper, y * 0.82, droop)
    }
    geo.computeVertexNormals()
    sharedCornLeafGeo = geo
  }
  return sharedCornLeafGeo
}

function getCornCobGeo(): THREE.BufferGeometry {
  if (!sharedCornCobGeo) {
    const geo = new THREE.CapsuleGeometry(0.062, 0.22, 4, 7)
    geo.rotateZ(0.42)
    sharedCornCobGeo = geo
  }
  return sharedCornCobGeo
}

function getCornTasselGeo(): THREE.BufferGeometry {
  if (!sharedCornTasselGeo) {
    const geo = new THREE.ConeGeometry(0.11, 0.36, 5)
    geo.translate(0, 0.18, 0)
    sharedCornTasselGeo = geo
  }
  return sharedCornTasselGeo
}

/**
 * Dense instanced Indonesian rice paddy patch (padi).
 * Packs 5 arching blades + 2 drooping golden panicles per tuft in just 2 draw calls.
 */
export function createDenseRicePatch(
  cx: number,
  cz: number,
  width: number,
  depth: number,
  baseY: number,
  initialGrowth = 0.6,
  seed = 1,
  growSeconds = 75,
): CropPatchHandle {
  const group = new THREE.Group()
  group.name = 'DenseRicePatch'
  group.position.set(cx, baseY, cz)

  const stepX = 0.68
  const stepZ = 0.66
  const tufts: Array<{ x: number; z: number; rot: number; scale: number }> = []
  let idx = 0
  for (let x = -width / 2 + 0.45; x <= width / 2 - 0.45; x += stepX) {
    for (let z = -depth / 2 + 0.42; z <= depth / 2 - 0.42; z += stepZ) {
      const jx = (hash(seed * 17 + idx * 3.1) - 0.5) * 0.26
      const jz = (hash(seed * 29 + idx * 5.3) - 0.5) * 0.24
      tufts.push({
        x: x + jx,
        z: z + jz,
        rot: hash(seed * 41 + idx * 7.7) * Math.PI * 2,
        scale: 0.88 + hash(seed * 53 + idx * 2.9) * 0.28,
      })
      idx++
    }
  }

  const bladesPerTuft = 5
  const paniclesPerTuft = 2
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.72,
    side: THREE.DoubleSide,
  })
  const panicleMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.62,
  })

  const bladeMesh = new THREE.InstancedMesh(getRiceBladeGeo(), bladeMat, tufts.length * bladesPerTuft)
  bladeMesh.castShadow = false
  bladeMesh.receiveShadow = false
  const panicleMesh = new THREE.InstancedMesh(getRicePanicleGeo(), panicleMat, tufts.length * paniclesPerTuft)
  panicleMesh.castShadow = false
  panicleMesh.receiveShadow = false

  const dummy = new THREE.Object3D()
  let growth = THREE.MathUtils.clamp(initialGrowth, 0.15, 1)

  const applyVisuals = (sway = 0) => {
    const hScale = 0.28 + growth * 0.82
    // Smooth color transition: seedling bright green -> lush green -> golden ripe
    if (growth < 0.55) {
      colorScratch.copy(colorYoungRice).lerp(colorMidRice, growth / 0.55)
    } else {
      colorScratch.copy(colorMidRice).lerp(colorRipeRice, (growth - 0.55) / 0.45)
    }
    bladeMat.color.copy(colorScratch)

    const panicleScale = growth > 0.68 ? ((growth - 0.68) / 0.32) : 0.001
    let bi = 0
    let pi = 0
    for (let i = 0; i < tufts.length; i++) {
      const t = tufts[i]!
      const tuftSway = sway * Math.sin(t.x * 0.6 + t.z * 0.45)
      for (let b = 0; b < bladesPerTuft; b++) {
        const a = t.rot + (b / bladesPerTuft) * Math.PI * 2
        dummy.position.set(t.x, 0, t.z)
        dummy.rotation.set(0.18 + growth * 0.12 + tuftSway * 0.1, a, tuftSway * 0.06)
        dummy.scale.set(t.scale, t.scale * hScale, t.scale)
        dummy.updateMatrix()
        bladeMesh.setMatrixAt(bi++, dummy.matrix)
      }
      for (let p = 0; p < paniclesPerTuft; p++) {
        const a = t.rot + p * Math.PI + 0.4
        dummy.position.set(t.x + Math.sin(a) * 0.1, 0.56 * t.scale * hScale, t.z + Math.cos(a) * 0.1)
        dummy.rotation.set(0.35 + tuftSway * 0.12, a, 0)
        dummy.scale.setScalar(t.scale * panicleScale)
        dummy.updateMatrix()
        panicleMesh.setMatrixAt(pi++, dummy.matrix)
      }
    }
    bladeMesh.instanceMatrix.needsUpdate = true
    panicleMesh.instanceMatrix.needsUpdate = true
    panicleMesh.visible = growth > 0.68
  }

  group.add(bladeMesh, panicleMesh)
  applyVisuals(0)

  let swayTimer = 0
  return {
    kind: 'rice',
    label: 'Padi',
    group,
    cx,
    cz,
    width,
    depth,
    getGrowth: () => growth,
    isRipe: () => growth >= 0.95,
    harvest: () => {
      if (growth < 0.95) return false
      growth = 0.18
      applyVisuals(0)
      return true
    },
    update: (dt, time) => {
      if (growth < 1) {
        growth = Math.min(1, growth + dt / growSeconds)
      }
      swayTimer += dt
      if (swayTimer >= 0.08) {
        swayTimer = 0
        applyVisuals(Math.sin(time * 1.9 + seed) * 0.45)
      }
    },
  }
}

/**
 * Dense instanced corn field patch (jagung).
 * Packs tall stalks, 4 arching wide leaves, 2 golden cobs, and top tassel in just 4 draw calls.
 */
export function createDenseCornPatch(
  cx: number,
  cz: number,
  width: number,
  depth: number,
  baseY: number,
  initialGrowth = 0.85,
  seed = 7,
  growSeconds = 85,
): CropPatchHandle {
  const group = new THREE.Group()
  group.name = 'DenseCornPatch'
  group.position.set(cx, baseY, cz)

  const stepX = 0.92
  const stepZ = 0.78
  const plants: Array<{ x: number; z: number; rot: number; scale: number }> = []
  let idx = 0
  for (let x = -width / 2 + 0.55; x <= width / 2 - 0.55; x += stepX) {
    for (let z = -depth / 2 + 0.55; z <= depth / 2 - 0.55; z += stepZ) {
      const jx = (hash(seed * 19 + idx * 4.3) - 0.5) * 0.16
      const jz = (hash(seed * 31 + idx * 2.7) - 0.5) * 0.16
      plants.push({
        x: x + jx,
        z: z + jz,
        rot: hash(seed * 47 + idx * 6.1) * Math.PI * 2,
        scale: 0.9 + hash(seed * 61 + idx * 3.9) * 0.22,
      })
      idx++
    }
  }

  const leavesPerPlant = 4
  const cobsPerPlant = 2
  const stalkMat = new THREE.MeshStandardMaterial({ color: '#3f8f3d', roughness: 0.78 })
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2e9e4f', roughness: 0.68, side: THREE.DoubleSide })
  const cobMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.48 })
  const tasselMat = new THREE.MeshStandardMaterial({ color: '#d4a34a', roughness: 0.85 })

  const stalkMesh = new THREE.InstancedMesh(getCornStalkGeo(), stalkMat, plants.length)
  const leafMesh = new THREE.InstancedMesh(getCornLeafGeo(), leafMat, plants.length * leavesPerPlant)
  const cobMesh = new THREE.InstancedMesh(getCornCobGeo(), cobMat, plants.length * cobsPerPlant)
  const tasselMesh = new THREE.InstancedMesh(getCornTasselGeo(), tasselMat, plants.length)

  const dummy = new THREE.Object3D()
  let growth = THREE.MathUtils.clamp(initialGrowth, 0.15, 1)

  const applyVisuals = (sway = 0) => {
    const hScale = 0.22 + growth * 0.82
    const cobScale = growth > 0.62 ? (growth - 0.62) / 0.38 : 0.001
    const tasselScale = growth > 0.72 ? (growth - 0.72) / 0.28 : 0.001

    let li = 0
    let ci = 0
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i]!
      const ps = sway * Math.sin(p.x * 0.5 + p.z * 0.4) * 0.055

      dummy.position.set(p.x, 0, p.z)
      dummy.rotation.set(ps * 0.5, p.rot, ps)
      dummy.scale.set(p.scale, p.scale * hScale, p.scale)
      dummy.updateMatrix()
      stalkMesh.setMatrixAt(i, dummy.matrix)

      for (let l = 0; l < leavesPerPlant; l++) {
        const ly = (0.42 + l * 0.32) * p.scale * hScale
        const la = p.rot + (l * Math.PI * 0.55) + 0.3
        dummy.position.set(p.x, ly, p.z)
        dummy.rotation.set(0.58 + ps * 0.5, la, ps * 0.5)
        dummy.scale.set(p.scale, p.scale * (0.45 + 0.55 * growth), p.scale)
        dummy.updateMatrix()
        leafMesh.setMatrixAt(li++, dummy.matrix)
      }

      for (let c = 0; c < cobsPerPlant; c++) {
        const cy = (0.82 + c * 0.28) * p.scale * hScale
        const ca = p.rot + c * Math.PI + 0.8
        dummy.position.set(p.x + Math.sin(ca) * 0.11, cy, p.z + Math.cos(ca) * 0.11)
        dummy.rotation.set(0.2, ca, 0)
        dummy.scale.setScalar(p.scale * cobScale)
        dummy.updateMatrix()
        cobMesh.setMatrixAt(ci++, dummy.matrix)
      }

      dummy.position.set(p.x, 1.8 * p.scale * hScale, p.z)
      dummy.rotation.set(ps * 0.8, p.rot, ps * 1.2)
      dummy.scale.setScalar(p.scale * tasselScale)
      dummy.updateMatrix()
      tasselMesh.setMatrixAt(i, dummy.matrix)
    }
    stalkMesh.instanceMatrix.needsUpdate = true
    leafMesh.instanceMatrix.needsUpdate = true
    cobMesh.instanceMatrix.needsUpdate = true
    tasselMesh.instanceMatrix.needsUpdate = true
    cobMesh.visible = growth > 0.62
    tasselMesh.visible = growth > 0.72
  }

  group.add(stalkMesh, leafMesh, cobMesh, tasselMesh)
  applyVisuals(0)

  let swayTimer = 0
  return {
    kind: 'corn',
    label: 'Jagung',
    group,
    cx,
    cz,
    width,
    depth,
    getGrowth: () => growth,
    isRipe: () => growth >= 0.95,
    harvest: () => {
      if (growth < 0.95) return false
      growth = 0.18
      applyVisuals(0)
      return true
    },
    update: (dt, time) => {
      if (growth < 1) {
        growth = Math.min(1, growth + dt / growSeconds)
      }
      swayTimer += dt
      if (swayTimer >= 0.09) {
        swayTimer = 0
        applyVisuals(Math.sin(time * 1.65 + seed) * 0.5)
      }
    },
  }
}
