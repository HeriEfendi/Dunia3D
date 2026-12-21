import * as THREE from 'three'
import { mesh } from '../shared'

export type Vec3 = [number, number, number]

export interface SpineRing {
  y: number
  z: number
  rx: number
  ryTop: number
  ryBot: number
  pitch?: number
  squareTop?: number
  pinchBot?: number
}

export interface VerticalRing {
  y: number
  rx: number
  rzFront: number
  rzBack?: number
  zc?: number
  xc?: number
}

export function ell(
  parent: THREE.Object3D,
  material: THREE.Material,
  size: Vec3,
  position: Vec3,
  segments = 20,
): THREE.Mesh {
  const item = mesh(
    parent,
    new THREE.SphereGeometry(1, segments, Math.max(10, Math.round(segments * 0.7))),
    material,
    position,
  )
  item.scale.set(...size)
  item.castShadow = true
  item.receiveShadow = true
  return item
}

export function addShadowMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): THREE.Mesh {
  const item = mesh(parent, geometry, material, [0, 0, 0])
  item.castShadow = true
  item.receiveShadow = true
  return item
}

/** Smoothly subdivide spine rings with Catmull-Rom interpolation for organic curvature. */
export function interpolateSpineRings(keys: SpineRing[], stepsPerSpan = 4): SpineRing[] {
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
        rx: Math.max(0.003, catmull(k0.rx, k1.rx, k2.rx, k3.rx, t)),
        ryTop: Math.max(0.003, catmull(k0.ryTop, k1.ryTop, k2.ryTop, k3.ryTop, t)),
        ryBot: Math.max(0.003, catmull(k0.ryBot, k1.ryBot, k2.ryBot, k3.ryBot, t)),
        pitch: catmull(k0.pitch ?? 0, k1.pitch ?? 0, k2.pitch ?? 0, k3.pitch ?? 0, t),
        squareTop: Math.max(0, catmull(k0.squareTop ?? 0, k1.squareTop ?? 0, k2.squareTop ?? 0, k3.squareTop ?? 0, t)),
        pinchBot: Math.max(0, catmull(k0.pinchBot ?? 0, k1.pinchBot ?? 0, k2.pinchBot ?? 0, k3.pinchBot ?? 0, t)),
      })
    }
  }
  return out
}

/** Build a smooth closed loft along a horizontal/angled spine axis (+Z direction). Outward normals. */
export function createSpineLoftGeometry(
  rings: SpineRing[],
  radialSegments = 32,
  capStart = true,
  capEnd = true,
  uvRepeatU = 1,
  uvRepeatV = 1,
  ripple = 0,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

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
    // Taper subtle surface ripple cleanly to zero near ends so caps stay smooth.
    const endFade = Math.sin((r / Math.max(1, rings.length - 1)) * Math.PI)

    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments
      const angle = u * Math.PI * 2
      const sx = Math.sin(angle)
      const cy = Math.cos(angle)
      let lx = sx * ring.rx
      let ly = cy * (cy >= 0 ? ring.ryTop : ring.ryBot)

      if (cy > 0 && ring.squareTop) {
        const flat = Math.pow(cy, 2) * ring.squareTop
        ly *= 1 - flat * 0.24
        lx *= 1 + flat * 0.14
      }
      if (cy < 0 && ring.pinchBot) {
        lx *= 1 - Math.pow(-cy, 1.5) * ring.pinchBot
      }

      if (ripple > 0) {
        const wave = Math.sin(angle * 7 + r * 1.1) * Math.cos(angle * 5 - r * 0.7)
        const factor = 1 + wave * ripple * endFade
        lx *= factor
        ly *= factor
      }

      positions.push(lx, ring.y + ly * cosP, ring.z + ly * sinP)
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

/** Build a smooth closed loft along the vertical +Y axis. Outward normals. */
export function createVerticalLoftGeometry(
  rings: VerticalRing[],
  radialSegments = 20,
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
      uvs.push(u * 0.5, v)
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
    uvs.push(0.25, 0)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, s + 1, s)
  }

  if (capTop) {
    const last = rings[rings.length - 1]!
    const lastRow = (rings.length - 1) * stride
    const centerIdx = positions.length / 3
    positions.push(last.xc ?? 0, last.y, last.zc ?? 0)
    uvs.push(0.25, uvRepeatY)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, lastRow + s, lastRow + s + 1)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Build a smoothly tapered curved tube with optional elliptical flattening and outward normals. */
export function createTaperedTubeGeometry(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 18,
  radialSegments = 12,
  flattenY = 1,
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
        .addScaledVector(B, Math.sin(angle) * r * flattenY)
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
      indices.push(a, b, d, a, d, c)
    }
  }

  const startCenter = positions.length / 3
  const start = curve.getPointAt(0)
  positions.push(start.x, start.y, start.z)
  uvs.push(0.2, 0)
  for (let j = 0; j < radialSegments; j++) indices.push(startCenter, j + 1, j)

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
