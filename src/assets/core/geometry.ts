import * as THREE from 'three'

export type Vec3 = [number, number, number]

export interface LoftRing {
  y: number
  rx: number
  rzFront: number
  rzBack?: number
  zc?: number
  xc?: number
}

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

export function addMesh<T extends THREE.BufferGeometry>(
  parent: THREE.Object3D,
  geometry: T,
  material: THREE.Material,
  position: THREE.Vector3 = new THREE.Vector3(),
  scale?: THREE.Vector3,
): THREE.Mesh<T, THREE.Material> {
  const object = new THREE.Mesh(geometry, material)
  object.position.copy(position)
  if (scale) object.scale.copy(scale)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

export function addShadowMesh<T extends THREE.BufferGeometry>(
  parent: THREE.Object3D,
  geometry: T,
  material: THREE.Material,
  position: Vec3 = [0, 0, 0],
): THREE.Mesh<T, THREE.Material> {
  const object = new THREE.Mesh(geometry, material)
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

export function addSphere(
  parent: THREE.Object3D,
  material: THREE.Material,
  position: Vec3,
  scale: Vec3,
  widthSegments = 24,
  heightSegments = 16,
): THREE.Mesh<THREE.SphereGeometry, THREE.Material> {
  return addMesh(
    parent,
    new THREE.SphereGeometry(1, widthSegments, heightSegments),
    material,
    new THREE.Vector3(...position),
    new THREE.Vector3(...scale),
  )
}

export function ell(
  parent: THREE.Object3D,
  material: THREE.Material,
  size: Vec3,
  position: Vec3,
  segments = 20,
): THREE.Mesh<THREE.SphereGeometry, THREE.Material> {
  return addSphere(parent, material, position, size, segments, Math.max(10, Math.round(segments * 0.7)))
}

export function addLathe(
  parent: THREE.Object3D,
  profile: Array<[number, number]>,
  material: THREE.Material,
  position: Vec3,
  segments = 32,
): THREE.Mesh<THREE.LatheGeometry, THREE.Material> {
  const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y))
  const geometry = new THREE.LatheGeometry(points, segments)
  geometry.computeVertexNormals()
  return addMesh(parent, geometry, material, new THREE.Vector3(...position))
}

/** Add a tapered cylinder between two points. */
export function addSegment(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusAtStart: number,
  radiusAtEnd: number,
  material: THREE.Material,
  radialSegments = 18,
): THREE.Mesh<THREE.CylinderGeometry, THREE.Material> {
  const direction = new THREE.Vector3().subVectors(end, start)
  const length = direction.length()
  const geometry = new THREE.CylinderGeometry(radiusAtEnd, radiusAtStart, length, radialSegments, 1, false)
  const object = addMesh(
    parent,
    geometry,
    material,
    new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5),
  )
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  return object
}

export function addTube(
  parent: THREE.Object3D,
  points: Vec3[],
  radius: number,
  material: THREE.Material,
  tubularSegments = 24,
  radialSegments = 6,
): THREE.Mesh<THREE.TubeGeometry, THREE.Material> {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  return addMesh(
    parent,
    new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false),
    material,
    new THREE.Vector3(),
  )
}

export function makeRoundedPanel(width: number, height: number, radius: number): THREE.Shape {
  const halfW = width / 2
  const halfH = height / 2
  const r = Math.min(radius, halfW, halfH)
  const shape = new THREE.Shape()
  shape.moveTo(-halfW + r, -halfH)
  shape.lineTo(halfW - r, -halfH)
  shape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r)
  shape.lineTo(halfW, halfH - r)
  shape.quadraticCurveTo(halfW, halfH, halfW - r, halfH)
  shape.lineTo(-halfW + r, halfH)
  shape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r)
  shape.lineTo(-halfW, -halfH + r)
  shape.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH)
  return shape
}

export function addPanel(
  parent: THREE.Object3D,
  shape: THREE.Shape,
  material: THREE.Material,
  position: Vec3,
  depth = 0.014,
  bevelSize = 0.004,
): THREE.Mesh<THREE.ExtrudeGeometry, THREE.Material> {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize,
    bevelThickness: bevelSize,
    curveSegments: 8,
  })
  geometry.computeVertexNormals()
  return addMesh(parent, geometry, material, new THREE.Vector3(...position))
}

/** Sample a smooth closed cross-section point around an asymmetric ellipse (angle 0 = +Z front). */
export function sampleLoftRing(ring: LoftRing, angle: number, inflate = 0): THREE.Vector3 {
  const sx = Math.sin(angle)
  const cz = Math.cos(angle)
  const rz = cz >= 0 ? ring.rzFront : (ring.rzBack ?? ring.rzFront)
  const x = (ring.xc ?? 0) + sx * (ring.rx + inflate)
  const z = (ring.zc ?? 0) + cz * (rz + inflate)
  return new THREE.Vector3(x, ring.y, z)
}

/** Interpolate a vertical loft ring profile smoothly by y height. */
export function sampleLoftProfile(rings: LoftRing[], y: number): LoftRing {
  if (y <= rings[0]!.y) return { ...rings[0]! }
  const last = rings[rings.length - 1]!
  if (y >= last.y) return { ...last }
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i]!
    const b = rings[i + 1]!
    if (y >= a.y && y <= b.y) {
      const t = (y - a.y) / Math.max(1e-6, b.y - a.y)
      const s = t * t * (3 - 2 * t)
      const aBack = a.rzBack ?? a.rzFront
      const bBack = b.rzBack ?? b.rzFront
      return {
        y,
        rx: THREE.MathUtils.lerp(a.rx, b.rx, s),
        rzFront: THREE.MathUtils.lerp(a.rzFront, b.rzFront, s),
        rzBack: THREE.MathUtils.lerp(aBack, bBack, s),
        zc: THREE.MathUtils.lerp(a.zc ?? 0, b.zc ?? 0, s),
        xc: THREE.MathUtils.lerp(a.xc ?? 0, b.xc ?? 0, s),
      }
    }
  }
  return { ...last }
}

/** Smoothly subdivide horizontal/angled spine rings with Catmull-Rom interpolation. */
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

/** Build a smooth closed multi-ring vertical (+Y) elliptical loft with outward normals and cylindrical UVs. */
export function createLoftGeometry(
  rings: LoftRing[],
  radialSegments = 32,
  capBottom = false,
  capTop = false,
  uvRepeatY = 1,
  uvScaleX = 1,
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
      const p = sampleLoftRing(ring, u * Math.PI * 2)
      positions.push(p.x, p.y, p.z)
      uvs.push(u * uvScaleX, v)
    }
  }

  const stride = radialSegments + 1
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s
      const b = a + 1
      const c = (r + 1) * stride + s
      const d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }

  if (capBottom) {
    const first = rings[0]!
    const centerIdx = positions.length / 3
    positions.push(first.xc ?? 0, first.y, first.zc ?? 0)
    uvs.push(0.5 * uvScaleX, 0)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, s + 1, s)
  }

  if (capTop) {
    const last = rings[rings.length - 1]!
    const lastRow = (rings.length - 1) * stride
    const centerIdx = positions.length / 3
    positions.push(last.xc ?? 0, last.y, last.zc ?? 0)
    uvs.push(0.5 * uvScaleX, uvRepeatY)
    for (let s = 0; s < radialSegments; s++) indices.push(centerIdx, lastRow + s, lastRow + s + 1)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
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

/** Build a thick curved cloth shell hugging a LoftRing profile surface directly. */
export function createSurfacePatchGeometry(
  rings: LoftRing[],
  yStart: number,
  yEnd: number,
  halfAngle: number | ((v: number) => number),
  innerOffset: number,
  thickness: number,
  centerAngle = 0,
  ySegments = 14,
  angleSegments = 20,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const ringCount = ySegments + 1
  const colCount = angleSegments + 1
  const layerSize = ringCount * colCount

  for (const layer of [0, 1]) {
    const offset = layer === 0 ? innerOffset : innerOffset + thickness
    for (let j = 0; j < ringCount; j++) {
      const v = j / ySegments
      const y = THREE.MathUtils.lerp(yStart, yEnd, v)
      const ring = sampleLoftProfile(rings, y)
      const span = typeof halfAngle === 'function' ? halfAngle(v) : halfAngle
      for (let i = 0; i < colCount; i++) {
        const u = i / angleSegments
        const angle = centerAngle + THREE.MathUtils.lerp(-span, span, u)
        const edge = Math.min(u, 1 - u, v, 1 - v)
        const edgeTuck = layer === 1 && edge < 0.08 ? -thickness * 0.25 * (1 - edge / 0.08) : 0
        const p = sampleLoftRing(ring, angle, offset + edgeTuck)
        positions.push(p.x, p.y, p.z)
        uvs.push(u * 0.65, v * 0.65)
      }
    }
  }

  for (let j = 0; j < ySegments; j++) {
    for (let i = 0; i < angleSegments; i++) {
      const a = layerSize + j * colCount + i
      const b = a + 1, c = a + colCount, d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }
  for (let j = 0; j < ySegments; j++) {
    for (let i = 0; i < angleSegments; i++) {
      const a = j * colCount + i
      const b = a + 1, c = a + colCount, d = c + 1
      indices.push(a, d, b, a, c, d)
    }
  }
  for (let i = 0; i < angleSegments; i++) {
    const b0 = i, b1 = i + 1, t0 = layerSize + i, t1 = layerSize + i + 1
    indices.push(b0, b1, t1, b0, t1, t0)
    const r = ySegments * colCount
    const tb0 = r + i, tb1 = r + i + 1, tt0 = layerSize + r + i, tt1 = layerSize + r + i + 1
    indices.push(tb0, tt1, tb1, tb0, tt0, tt1)
  }
  for (let j = 0; j < ySegments; j++) {
    const l0 = j * colCount, l1 = (j + 1) * colCount
    const tl0 = layerSize + l0, tl1 = layerSize + l1
    indices.push(l0, tl1, l1, l0, tl0, tl1)
    const r0 = j * colCount + angleSegments, r1 = (j + 1) * colCount + angleSegments
    const tr0 = layerSize + r0, tr1 = layerSize + r1
    indices.push(r0, r1, tr1, r0, tr1, tr0)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Build a flat woven strap ribbon with thickness along explicit path points and surface normals. */
export function createRibbonStrapGeometry(
  points: THREE.Vector3[],
  normals: THREE.Vector3[],
  width: number,
  thickness: number,
): THREE.BufferGeometry {
  const count = points.length
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const halfW = width * 0.5
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const nrm = new THREE.Vector3()

  for (let i = 0; i < count; i++) {
    const prev = points[Math.max(0, i - 1)]!
    const next = points[Math.min(count - 1, i + 1)]!
    tangent.subVectors(next, prev).normalize()
    nrm.copy(normals[i]!).normalize()
    side.crossVectors(tangent, nrm).normalize()
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0)
    nrm.crossVectors(side, tangent).normalize()
    const p = points[i]!
    const v = (i / Math.max(1, count - 1)) * 1.4
    const verts = [
      p.clone().addScaledVector(side, -halfW),
      p.clone().addScaledVector(side, halfW),
      p.clone().addScaledVector(side, halfW).addScaledVector(nrm, thickness),
      p.clone().addScaledVector(side, -halfW).addScaledVector(nrm, thickness),
    ]
    for (let k = 0; k < 4; k++) {
      positions.push(verts[k]!.x, verts[k]!.y, verts[k]!.z)
      uvs.push(k === 0 || k === 3 ? 0 : 0.25, v)
    }
  }

  for (let i = 0; i < count - 1; i++) {
    const a = i * 4
    const b = (i + 1) * 4
    indices.push(a + 3, a + 2, b + 2, a + 3, b + 2, b + 3)
    indices.push(a + 0, b + 1, a + 1, a + 0, b + 0, b + 1)
    indices.push(a + 1, b + 2, a + 2, a + 1, b + 1, b + 2)
    indices.push(a + 3, b + 0, a + 0, a + 3, b + 3, b + 0)
  }
  indices.push(0, 1, 2, 0, 2, 3)
  const last = (count - 1) * 4
  indices.push(last + 0, last + 2, last + 1, last + 0, last + 3, last + 2)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Build a smoothly tapered curved tube with optional elliptical flattening, end caps, and outward normals. */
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
