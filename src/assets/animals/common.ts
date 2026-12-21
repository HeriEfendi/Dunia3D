import * as THREE from 'three'
import {
  addShadowMesh,
  createLoftGeometry,
  createTaperedTubeGeometry,
  ell,
  type LoftRing,
  type Vec3,
} from '../core/geometry'

export interface AnimalEyeOptions {
  position: Vec3
  yaw: number
  socketMat: THREE.Material
  scleraMat?: THREE.Material
  irisMat: THREE.Material
  pupilMat: THREE.Material
  highlightMat: THREE.Material
  browMat?: THREE.Material
  side: number
  scale?: number
  horizontalPupil?: boolean
}

/** Shared stylized eye assembly (reusable across cattle, sheep, goats, horses, birds). */
export function addAnimalEye(parent: THREE.Object3D, opts: AnimalEyeOptions): THREE.Group {
  const s = opts.scale ?? 1
  const eye = new THREE.Group()
  eye.position.set(...opts.position)
  eye.rotation.y = opts.yaw
  parent.add(eye)

  ell(eye, opts.socketMat, [0.048 * s, 0.045 * s, 0.022 * s], [0, 0, 0], 16)
  let z = 0.012 * s
  if (opts.scleraMat) {
    ell(eye, opts.scleraMat, [0.036 * s, 0.035 * s, 0.018 * s], [0, 0, 0.016 * s], 16)
    z = 0.028 * s
  }
  ell(eye, opts.irisMat, [0.021 * s, 0.024 * s, 0.013 * s], [0, -0.001 * s, z], 14)
  if (opts.horizontalPupil) {
    ell(eye, opts.pupilMat, [0.014 * s, 0.006 * s, 0.008 * s], [0, 0, z + 0.009 * s], 10)
  } else {
    ell(eye, opts.pupilMat, [0.011 * s, 0.016 * s, 0.008 * s], [0, -0.001 * s, z + 0.008 * s], 12)
  }
  ell(eye, opts.highlightMat, [0.006 * s, 0.007 * s, 0.005 * s], [opts.side * 0.005 * s, 0.008 * s, z + 0.013 * s], 10)
  if (opts.browMat) {
    const brow = ell(eye, opts.browMat, [0.052 * s, 0.017 * s, 0.022 * s], [0, 0.038 * s, 0.012 * s], 14)
    brow.rotation.z = opts.side * -0.12
  }
  return eye
}

export interface TaperedEarOptions {
  position: Vec3
  rotationZ: number
  rotationY: number
  length: number
  width: number
  thickness: number
  outerMat: THREE.Material
  innerMat: THREE.Material
}

/** Shared tapered ear with recessed inner surface (cow, sheep, goat, dog, rabbit). */
export function addTaperedEar(parent: THREE.Object3D, side: number, opts: TaperedEarOptions): THREE.Group {
  const ear = new THREE.Group()
  ear.position.set(...opts.position)
  ear.rotation.z = opts.rotationZ
  ear.rotation.y = opts.rotationY
  parent.add(ear)

  const geo = createLoftGeometry(
    [
      { y: 0.0, rx: opts.width * 0.68, rzFront: opts.thickness * 0.85, rzBack: opts.thickness * 0.92 },
      { y: opts.length * 0.40, rx: opts.width, rzFront: opts.thickness, rzBack: opts.thickness * 1.05 },
      { y: opts.length * 0.76, rx: opts.width * 0.88, rzFront: opts.thickness * 0.74, rzBack: opts.thickness * 0.80 },
      { y: opts.length, rx: opts.width * 0.32, rzFront: opts.thickness * 0.40, rzBack: opts.thickness * 0.46 },
    ],
    16,
    true,
    true,
    0.4,
    0.5,
  )
  geo.rotateZ(side * -Math.PI * 0.5)
  addShadowMesh(ear, geo, opts.outerMat)

  const inner = ell(
    ear,
    opts.innerMat,
    [opts.length * 0.40, opts.thickness * 0.55, opts.width * 0.58],
    [side * opts.length * 0.52, -opts.thickness * 0.20, opts.thickness * 0.60],
    14,
  )
  inner.rotation.x = 0.22
  return ear
}

export interface ClovenFootOptions {
  hoofMat: THREE.Material
  pasternMat: THREE.Material
  pasternRings: LoftRing[]
  toeHeight: number
  toeYBottom: number
  toeSpreadX: number
  toeRadiusX: number
  toeRadiusFront: number
  toeRadiusBack: number
  toeZCenter: number
  dewclaws?: boolean
}

/** Shared cloven hoof assembly grounded cleanly at `toeYBottom`. */
export function addClovenFoot(parent: THREE.Object3D, opts: ClovenFootOptions): void {
  addShadowMesh(parent, createLoftGeometry(opts.pasternRings, 16, true, true, 0.4, 0.5), opts.pasternMat)
  for (const side of [-1, 1]) {
    const toeRings: LoftRing[] = [
      { y: opts.toeYBottom, rx: opts.toeRadiusX, rzFront: opts.toeRadiusFront, rzBack: opts.toeRadiusBack, xc: side * opts.toeSpreadX, zc: opts.toeZCenter },
      { y: opts.toeYBottom + opts.toeHeight * 0.40, rx: opts.toeRadiusX * 0.95, rzFront: opts.toeRadiusFront * 0.88, rzBack: opts.toeRadiusBack * 0.96, xc: side * opts.toeSpreadX * 0.97, zc: opts.toeZCenter * 0.77 },
      { y: opts.toeYBottom + opts.toeHeight, rx: opts.toeRadiusX * 0.86, rzFront: opts.toeRadiusFront * 0.70, rzBack: opts.toeRadiusBack * 0.90, xc: side * opts.toeSpreadX * 0.89, zc: opts.toeZCenter * 0.54 },
    ]
    addShadowMesh(parent, createLoftGeometry(toeRings, 12, true, true, 0.3, 0.5), opts.hoofMat)
  }
  if (opts.dewclaws) {
    for (const side of [-1, 1]) {
      const dew = ell(parent, opts.hoofMat, [0.014, 0.024, 0.017], [side * 0.032, opts.toeYBottom + opts.toeHeight + 0.065, -0.044], 10)
      dew.rotation.x = 0.25
    }
  }
}

export interface QuadrupedLegResult {
  pivot: THREE.Group
  knee: THREE.Group
  ankle?: THREE.Group
  side: number
}

export interface QuadrupedLegOptions {
  name: string
  pivotPos: Vec3
  side: number
  upperRings: LoftRing[]
  upperMat: THREE.Material
  cuffRings?: LoftRing[]
  cuffMat?: THREE.Material
  kneeOffset: Vec3
  kneeName: string
  lowerRings: LoftRing[]
  lowerMat: THREE.Material
  ankleOffset?: Vec3
  ankleName?: string
  foot: ClovenFootOptions
}

/** Shared articulated quadruped leg builder (reused by cow, sheep, and future goat/deer/pig). */
export function buildQuadrupedLeg(parent: THREE.Object3D, opts: QuadrupedLegOptions): QuadrupedLegResult {
  const pivot = new THREE.Group()
  pivot.name = opts.name
  pivot.position.set(...opts.pivotPos)
  parent.add(pivot)

  if (opts.cuffRings && opts.cuffMat) {
    addShadowMesh(pivot, createLoftGeometry(opts.cuffRings, 18, true, true, 0.5, 0.5), opts.cuffMat)
  }
  addShadowMesh(pivot, createLoftGeometry(opts.upperRings, 24, true, true, 0.7, 0.5), opts.upperMat)

  const knee = new THREE.Group()
  knee.name = opts.kneeName
  knee.position.set(...opts.kneeOffset)
  pivot.add(knee)

  addShadowMesh(knee, createLoftGeometry(opts.lowerRings, 20, true, true, 0.55, 0.5), opts.lowerMat)

  let ankle: THREE.Group | undefined
  let footParent: THREE.Object3D = knee
  if (opts.ankleOffset) {
    ankle = new THREE.Group()
    ankle.name = opts.ankleName ?? 'Ankle'
    ankle.position.set(...opts.ankleOffset)
    knee.add(ankle)
    footParent = ankle
  }
  addClovenFoot(footParent, opts.foot)

  return { pivot, knee, ankle, side: opts.side }
}

export interface CurvedTailOptions {
  name: string
  pivotPos: Vec3
  points: THREE.Vector3[]
  radiusStart: number
  radiusEnd: number
  stemMat: THREE.Material
  tuftRings?: LoftRing[]
  tuftMat?: THREE.Material
  tuftOffset?: Vec3
  flattenY?: number
}

/** Shared tapered curved tail with optional brush switch tuft attached to the same swing pivot. */
export function addCurvedTail(parent: THREE.Object3D, opts: CurvedTailOptions): THREE.Group {
  const tail = new THREE.Group()
  tail.name = opts.name
  tail.position.set(...opts.pivotPos)
  parent.add(tail)
  addShadowMesh(
    tail,
    createTaperedTubeGeometry(opts.points, opts.radiusStart, opts.radiusEnd, 16, 12, opts.flattenY ?? 1, 0.6),
    opts.stemMat,
  )
  if (opts.tuftRings && opts.tuftMat) {
    const tuft = addShadowMesh(tail, createLoftGeometry(opts.tuftRings, 16, true, true, 0.4, 0.5), opts.tuftMat)
    if (opts.tuftOffset) tuft.position.set(...opts.tuftOffset)
  }
  return tail
}
