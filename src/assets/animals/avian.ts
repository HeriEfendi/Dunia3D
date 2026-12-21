import * as THREE from 'three'
import {
  addShadowMesh,
  createLoftGeometry,
  createSpineLoftGeometry,
  createTaperedTubeGeometry,
  ell,
  interpolateSpineRings,
  type LoftRing,
  type SpineRing,
  type Vec3,
} from '../core/geometry'

export interface AvianWingOptions {
  side: number
  position: Vec3
  keys: SpineRing[]
  primaryMat: THREE.Material
  secondaryMat: THREE.Material
  trailingEdge?: THREE.Vector3[]
}

/** Shared folded avian wing builder (reusable for chicken, duck, goose, turkey, pigeon). */
export function buildAvianWing(parent: THREE.Object3D, opts: AvianWingOptions): THREE.Group {
  const wing = new THREE.Group()
  wing.position.set(...opts.position)
  wing.rotation.y = opts.side * 0.14
  wing.rotation.z = opts.side * -0.12
  wing.rotation.x = -0.12
  parent.add(wing)

  addShadowMesh(wing, createSpineLoftGeometry(interpolateSpineRings(opts.keys, 3), 16, true, true, 0.5, 0.5), opts.primaryMat)
  if (opts.trailingEdge) {
    addShadowMesh(wing, createTaperedTubeGeometry(opts.trailingEdge, 0.022, 0.008, 12, 8, 0.45), opts.secondaryMat)
  }
  return wing
}

export interface TailPlumeSpec {
  x: number
  h: number
  back: number
  r: number
}

/** Shared fanned avian tail feathers builder. */
export function buildAvianTailFan(
  parent: THREE.Object3D,
  specs: TailPlumeSpec[],
  baseY: number,
  baseZ: number,
  material: THREE.Material,
): void {
  for (const t of specs) {
    const pts = [
      new THREE.Vector3(t.x * 0.4, baseY, baseZ),
      new THREE.Vector3(t.x * 0.85, baseY + 0.025 + t.h * 0.55, baseZ - 0.065),
      new THREE.Vector3(t.x * 1.15, baseY + 0.005 + t.h, t.back),
    ]
    addShadowMesh(parent, createTaperedTubeGeometry(pts, t.r, 0.008, 14, 8, 0.36), material)
  }
}

export interface AvianBeakOptions {
  upperPoints: THREE.Vector3[]
  lowerPoints: THREE.Vector3[]
  upperRadius: number
  lowerRadius: number
  material: THREE.Material
  flattenY?: number
}

/** Shared two-part beak builder (pointed for chicken, set flattenY wider for ducks/geese). */
export function buildAvianBeak(parent: THREE.Object3D, opts: AvianBeakOptions): void {
  const flat = opts.flattenY ?? 0.72
  addShadowMesh(parent, createTaperedTubeGeometry(opts.upperPoints, opts.upperRadius, 0.003, 10, 10, flat), opts.material)
  addShadowMesh(parent, createTaperedTubeGeometry(opts.lowerPoints, opts.lowerRadius, 0.003, 8, 8, flat * 0.86), opts.material)
}

export interface AvianLegOptions {
  name: string
  pivotPos: Vec3
  side: number
  thighRings: LoftRing[]
  thighMat: THREE.Material
  kneeY: number
  shankRings: LoftRing[]
  ankleY: number
  legMat: THREE.Material
  clawMat: THREE.Material
  toeLength?: number
  webbed?: boolean
}

export interface AvianLegResult {
  pivot: THREE.Group
  knee: THREE.Group
  ankle: THREE.Group
  side: number
}

/** Shared avian leg with feathered thigh, scaly shank, and 3 forward + 1 rear toes (optionally webbed for ducks). */
export function buildAvianLeg(parent: THREE.Object3D, opts: AvianLegOptions): AvianLegResult {
  const pivot = new THREE.Group()
  pivot.name = opts.name
  pivot.position.set(...opts.pivotPos)
  parent.add(pivot)

  addShadowMesh(pivot, createLoftGeometry(opts.thighRings, 14, true, true, 0.4, 0.5), opts.thighMat)

  const knee = new THREE.Group()
  knee.name = 'AvianKnee'
  knee.position.set(0, opts.kneeY, 0)
  pivot.add(knee)

  addShadowMesh(knee, createLoftGeometry(opts.shankRings, 10, true, true, 0.5, 0.5), opts.legMat)

  const ankle = new THREE.Group()
  ankle.name = 'AvianAnkle'
  ankle.position.set(0, opts.ankleY, 0)
  knee.add(ankle)

  ell(ankle, opts.legMat, [0.016, 0.014, 0.018], [0, -0.002, 0.002], 10)

  const scale = opts.toeLength ?? 1
  const toeSpecs = [
    { angle: -0.44, len: 0.056 * scale },
    { angle: 0.0, len: 0.068 * scale },
    { angle: 0.44, len: 0.056 * scale },
  ]
  for (const toe of toeSpecs) {
    const tx = Math.sin(toe.angle), tz = Math.cos(toe.angle)
    const pts = [
      new THREE.Vector3(tx * 0.008, -0.004, tz * 0.008),
      new THREE.Vector3(tx * toe.len * 0.55, -0.008, tz * toe.len * 0.55),
      new THREE.Vector3(tx * toe.len, -0.010, tz * toe.len),
    ]
    addShadowMesh(ankle, createTaperedTubeGeometry(pts, 0.0075, 0.0042, 8, 8, 0.72), opts.legMat)
    const clawPts = [
      new THREE.Vector3(tx * toe.len, -0.010, tz * toe.len),
      new THREE.Vector3(tx * (toe.len + 0.014), -0.013, tz * (toe.len + 0.014)),
    ]
    addShadowMesh(ankle, createTaperedTubeGeometry(clawPts, 0.0038, 0.0012, 4, 6, 0.8), opts.clawMat)
  }

  // Optional webbing membrane between toes so duck/goose assets reuse this builder directly.
  if (opts.webbed) {
    const webShape = new THREE.Shape()
    webShape.moveTo(0, 0.006)
    webShape.lineTo(Math.sin(-0.44) * 0.052 * scale, Math.cos(-0.44) * 0.052 * scale)
    webShape.lineTo(0, 0.062 * scale)
    webShape.lineTo(Math.sin(0.44) * 0.052 * scale, Math.cos(0.44) * 0.052 * scale)
    webShape.closePath()
    const webGeo = new THREE.ShapeGeometry(webShape)
    webGeo.rotateX(Math.PI / 2)
    addShadowMesh(ankle, webGeo, opts.legMat, [0, -0.011, 0])
  }

  addShadowMesh(
    ankle,
    createTaperedTubeGeometry(
      [new THREE.Vector3(0, -0.003, -0.006), new THREE.Vector3(0, -0.010, -0.036 * scale)],
      0.0065,
      0.003,
      6,
      6,
      0.72,
    ),
    opts.legMat,
  )

  return { pivot, knee, ankle, side: opts.side }
}
