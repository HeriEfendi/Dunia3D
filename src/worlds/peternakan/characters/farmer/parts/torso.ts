import * as THREE from 'three'
import * as geometry from '../utils/geometry'
import type { LoftRing } from '../utils/geometry'
import type { FarmerMaterials } from '../types'

/** Anatomical torso cross-section profile (world coordinates relative to Farmer root). */
export const TORSO_PROFILE: LoftRing[] = [
  { y: 1.00, rx: 0.172, rzFront: 0.112, rzBack: 0.118, zc: -0.004 },
  { y: 1.08, rx: 0.168, rzFront: 0.116, rzBack: 0.110, zc: 0.002 },
  { y: 1.18, rx: 0.179, rzFront: 0.125, rzBack: 0.116, zc: 0.008 },
  { y: 1.29, rx: 0.194, rzFront: 0.132, rzBack: 0.122, zc: 0.010 },
  { y: 1.38, rx: 0.204, rzFront: 0.130, rzBack: 0.120, zc: 0.006 },
  { y: 1.44, rx: 0.198, rzFront: 0.118, rzBack: 0.110, zc: 0.002 },
  { y: 1.485, rx: 0.166, rzFront: 0.098, rzBack: 0.096, zc: -0.004 },
  { y: 1.525, rx: 0.082, rzFront: 0.068, rzBack: 0.070, zc: -0.006 },
  { y: 1.55, rx: 0.058, rzFront: 0.054, rzBack: 0.056, zc: -0.006 },
]

/** Pelvis / denim seat profile blending smoothly from waist into the thighs (no front bulge). */
const PELVIS_PROFILE: LoftRing[] = [
  { y: 0.85, rx: 0.156, rzFront: 0.092, rzBack: 0.104, zc: -0.006 },
  { y: 0.895, rx: 0.174, rzFront: 0.106, rzBack: 0.122, zc: -0.008 },
  { y: 0.955, rx: 0.179, rzFront: 0.114, rzBack: 0.127, zc: -0.007 },
  { y: 1.02, rx: 0.175, rzFront: 0.117, rzBack: 0.119, zc: -0.003 },
  { y: 1.075, rx: 0.173, rzFront: 0.120, rzBack: 0.116, zc: 0.001 },
]

function sampleTorsoNormal(ring: LoftRing, angle: number): THREE.Vector3 {
  const sx = Math.sin(angle)
  const cz = Math.cos(angle)
  const rz = cz >= 0 ? ring.rzFront : (ring.rzBack ?? ring.rzFront)
  return new THREE.Vector3(sx / Math.max(0.01, ring.rx), 0, cz / Math.max(0.01, rz)).normalize()
}

function buildStrapPointsAndNormals(side: number, widthOffset: number): { points: THREE.Vector3[]; normals: THREE.Vector3[] } {
  const points: THREE.Vector3[] = []
  const normals: THREE.Vector3[] = []
  const offset = 0.005

  // Front climbing from top edge of bib up to upper chest.
  const frontHeights = [1.335, 1.365, 1.395, 1.425, 1.455]
  for (const y of frontHeights) {
    const ring = geometry.sampleLoftProfile(TORSO_PROFILE, y)
    const sinA = THREE.MathUtils.clamp((side * widthOffset) / ring.rx, -0.78, 0.78)
    const angle = Math.asin(sinA)
    points.push(geometry.sampleLoftRing(ring, angle, offset))
    normals.push(sampleTorsoNormal(ring, angle))
  }

  // Smooth contour directly over the top of the shoulder slope.
  const shoulderRing: Array<[number, number, THREE.Vector3]> = [
    [1.482, 0.078, new THREE.Vector3(side * 0.18, 0.72, 0.67)],
    [1.498, 0.036, new THREE.Vector3(side * 0.22, 0.94, 0.24)],
    [1.496, -0.018, new THREE.Vector3(side * 0.22, 0.96, -0.18)],
    [1.474, -0.072, new THREE.Vector3(side * 0.18, 0.70, -0.69)],
  ]
  for (const [y, z, n] of shoulderRing) {
    const x = side * (widthOffset * 0.96)
    points.push(new THREE.Vector3(x, y, z))
    normals.push(n.clone().normalize())
  }

  // Back descending smoothly down to the denim waistband.
  const backHeights = [1.44, 1.39, 1.32, 1.24, 1.16, 1.07]
  for (const y of backHeights) {
    const ring = geometry.sampleLoftProfile(TORSO_PROFILE, y)
    const targetX = side * THREE.MathUtils.lerp(0.058, widthOffset * 0.92, (y - 1.07) / (1.44 - 1.07))
    const sinA = THREE.MathUtils.clamp(targetX / ring.rx, -0.78, 0.78)
    const angle = Math.PI - Math.asin(sinA)
    points.push(geometry.sampleLoftRing(ring, angle, offset))
    normals.push(sampleTorsoNormal(ring, angle))
  }

  return { points, normals }
}

export function buildTorso(parent: THREE.Group, mats: FarmerMaterials): THREE.Group {
  const torso = new THREE.Group()
  torso.name = 'FarmerTorso'
  parent.add(torso)
  const { denim, shirt, hatBand, stitch, metal } = mats

  // Pelvis / denim seat blending cleanly into hips and lower torso.
  geometry.addMesh(
    torso,
    geometry.createLoftGeometry(PELVIS_PROFILE, 36, true, true, 0.75),
    denim,
    new THREE.Vector3(),
  )

  // Contoured plaid shirt torso (elliptical cross-section, subtle chest/back curve).
  geometry.addMesh(
    torso,
    geometry.createLoftGeometry(TORSO_PROFILE, 40, true, true, 1.15),
    shirt,
    new THREE.Vector3(),
  )

  // Shirt collar contoured snugly to the slimmer neck base.
  const collar = geometry.addMesh(
    torso,
    new THREE.TorusGeometry(0.057, 0.013, 10, 32),
    shirt,
    new THREE.Vector3(0, 1.542, -0.006),
    new THREE.Vector3(1.06, 1.0, 1.02),
  )
  collar.rotation.x = Math.PI / 2

  const scarf = geometry.addMesh(
    torso,
    new THREE.TorusGeometry(0.056, 0.010, 8, 32),
    hatBand,
    new THREE.Vector3(0, 1.526, -0.004),
    new THREE.Vector3(1.08, 1.0, 1.04),
  )
  scarf.rotation.x = Math.PI / 2

  // Body-hugging denim overall bib sampled directly from the torso loft surface.
  const bibHalfAngle = (v: number) => THREE.MathUtils.lerp(0.84, 0.61, v * v * 0.85 + 0.15 * v)
  geometry.addMesh(
    torso,
    geometry.createSurfacePatchGeometry(TORSO_PROFILE, 1.055, 1.355, bibHalfAngle, 0.003, 0.011, 0, 14, 22),
    denim,
    new THREE.Vector3(),
  )

  // Curved back overall panel connecting the rear straps cleanly to the waistband.
  geometry.addMesh(
    torso,
    geometry.createSurfacePatchGeometry(TORSO_PROFILE, 1.055, 1.215, 0.78, 0.003, 0.010, Math.PI, 8, 16),
    denim,
    new THREE.Vector3(),
  )

  // Curved chest pocket flush against the bib.
  geometry.addMesh(
    torso,
    geometry.createSurfacePatchGeometry(TORSO_PROFILE, 1.195, 1.305, 0.36, 0.013, 0.006, 0, 8, 12),
    denim,
    new THREE.Vector3(),
  )

  // Subtle pocket top stitch line hugging the pocket surface.
  const pocketStitchPts: Array<[number, number, number]> = []
  for (let i = -4; i <= 4; i++) {
    const u = i / 4
    const p = geometry.sampleLoftRing(geometry.sampleLoftProfile(TORSO_PROFILE, 1.298), u * 0.33, 0.020)
    pocketStitchPts.push([p.x, p.y, p.z])
  }
  geometry.addTube(torso, pocketStitchPts, 0.0014, stitch, 16)

  // Side hip waistband trim & top stitching so waist transition reads cleanly.
  const waistPts: Array<[number, number, number]> = []
  const waistCount = 32
  for (let i = 0; i <= waistCount; i++) {
    const angle = (i / waistCount) * Math.PI * 2
    const p = geometry.sampleLoftRing(geometry.sampleLoftProfile(PELVIS_PROFILE, 1.062), angle, 0.003)
    waistPts.push([p.x, p.y, p.z])
  }
  geometry.addTube(torso, waistPts, 0.0022, stitch, 36)

  // Flat woven denim shoulder straps hugging the chest, shoulder ridge, and back.
  for (const side of [-1, 1]) {
    const { points, normals } = buildStrapPointsAndNormals(side, 0.106)
    geometry.addMesh(
      torso,
      geometry.createRibbonStrapGeometry(points, normals, 0.044, 0.009),
      denim,
      new THREE.Vector3(),
    )

    // Brass button & clasp seated flush on the upper corner of the bib.
    const btnRing = geometry.sampleLoftProfile(TORSO_PROFILE, 1.335)
    const btnAngle = Math.asin(THREE.MathUtils.clamp((side * 0.104) / btnRing.rx, -0.78, 0.78))
    const btnPos = geometry.sampleLoftRing(btnRing, btnAngle, 0.017)
    const btnNormal = sampleTorsoNormal(btnRing, btnAngle)
    const button = geometry.addSphere(torso, metal, [btnPos.x, btnPos.y, btnPos.z], [0.012, 0.012, 0.005], 12, 8)
    button.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), btnNormal)

    const rivetPos = btnPos.clone().addScaledVector(btnNormal, 0.004)
    const rivet = geometry.addSphere(torso, metal, [rivetPos.x, rivetPos.y, rivetPos.z], [0.0045, 0.0045, 0.0025], 8, 6)
    rivet.quaternion.copy(button.quaternion)

    // Back trouser pockets flush against the seat.
    geometry.addMesh(
      torso,
      geometry.createSurfacePatchGeometry(PELVIS_PROFILE, 0.895, 1.01, 0.24, 0.003, 0.005, Math.PI + side * 0.42, 6, 8),
      denim,
      new THREE.Vector3(),
    )

    // Hip side buttons where bib meets waist.
    const hipRing = geometry.sampleLoftProfile(PELVIS_PROFILE, 1.055)
    const hipPos = geometry.sampleLoftRing(hipRing, side * Math.PI * 0.52, 0.006)
    geometry.addSphere(torso, metal, [hipPos.x, hipPos.y, hipPos.z], [0.005, 0.009, 0.009], 10, 8)
  }

  return torso
}
