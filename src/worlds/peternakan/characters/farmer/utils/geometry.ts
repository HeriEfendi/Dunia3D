import * as THREE from 'three'

export { seededNoise } from './noise'
export { makeCanvasTexture, makeLinearCanvasTexture } from './canvas'

export function addMesh<T extends THREE.BufferGeometry>(
  parent: THREE.Object3D,
  geometry: T,
  material: THREE.Material,
  position: THREE.Vector3,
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

export function addSphere(
  parent: THREE.Object3D,
  material: THREE.Material,
  position: [number, number, number],
  scale: [number, number, number],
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

export function addLathe(
  parent: THREE.Object3D,
  profile: Array<[number, number]>,
  material: THREE.Material,
  position: [number, number, number],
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
  points: Array<[number, number, number]>,
  radius: number,
  material: THREE.Material,
  tubularSegments = 24,
): THREE.Mesh<THREE.TubeGeometry, THREE.Material> {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  return addMesh(
    parent,
    new THREE.TubeGeometry(curve, tubularSegments, radius, 6, false),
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
  position: [number, number, number],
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

export interface LoftRing {
  y: number
  rx: number
  rzFront: number
  rzBack?: number
  zc?: number
  xc?: number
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

/** Interpolate a ring profile linearly by y height. */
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

/** Build a smooth closed multi-ring elliptical loft with seamless normals and cylindrical UVs. */
export function createLoftGeometry(
  rings: LoftRing[],
  radialSegments = 36,
  capBottom = false,
  capTop = false,
  uvRepeatY = 1,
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
      const p = sampleLoftRing(ring, angle)
      positions.push(p.x, p.y, p.z)
      uvs.push(u, v)
    }
  }

  const stride = radialSegments + 1
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s
      const b = a + 1
      const c = (r + 1) * stride + s
      const d = c + 1
      // Right-handed outward winding around +Y with angle 0 = +Z increasing toward +X.
      indices.push(a, b, d, a, d, c)
    }
  }

  if (capBottom) {
    const first = rings[0]!
    const centerIdx = positions.length / 3
    positions.push(first.xc ?? 0, first.y, first.zc ?? 0)
    uvs.push(0.5, 0)
    for (let s = 0; s < radialSegments; s++) {
      indices.push(centerIdx, s + 1, s)
    }
  }

  if (capTop) {
    const last = rings[rings.length - 1]!
    const lastRow = (rings.length - 1) * stride
    const centerIdx = positions.length / 3
    positions.push(last.xc ?? 0, last.y, last.zc ?? 0)
    uvs.push(0.5, uvRepeatY)
    for (let s = 0; s < radialSegments; s++) {
      indices.push(centerIdx, lastRow + s, lastRow + s + 1)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Build a thick curved cloth shell that hugs a loft profile surface directly (zero floating gaps). */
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
        // Slight edge tuck for rounded hem feel
        const edge = Math.min(u, 1 - u, v, 1 - v)
        const edgeTuck = layer === 1 && edge < 0.08 ? -thickness * 0.25 * (1 - edge / 0.08) : 0
        const p = sampleLoftRing(ring, angle, offset + edgeTuck)
        positions.push(p.x, p.y, p.z)
        uvs.push(u * 0.65, v * 0.65)
      }
    }
  }

  // Outer surface (layer 1)
  for (let j = 0; j < ySegments; j++) {
    for (let i = 0; i < angleSegments; i++) {
      const a = layerSize + j * colCount + i
      const b = a + 1
      const c = a + colCount
      const d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }
  // Inner surface (layer 0)
  for (let j = 0; j < ySegments; j++) {
    for (let i = 0; i < angleSegments; i++) {
      const a = j * colCount + i
      const b = a + 1
      const c = a + colCount
      const d = c + 1
      indices.push(a, d, b, a, c, d)
    }
  }
  // Stitch perimeter walls (outward normals)
  for (let i = 0; i < angleSegments; i++) {
    // Bottom edge (j=0, normal -Y)
    const b0 = i, b1 = i + 1, t0 = layerSize + i, t1 = layerSize + i + 1
    indices.push(b0, b1, t1, b0, t1, t0)
    // Top edge (j=ySegments, normal +Y)
    const r = ySegments * colCount
    const tb0 = r + i, tb1 = r + i + 1, tt0 = layerSize + r + i, tt1 = layerSize + r + i + 1
    indices.push(tb0, tt1, tb1, tb0, tt0, tt1)
  }
  for (let j = 0; j < ySegments; j++) {
    // Left edge (i=0, normal -X)
    const l0 = j * colCount, l1 = (j + 1) * colCount
    const tl0 = layerSize + l0, tl1 = layerSize + l1
    indices.push(l0, tl1, l1, l0, tl0, tl1)
    // Right edge (i=angleSegments, normal +X)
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

  // 4 vertices per cross-section: 0=innerLeft, 1=innerRight, 2=outerRight, 3=outerLeft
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
    // Outer (3-2), Inner (0-1), Right (1-2), Left (3-0)
    indices.push(a + 3, a + 2, b + 2, a + 3, b + 2, b + 3)
    indices.push(a + 0, b + 1, a + 1, a + 0, b + 0, b + 1)
    indices.push(a + 1, b + 2, a + 2, a + 1, b + 1, b + 2)
    indices.push(a + 3, b + 0, a + 0, a + 3, b + 3, b + 0)
  }
  // End caps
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

