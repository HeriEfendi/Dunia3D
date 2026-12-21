import * as THREE from 'three'
import * as geometry from '../utils/geometry'
import type { FarmerMaterials, FarmerLimb } from '../types'

/** Build contoured denim legs and structured work boots with sole grounded at y = 0. */
export function buildLegs(parent: THREE.Group, mats: FarmerMaterials): FarmerLimb[] {
  const { denim, leather, sole, dark, stitch } = mats
  const legs: FarmerLimb[] = []

  for (const side of [-1, 1]) {
    const hip = new THREE.Group()
    hip.position.set(side * 0.094, 0.895, -0.004)
    parent.add(hip)

    // Upper thigh: oval cross-section tapering smoothly into the knee without hip pinch.
    const thighRings: geometry.LoftRing[] = [
      { y: -0.415, rx: 0.068, rzFront: 0.070, rzBack: 0.070 },
      { y: -0.35, rx: 0.072, rzFront: 0.076, rzBack: 0.076 },
      { y: -0.22, rx: 0.082, rzFront: 0.090, rzBack: 0.090 },
      { y: -0.09, rx: 0.091, rzFront: 0.098, rzBack: 0.104, zc: -0.004 },
      { y: -0.01, rx: 0.094, rzFront: 0.100, rzBack: 0.108, zc: -0.005 },
      { y: 0.055, rx: 0.088, rzFront: 0.094, rzBack: 0.102, zc: -0.004 },
    ]
    geometry.addMesh(hip, geometry.createLoftGeometry(thighRings, 28, true, true, 0.85), denim, new THREE.Vector3())
    geometry.addTube(
      hip,
      [
        [side * 0.068, -0.38, 0.008],
        [side * 0.080, -0.22, 0.012],
        [side * 0.092, -0.05, 0.008],
      ],
      0.002,
      stitch,
      20,
    )

    const knee = new THREE.Group()
    knee.name = side < 0 ? 'LeftKnee' : 'RightKnee'
    knee.position.set(0, -0.405, 0)
    hip.add(knee)

    // Smooth knee cap sphere hidden seamlessly at joint pivot.
    geometry.addSphere(knee, denim, [0, 0, 0.002], [0.067, 0.058, 0.069], 18, 12)

    // Lower trouser leg with natural calf curve and turned denim hem cuff.
    const calfRings: geometry.LoftRing[] = [
      { y: -0.365, rx: 0.065, rzFront: 0.067, rzBack: 0.068 },
      { y: -0.345, rx: 0.072, rzFront: 0.074, rzBack: 0.075 }, // rolled cuff lip
      { y: -0.312, rx: 0.071, rzFront: 0.073, rzBack: 0.074 },
      { y: -0.295, rx: 0.065, rzFront: 0.067, rzBack: 0.069 },
      { y: -0.19, rx: 0.069, rzFront: 0.070, rzBack: 0.079, zc: -0.006 }, // calf swell
      { y: -0.08, rx: 0.069, rzFront: 0.070, rzBack: 0.075, zc: -0.003 },
      { y: 0.015, rx: 0.067, rzFront: 0.068, rzBack: 0.068 },
    ]
    geometry.addMesh(knee, geometry.createLoftGeometry(calfRings, 26, true, true, 0.8), denim, new THREE.Vector3())
    geometry.addTube(
      knee,
      [
        [side * 0.064, -0.30, 0.008],
        [side * 0.069, -0.18, 0.006],
        [side * 0.067, -0.04, 0.008],
      ],
      0.0018,
      stitch,
      18,
    )

    // Ankle pivot sits at world y = 0.895 - 0.405 - 0.365 = 0.125; boot sole bottom reaches y = -0.125 (world y = 0).
    const ankle = new THREE.Group()
    ankle.name = side < 0 ? 'LeftAnkle' : 'RightAnkle'
    ankle.position.set(0, -0.365, 0)
    knee.add(ankle)

    // Boot shaft tucked up inside trouser cuff.
    const shaftRings: geometry.LoftRing[] = [
      { y: -0.085, rx: 0.056, rzFront: 0.068, rzBack: 0.064, zc: 0.004 },
      { y: -0.03, rx: 0.055, rzFront: 0.060, rzBack: 0.059 },
      { y: 0.045, rx: 0.056, rzFront: 0.057, rzBack: 0.056 },
    ]
    geometry.addMesh(ankle, geometry.createLoftGeometry(shaftRings, 22, true, true, 1), leather, new THREE.Vector3())

    // Structured boot body: sculpted rounded vamp + heel counter + toe box.
    const footShape = new THREE.Shape()
    footShape.moveTo(-0.046, -0.060)
    footShape.quadraticCurveTo(-0.054, 0.025, -0.052, 0.115)
    footShape.quadraticCurveTo(-0.048, 0.188, 0, 0.194)
    footShape.quadraticCurveTo(0.048, 0.188, 0.052, 0.115)
    footShape.quadraticCurveTo(0.054, 0.025, 0.046, -0.060)
    footShape.quadraticCurveTo(0, -0.072, -0.046, -0.060)

    const soleGeo = new THREE.ExtrudeGeometry(footShape, {
      depth: 0.020,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.004,
      bevelThickness: 0.003,
      curveSegments: 14,
    })
    soleGeo.rotateX(Math.PI / 2)
    soleGeo.computeVertexNormals()
    // Bottom of sole sits at local y = -0.125 (world y = 0.0).
    geometry.addMesh(ankle, soleGeo, sole, new THREE.Vector3(0, -0.102, -0.004))

    // Slight defined boot heel block.
    const heelGeo = new THREE.CylinderGeometry(0.046, 0.048, 0.026, 16)
    geometry.addMesh(ankle, heelGeo, sole, new THREE.Vector3(0, -0.112, -0.022), new THREE.Vector3(1.0, 1.0, 0.92))

    // Upper leather boot vamp.
    const vampGeo = new THREE.ExtrudeGeometry(footShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.008,
      bevelThickness: 0.012,
      curveSegments: 14,
    })
    vampGeo.rotateX(Math.PI / 2)
    vampGeo.computeVertexNormals()
    geometry.addMesh(ankle, vampGeo, leather, new THREE.Vector3(0, -0.058, -0.004), new THREE.Vector3(0.92, 1.0, 0.95))

    // Smooth rounded instep tongue/lacing area.
    geometry.addSphere(ankle, leather, [0, -0.052, 0.058], [0.046, 0.038, 0.088], 20, 14)

    // Simple dark lace bars along instep.
    for (let i = 0; i < 3; i++) {
      const z = 0.044 + i * 0.021
      const y = -0.018 - i * 0.010
      geometry.addTube(ankle, [[-0.028, y - 0.008, z], [0, y, z + 0.008], [0.028, y - 0.008, z]], 0.0022, dark, 8)
    }

    legs.push({ pivot: hip, knee, ankle, side })
  }

  return legs
}
