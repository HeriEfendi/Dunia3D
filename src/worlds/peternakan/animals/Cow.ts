import * as THREE from 'three'
import { mat, mesh } from '../shared'
import { furTexture } from '../textures'

const coats = [
  ['#f2eee6', '#1a1a1a'],
  ['#7b4a2b', '#efe8da'],
  ['#f2eee6', '#6b4025'],
  ['#5a3520', '#d8c8aa'],
] as const

type Vec3 = [number, number, number]
type LegData = { pivot: THREE.Group; side: number; knee: THREE.Group }

interface SpineRing {
  y: number
  z: number
  rx: number
  ryTop: number
  ryBot: number
  pitch?: number // radians tilted forward around +X (0 = vertical ring in XY plane)
  squareTop?: number // 0..0.35 subtle flattening across topline/hips
  pinchBot?: number // 0..0.35 subtle keel shape at brisket/chest
}

interface VerticalRing {
  y: number
  rx: number
  rzFront: number
  rzBack?: number
  zc?: number
  xc?: number
}

function ell(
  parent: THREE.Object3D,
  material: THREE.Material,
  size: Vec3,
  position: Vec3,
  segments = 24,
): THREE.Mesh {
  const item = mesh(
    parent,
    new THREE.SphereGeometry(1, segments, Math.max(12, Math.round(segments * 0.7))),
    material,
    position,
  )
  item.scale.set(...size)
  item.castShadow = true
  item.receiveShadow = true
  return item
}

/** Smoothly subdivide spine rings with Catmull-Rom interpolation for silky organic curvature. */
function interpolateSpineRings(keys: SpineRing[], stepsPerSpan = 5): SpineRing[] {
  const n = keys.length
  const get = (idx: number) => keys[THREE.MathUtils.clamp(idx, 0, n - 1)]!
  const catmull = (a: number, b: number, c: number, d: number, t: number) => {
    const t2 = t * t
    const t3 = t2 * t
    return 0.5 * (
      2 * b +
      (-a + c) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3
    )
  }
  const out: SpineRing[] = []
  for (let i = 0; i < n - 1; i++) {
    const k0 = get(i - 1), k1 = get(i), k2 = get(i + 1), k3 = get(i + 2)
    const count = i === n - 2 ? stepsPerSpan + 1 : stepsPerSpan
    for (let s = 0; s < count; s++) {
      const t = s / stepsPerSpan
      out.push({
        y: catmull(k0.y, k1.y, k2.y, k3.y, t),
        z: catmull(k0.z, k1.z, k2.z, k3.z, t),
        rx: Math.max(0.004, catmull(k0.rx, k1.rx, k2.rx, k3.rx, t)),
        ryTop: Math.max(0.004, catmull(k0.ryTop, k1.ryTop, k2.ryTop, k3.ryTop, t)),
        ryBot: Math.max(0.004, catmull(k0.ryBot, k1.ryBot, k2.ryBot, k3.ryBot, t)),
        pitch: catmull(k0.pitch ?? 0, k1.pitch ?? 0, k2.pitch ?? 0, k3.pitch ?? 0, t),
        squareTop: Math.max(0, catmull(k0.squareTop ?? 0, k1.squareTop ?? 0, k2.squareTop ?? 0, k3.squareTop ?? 0, t)),
        pinchBot: Math.max(0, catmull(k0.pinchBot ?? 0, k1.pinchBot ?? 0, k2.pinchBot ?? 0, k3.pinchBot ?? 0, t)),
      })
    }
  }
  return out
}

/** Build a smooth closed loft along a horizontal/angled spine axis (+Z direction). Outward normals. */
function createSpineLoftGeometry(
  rings: SpineRing[],
  radialSegments = 36,
  capStart = true,
  capEnd = true,
  uvRepeatU = 1,
  uvRepeatV = 1,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  // Cumulative spine arc length for distortion-free coat pattern UVs.
  const arcLengths: number[] = [0]
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1]!, b = rings[i]!
    arcLengths.push(arcLengths[i - 1]! + Math.hypot(b.y - a.y, b.z - a.z))
  }
  const totalLen = Math.max(1e-5, arcLengths[arcLengths.length - 1]!)

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]!
    const v = (arcLengths[r]! / totalLen) * uvRepeatV
    const cosP = Math.cos(ring.pitch ?? 0)
    const sinP = Math.sin(ring.pitch ?? 0)

    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments
      const angle = u * Math.PI * 2
      const sx = Math.sin(angle)
      const cy = Math.cos(angle)
      let lx = sx * ring.rx
      let ly = cy * (cy >= 0 ? ring.ryTop : ring.ryBot)

      // Subtle topline flattening across back & hips.
      if (cy > 0 && ring.squareTop) {
        const flat = Math.pow(cy, 2) * ring.squareTop
        ly *= 1 - flat * 0.24
        lx *= 1 + flat * 0.14
      }
      // Subtle keel taper along chest/brisket underside.
      if (cy < 0 && ring.pinchBot) {
        lx *= 1 - Math.pow(-cy, 1.5) * ring.pinchBot
      }

      // Rotate local vertical axis by pitch around +X.
      const wy = ring.y + ly * cosP
      const wz = ring.z + ly * sinP
      positions.push(lx, wy, wz)
      uvs.push(u * uvRepeatU, v)
    }
  }

  const stride = radialSegments + 1
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s
      const b = a + 1
      const c = a + stride
      const d = c + 1
      // Outward winding around +Z spine axis: (c-a) x (b-a) = +Y at top.
      indices.push(a, c, d, a, d, b)
    }
  }

  if (capStart) {
    const first = rings[0]!
    const centerIdx = positions.length / 3
    positions.push(0, first.y, first.z)
    uvs.push(0.5, 0)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, s, s + 1)
  }

  if (capEnd) {
    const last = rings[rings.length - 1]!
    const lastRow = (rings.length - 1) * stride
    const centerIdx = positions.length / 3
    positions.push(0, last.y, last.z)
    uvs.push(0.5, uvRepeatV)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, lastRow + s + 1, lastRow + s)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Build a smooth closed loft along the vertical +Y axis (legs, teats, hooves). Outward normals. */
function createVerticalLoftGeometry(
  rings: VerticalRing[],
  radialSegments = 24,
  capBottom = true,
  capTop = true,
  uvRepeatY = 0.65,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const yMin = rings[0]!.y
  const ySpan = Math.max(1e-5, rings[rings.length - 1]!.y - yMin)

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]!
    const v = ((ring.y - yMin) / ySpan) * uvRepeatY
    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments
      const angle = u * Math.PI * 2
      const sx = Math.sin(angle)
      const cz = Math.cos(angle)
      const rz = cz >= 0 ? ring.rzFront : (ring.rzBack ?? ring.rzFront)
      positions.push((ring.xc ?? 0) + sx * ring.rx, ring.y, (ring.zc ?? 0) + cz * rz)
      uvs.push(u * 0.45, v)
    }
  }

  const stride = radialSegments + 1
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }

  if (capBottom) {
    const first = rings[0]!
    const centerIdx = positions.length / 3
    positions.push(first.xc ?? 0, first.y, first.zc ?? 0)
    uvs.push(0.22, 0)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, s + 1, s)
  }

  if (capTop) {
    const last = rings[rings.length - 1]!
    const lastRow = (rings.length - 1) * stride
    const centerIdx = positions.length / 3
    positions.push(last.xc ?? 0, last.y, last.zc ?? 0)
    uvs.push(0.22, uvRepeatY)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, lastRow + s, lastRow + s + 1)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Build a smoothly tapered curved tube (horns, tail stem) with outward normals. */
function createTaperedTubeGeometry(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 20,
  radialSegments = 12,
  uvRepeatY = 0.5,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points)
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const v = new THREE.Vector3()

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    curve.getPointAt(t, p)
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85))
    const N = frames.normals[i]!
    const B = frames.binormals[i]!
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments
      const angle = u * Math.PI * 2
      v.copy(p)
        .addScaledVector(N, Math.cos(angle) * r)
        .addScaledVector(B, Math.sin(angle) * r)
      positions.push(v.x, v.y, v.z)
      uvs.push(u * 0.4, t * uvRepeatY)
    }
  }

  const stride = radialSegments + 1
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      // Outward winding around Frenet tangent (T = N x B).
      indices.push(a, b, d, a, d, c)
    }
  }

  // Cap start
  const startCenter = positions.length / 3
  const start = curve.getPointAt(0)
  positions.push(start.x, start.y, start.z)
  uvs.push(0.2, 0)
  for (let j = 0; j < radialSegments; j++) indices.push(startCenter, j + 1, j)

  // Cap tip
  const tipCenter = positions.length / 3
  const tip = curve.getPointAt(1)
  const lastRow = tubularSegments * stride
  positions.push(tip.x, tip.y, tip.z)
  uvs.push(0.2, uvRepeatY)
  for (let j = 0; j < radialSegments; j++) indices.push(tipCenter, lastRow + j, lastRow + j + 1)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function addShadowMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const item = mesh(parent, geo, material, [0, 0, 0])
  item.castShadow = true
  item.receiveShadow = true
  return item
}

/** Deterministic fine surface relief for the hide; the coat color pattern comes from furTexture. */
function makeHideBumpTexture(seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to create cow hide bump texture')

  const image = ctx.createImageData(128, 128)
  let value = seed >>> 0
  for (let i = 0; i < image.data.length; i += 4) {
    value = (value * 1664525 + 1013904223) >>> 0
    const noise = 112 + ((value >>> 24) % 48)
    image.data[i] = noise
    image.data[i + 1] = noise
    image.data[i + 2] = noise
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(3, 2)
  texture.colorSpace = THREE.NoColorSpace
  texture.anisotropy = 8
  return texture
}

function createHorn(parent: THREE.Object3D, side: number, hornMaterial: THREE.Material, baseMaterial: THREE.Material): void {
  const points = [
    new THREE.Vector3(side * 0.125, 0.195, 0.045),
    new THREE.Vector3(side * 0.165, 0.255, 0.040),
    new THREE.Vector3(side * 0.210, 0.315, 0.010),
    new THREE.Vector3(side * 0.230, 0.365, -0.045),
  ]
  addShadowMesh(parent, createTaperedTubeGeometry(points, 0.028, 0.006, 18, 12, 0.4), hornMaterial)
  ell(parent, baseMaterial, [0.032, 0.026, 0.032], [side * 0.128, 0.198, 0.045], 14)
}

/** Grounded cloven bovine hoof with coronet band and subtle rear dewclaws. Bottom lands at local y = -0.50 (world y = 0). */
function createClovenHoof(
  parent: THREE.Object3D,
  hoofMaterial: THREE.Material,
  coronetMaterial: THREE.Material,
): void {
  // Fetlock / pastern angle blending smoothly into coronet.
  const pasternRings: VerticalRing[] = [
    { y: -0.425, rx: 0.062, rzFront: 0.072, rzBack: 0.062, zc: 0.018 },
    { y: -0.380, rx: 0.056, rzFront: 0.064, rzBack: 0.056, zc: 0.012 },
    { y: -0.335, rx: 0.054, rzFront: 0.056, rzBack: 0.054, zc: 0.004 },
  ]
  addShadowMesh(parent, createVerticalLoftGeometry(pasternRings, 18, true, true, 0.4), coronetMaterial)

  // Two wedge-shaped cloven hoof toes resting flat at local y = -0.50.
  for (const side of [-1, 1]) {
    const toeRings: VerticalRing[] = [
      { y: -0.500, rx: 0.036, rzFront: 0.068, rzBack: 0.046, xc: side * 0.034, zc: 0.026 },
      { y: -0.468, rx: 0.034, rzFront: 0.060, rzBack: 0.045, xc: side * 0.033, zc: 0.020 },
      { y: -0.420, rx: 0.031, rzFront: 0.048, rzBack: 0.042, xc: side * 0.030, zc: 0.014 },
    ]
    addShadowMesh(parent, createVerticalLoftGeometry(toeRings, 14, true, true, 0.3), hoofMaterial)
  }

  // Small dewclaws tucked tightly behind the fetlock (never floating).
  for (const side of [-1, 1]) {
    const dew = ell(parent, hoofMaterial, [0.014, 0.024, 0.017], [side * 0.032, -0.355, -0.044], 10)
    dew.rotation.x = 0.25
  }
}

/**
 * Builds a smooth continuous stylized-realistic cow. Forward is +Z.
 * Keeps the createCow(variant) API and the animation handles used by the master scene.
 */
export function createCow(variant = 0): THREE.Group {
  const requestedVariant = Number.isFinite(variant) ? Math.trunc(variant) : 0
  const coatIndex = ((requestedVariant % coats.length) + coats.length) % coats.length
  const [base, spots] = coats[coatIndex]!
  const seed = 71 + coatIndex * 97

  const group = new THREE.Group()
  group.name = `Cow_${coatIndex + 1}`

  const hideBump = makeHideBumpTexture(seed)
  const hide = new THREE.MeshStandardMaterial({
    map: furTexture(base, spots, [9, 6, 8, 4][coatIndex]!, seed),
    bumpMap: hideBump,
    bumpScale: 0.012,
    roughness: 0.89,
    metalness: 0,
  })
  const skin = mat(0xd9a09a, 0.88)
  const innerEar = mat(0xb96f70, 0.92)
  const muzzle = mat(0xd69a94, 0.82)
  const nostril = mat(0x49302e, 0.95)
  const dark = mat(0x211c19, 0.78)
  const hoof = mat(0x292723, 0.72)
  const horn = mat(0xd8c9a7, 0.78)
  const hornBase = mat(0x9b8b70, 0.9)
  const eyeWhite = mat(0xe9e2d5, 0.48)
  const iris = mat(0x65432d, 0.4)
  const pupil = mat(0x100e0d, 0.24)
  const highlight = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0,
    emissive: 0x222222,
  })

  // One continuous organic body mesh: rounded rump -> loin -> barrel -> withers -> chest -> neck.
  const bodyKeys: SpineRing[] = [
    { y: 1.24, z: -0.92, rx: 0.05, ryTop: 0.05, ryBot: 0.05, squareTop: 0.1 },
    { y: 1.23, z: -0.84, rx: 0.27, ryTop: 0.23, ryBot: 0.26, squareTop: 0.25 },
    { y: 1.21, z: -0.66, rx: 0.40, ryTop: 0.30, ryBot: 0.37, squareTop: 0.32 },
    { y: 1.19, z: -0.34, rx: 0.44, ryTop: 0.30, ryBot: 0.42, squareTop: 0.26 },
    { y: 1.18, z: 0.04, rx: 0.46, ryTop: 0.31, ryBot: 0.44, squareTop: 0.20 },
    { y: 1.21, z: 0.38, rx: 0.42, ryTop: 0.32, ryBot: 0.41, squareTop: 0.14, pinchBot: 0.14 },
    { y: 1.26, z: 0.62, rx: 0.34, ryTop: 0.30, ryBot: 0.34, pitch: -0.18, pinchBot: 0.24 },
    { y: 1.36, z: 0.80, rx: 0.24, ryTop: 0.24, ryBot: 0.28, pitch: -0.40, pinchBot: 0.28 },
    { y: 1.48, z: 0.96, rx: 0.18, ryTop: 0.19, ryBot: 0.21, pitch: -0.48, pinchBot: 0.15 },
    { y: 1.54, z: 1.07, rx: 0.15, ryTop: 0.15, ryBot: 0.16, pitch: -0.35 },
  ]
  const bodyRings = interpolateSpineRings(bodyKeys, 4)
  addShadowMesh(group, createSpineLoftGeometry(bodyRings, 40, true, true, 1, 1.35), hide)

  // Soft dewlap fold tucked seamlessly under throat/brisket.
  const dewlapKeys: SpineRing[] = [
    { y: 0.98, z: 0.58, rx: 0.08, ryTop: 0.06, ryBot: 0.08 },
    { y: 1.04, z: 0.72, rx: 0.075, ryTop: 0.09, ryBot: 0.11, pitch: -0.35 },
    { y: 1.18, z: 0.88, rx: 0.065, ryTop: 0.09, ryBot: 0.09, pitch: -0.45 },
    { y: 1.32, z: 1.00, rx: 0.045, ryTop: 0.05, ryBot: 0.05, pitch: -0.45 },
  ]
  addShadowMesh(group, createSpineLoftGeometry(interpolateSpineRings(dewlapKeys, 4), 16, true, true, 0.4, 0.5), hide)

  // Head group kept as an animation handle.
  const head = new THREE.Group()
  head.name = 'CowHead'
  head.position.set(0, 1.55, 1.035)
  head.rotation.x = 0.22
  group.add(head)

  // Continuous sculpted cow head: poll -> broad forehead -> nasal bridge -> soft broad muzzle.
  const headKeys: SpineRing[] = [
    { y: 0.04, z: -0.05, rx: 0.06, ryTop: 0.06, ryBot: 0.06 },
    { y: 0.05, z: 0.04, rx: 0.18, ryTop: 0.19, ryBot: 0.18, squareTop: 0.22 },
    { y: 0.04, z: 0.18, rx: 0.19, ryTop: 0.18, ryBot: 0.17, squareTop: 0.18 },
    { y: -0.02, z: 0.34, rx: 0.145, ryTop: 0.13, ryBot: 0.135, pitch: 0.16, squareTop: 0.15 },
    { y: -0.07, z: 0.48, rx: 0.135, ryTop: 0.11, ryBot: 0.105, pitch: 0.18, squareTop: 0.12 },
    { y: -0.09, z: 0.55, rx: 0.115, ryTop: 0.085, ryBot: 0.08, pitch: 0.12 },
  ]
  addShadowMesh(head, createSpineLoftGeometry(interpolateSpineRings(headKeys, 4), 32, true, true, 0.75, 0.65), hide)

  // Soft wide pink muzzle pad blending smoothly over the nose tip.
  const muzzleKeys: SpineRing[] = [
    { y: -0.075, z: 0.47, rx: 0.130, ryTop: 0.095, ryBot: 0.092, pitch: 0.15 },
    { y: -0.090, z: 0.54, rx: 0.142, ryTop: 0.102, ryBot: 0.095, pitch: 0.12, squareTop: 0.18 },
    { y: -0.100, z: 0.60, rx: 0.085, ryTop: 0.068, ryBot: 0.062, pitch: 0.08 },
  ]
  addShadowMesh(head, createSpineLoftGeometry(interpolateSpineRings(muzzleKeys, 3), 24, true, true, 0.5, 0.4), muzzle)

  for (const side of [-1, 1]) {
    const nostrilMesh = ell(head, nostril, [0.022, 0.015, 0.010], [side * 0.076, -0.072, 0.594], 14)
    nostrilMesh.rotation.z = side * -0.22
    nostrilMesh.rotation.y = side * 0.25
  }
  addShadowMesh(
    head,
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(-0.082, -0.148, 0.565),
        new THREE.Vector3(0, -0.160, 0.588),
        new THREE.Vector3(0.082, -0.148, 0.565),
      ],
      0.005,
      0.005,
      12,
      8,
    ),
    dark,
  )

  // Eyes, brows, cupped ears, and tapered curved horns.
  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(side * 0.162, 0.068, 0.245)
    eye.rotation.y = side * 0.72
    head.add(eye)
    ell(eye, hornBase, [0.048, 0.045, 0.022], [0, 0, 0], 16)
    ell(eye, eyeWhite, [0.036, 0.035, 0.018], [0, 0, 0.016], 16)
    ell(eye, iris, [0.021, 0.024, 0.013], [0, -0.002, 0.028], 14)
    ell(eye, pupil, [0.011, 0.016, 0.008], [0, -0.002, 0.036], 12)
    ell(eye, highlight, [0.006, 0.007, 0.005], [side * 0.005, 0.008, 0.041], 10)
    const brow = ell(eye, hide, [0.052, 0.017, 0.022], [0, 0.038, 0.012], 14)
    brow.rotation.z = side * -0.12

    // Tapered broad ear with recessed inner pink surface.
    const ear = new THREE.Group()
    ear.position.set(side * 0.165, 0.125, 0.055)
    ear.rotation.z = side * -0.22
    ear.rotation.y = side * 0.18
    head.add(ear)
    const earGeo = createVerticalLoftGeometry(
      [
        { y: 0.0, rx: 0.042, rzFront: 0.026, rzBack: 0.028 },
        { y: 0.10, rx: 0.062, rzFront: 0.030, rzBack: 0.032 },
        { y: 0.19, rx: 0.055, rzFront: 0.022, rzBack: 0.024 },
        { y: 0.25, rx: 0.020, rzFront: 0.012, rzBack: 0.014 },
      ],
      18,
      true,
      true,
      0.4,
    )
    earGeo.rotateZ(side * -Math.PI * 0.5)
    addShadowMesh(ear, earGeo, hide)
    const inner = ell(ear, innerEar, [0.10, 0.016, 0.036], [side * 0.135, -0.006, 0.018], 16)
    inner.rotation.x = 0.22

    createHorn(head, side, horn, hornBase)
  }

  // Tail pivot and smoothly tapered tail WITH tuft attached to tail so it swishes together!
  const tail = new THREE.Group()
  tail.name = 'CowTail'
  tail.position.set(0, 1.34, -0.855)
  group.add(tail)
  const tailPoints = [
    new THREE.Vector3(0, 0.01, 0.02),
    new THREE.Vector3(0.006, -0.10, -0.095),
    new THREE.Vector3(0.010, -0.32, -0.115),
    new THREE.Vector3(0.004, -0.56, -0.120),
  ]
  addShadowMesh(tail, createTaperedTubeGeometry(tailPoints, 0.034, 0.014, 18, 12, 0.6), hide)
  // Smooth teardrop brush switch parented directly to the tail pivot.
  const tuftRings: VerticalRing[] = [
    { y: -0.78, rx: 0.008, rzFront: 0.010 },
    { y: -0.72, rx: 0.036, rzFront: 0.042 },
    { y: -0.64, rx: 0.044, rzFront: 0.050 },
    { y: -0.57, rx: 0.026, rzFront: 0.030 },
    { y: -0.53, rx: 0.014, rzFront: 0.016 },
  ]
  const tuft = addShadowMesh(tail, createVerticalLoftGeometry(tuftRings, 16, true, true, 0.4), dark)
  tuft.position.set(0.004, 0, -0.120)

  // Soft low-slung udder tucked neatly beneath the rear belly flank.
  const udderRings: VerticalRing[] = [
    { y: 0.56, rx: 0.09, rzFront: 0.11, rzBack: 0.11 },
    { y: 0.63, rx: 0.19, rzFront: 0.21, rzBack: 0.20 },
    { y: 0.72, rx: 0.22, rzFront: 0.25, rzBack: 0.24 },
    { y: 0.82, rx: 0.19, rzFront: 0.22, rzBack: 0.21 },
  ]
  const udder = addShadowMesh(group, createVerticalLoftGeometry(udderRings, 24, true, true, 0.5), skin)
  udder.position.set(0, 0, -0.44)
  for (const x of [-0.095, 0.095]) {
    for (const z of [-0.515, -0.365]) {
      const teat = addShadowMesh(
        group,
        createVerticalLoftGeometry(
          [
            { y: 0.48, rx: 0.014, rzFront: 0.014 },
            { y: 0.52, rx: 0.018, rzFront: 0.018 },
            { y: 0.58, rx: 0.022, rzFront: 0.022 },
          ],
          12,
          true,
          true,
          0.3,
        ),
        skin,
      )
      teat.position.set(x, 0, z)
    }
  }

  // Four articulated contoured legs emerging seamlessly from shoulders and hindquarters.
  const legs: LegData[] = []
  const legDefinitions: Array<{ x: number; z: number; side: number; hind: boolean }> = [
    { x: 0.275, z: 0.50, side: 1, hind: false },
    { x: -0.275, z: 0.50, side: -1, hind: false },
    { x: 0.275, z: -0.58, side: -1, hind: true },
    { x: -0.275, z: -0.58, side: 1, hind: true },
  ]

  for (const definition of legDefinitions) {
    const pivot = new THREE.Group()
    pivot.name = definition.hind ? 'CowHindLeg' : 'CowFrontLeg'
    pivot.position.set(definition.x, 0.86, definition.z)
    group.add(pivot)

    if (definition.hind) {
      // Smooth wide hindquarter tapering continuously down toward the hock joint.
      const thighRings: VerticalRing[] = [
        { y: -0.37, rx: 0.070, rzFront: 0.082, rzBack: 0.082, zc: -0.058 }, // hock
        { y: -0.24, rx: 0.095, rzFront: 0.118, rzBack: 0.112, zc: -0.036 },
        { y: -0.08, rx: 0.130, rzFront: 0.165, rzBack: 0.155, zc: -0.012 },
        { y: 0.08, rx: 0.152, rzFront: 0.195, rzBack: 0.175, zc: 0.008 },
        { y: 0.22, rx: 0.145, rzFront: 0.185, rzBack: 0.165, zc: 0.015 }, // blends deep inside rump
      ]
      addShadowMesh(pivot, createVerticalLoftGeometry(thighRings, 26, true, true, 0.7), hide)
    } else {
      // Smooth muscular front shoulder & upper arm tapering naturally into the knee.
      const upperFrontRings: VerticalRing[] = [
        { y: -0.37, rx: 0.064, rzFront: 0.068, rzBack: 0.068, zc: -0.004 }, // knee
        { y: -0.22, rx: 0.084, rzFront: 0.092, rzBack: 0.088, zc: -0.002 },
        { y: -0.06, rx: 0.112, rzFront: 0.128, rzBack: 0.118, zc: 0.004 },
        { y: 0.10, rx: 0.132, rzFront: 0.155, rzBack: 0.140, zc: 0.008 },
        { y: 0.24, rx: 0.128, rzFront: 0.145, rzBack: 0.132, zc: 0.010 }, // blends deep inside chest/shoulder
      ]
      addShadowMesh(pivot, createVerticalLoftGeometry(upperFrontRings, 24, true, true, 0.7), hide)
    }

    // Knee / hock pivot at world y = 0.86 - 0.36 = 0.50; cloven hoof bottom lands at world y = 0.000.
    const knee = new THREE.Group()
    knee.name = 'CowKnee'
    knee.position.set(0, -0.36, definition.hind ? -0.058 : -0.004)
    pivot.add(knee)

    // Smooth continuous cannon bone tapering from joint to fetlock without hard cylinder step.
    const lowerRings: VerticalRing[] = [
      { y: -0.35, rx: 0.054, rzFront: 0.056, rzBack: 0.054, zc: 0.004 },
      { y: -0.24, rx: 0.048, rzFront: 0.052, rzBack: 0.050 },
      { y: -0.10, rx: 0.055, rzFront: 0.058, rzBack: 0.056 },
      { y: 0.02, rx: 0.065, rzFront: 0.072, rzBack: 0.072 }, // overlaps smoothly with thigh/shoulder joint
    ]
    addShadowMesh(knee, createVerticalLoftGeometry(lowerRings, 20, true, true, 0.55), hide)

    createClovenHoof(knee, hoof, hornBase)
    legs.push({ pivot, side: definition.side, knee })
  }

  group.userData.animation = { legs, tail, head }
  group.userData.assetId = `animal.cow.v${coatIndex + 1}`
  group.userData.variant = coatIndex
  group.userData.forward = '+Z'

  return group
}
