import * as THREE from 'three'
import * as geometry from '../utils/geometry'
import { sculptHeadPoint } from './head'
import type { FarmerMaterials } from '../types'

/** Build a thin, surface-hugging beard shell sampled straight from the sculpted chin/jaw contour. */
function createTrimmedBeardGeometry(): THREE.BufferGeometry {
  const latSegs = 14
  const lonSegs = 26
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()

  // Wrap smoothly from left jaw (-1.08 rad) across chin (0) to right jaw (+1.08 rad)
  // and from just below lower lip (ny ~ -0.58) down under the chin tip (ny ~ -0.96).
  for (let j = 0; j <= latSegs; j++) {
    const v = j / latSegs
    for (let i = 0; i <= lonSegs; i++) {
      const u = i / lonSegs
      const phi = THREE.MathUtils.lerp(-1.08, 1.08, u)
      const absU = Math.abs(u - 0.5) * 2
      // Higher under the lip at center, slimmer along the lower jaw toward the ears
      const nyTop = THREE.MathUtils.lerp(-0.58, -0.68, absU * absU)
      const nyBot = THREE.MathUtils.lerp(-0.96, -0.84, absU * absU)
      const ny = THREE.MathUtils.lerp(nyTop, nyBot, v)
      const rHoriz = Math.sqrt(Math.max(0.01, 1 - ny * ny))
      const nx = Math.sin(phi) * rHoriz
      const nz = Math.cos(phi) * rHoriz

      sculptHeadPoint(nx, ny, nz, p)
      // Feather thickness cleanly to zero around perimeter so edges blend smoothly into skin.
      const edgeFade = Math.sin(Math.min(1, u) * Math.PI) * Math.sin(Math.min(1, v) * Math.PI)
      const offset = 0.0005 + 0.0020 * Math.pow(edgeFade, 0.55)
      n.set(nx, ny * 0.7, nz).normalize()
      p.addScaledVector(n, offset)

      positions.push(p.x, p.y, p.z)
      uvs.push(u, v)
    }
  }

  const stride = lonSegs + 1
  for (let j = 0; j < latSegs; j++) {
    for (let i = 0; i < lonSegs; i++) {
      const a = j * stride + i
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, d, a, d, b)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Build a continuous hair cap under the hat, tapered sideburns, slim mustache, and thin jaw-hugging beard. */
export function buildHair(head: THREE.Group, mats: FarmerMaterials): void {
  // Full hair shell covering the crown, back of head, and nape cleanly inside the hat crown.
  const hairCapGeo = new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56)
  hairCapGeo.scale(0.088, 0.112, 0.100)
  const cap = geometry.addMesh(head, hairCapGeo, mats.hair, new THREE.Vector3(0, 0.006, -0.005))
  cap.rotation.x = -0.22

  // Tapered nape hair wrapping lower back of skull smoothly above the neck.
  const napeRings: geometry.LoftRing[] = [
    { y: -0.068, rx: 0.056, rzFront: 0.018, rzBack: 0.062, zc: -0.018 },
    { y: -0.035, rx: 0.069, rzFront: 0.020, rzBack: 0.077, zc: -0.020 },
    { y: 0.015, rx: 0.082, rzFront: 0.022, rzBack: 0.090, zc: -0.018 },
  ]
  geometry.addMesh(head, geometry.createLoftGeometry(napeRings, 24, true, false, 1), mats.hair, new THREE.Vector3())

  // Tapered sideburns blending softly down in front of the ears (no blunt tube or floating dots).
  for (const side of [-1, 1]) {
    const sideburnRings: geometry.LoftRing[] = [
      { y: -0.026, rx: 0.0045, rzFront: 0.008, rzBack: 0.007, xc: side * 0.075, zc: 0.022 },
      { y: -0.002, rx: 0.0075, rzFront: 0.012, rzBack: 0.010, xc: side * 0.079, zc: 0.019 },
      { y: 0.028, rx: 0.010, rzFront: 0.015, rzBack: 0.012, xc: side * 0.080, zc: 0.016 },
      { y: 0.052, rx: 0.011, rzFront: 0.018, rzBack: 0.014, xc: side * 0.078, zc: 0.012 },
    ]
    geometry.addMesh(head, geometry.createLoftGeometry(sideburnRings, 14, true, true, 1), mats.hair, new THREE.Vector3())

    // Neatly trimmed thin mustache sitting close above the upper lip.
    const moustache = geometry.addSphere(
      head,
      mats.beard,
      [side * 0.017, -0.041, 0.089],
      [0.019, 0.0052, 0.0075],
      16,
      10,
    )
    moustache.rotation.z = -side * 0.20
    moustache.rotation.y = side * 0.28
  }

  // Razor-thin trimmed beard following the actual sculpted chin & lower jawline.
  geometry.addMesh(head, createTrimmedBeardGeometry(), mats.beard, new THREE.Vector3())
}
