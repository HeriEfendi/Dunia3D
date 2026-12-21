import * as THREE from 'three'
import { mat } from '../shared'
import {
  addShadowMesh,
  createSpineLoftGeometry,
  createTaperedTubeGeometry,
  createVerticalLoftGeometry,
  ell,
  interpolateSpineRings,
  type SpineRing,
  type VerticalRing,
} from './geometry'

/**
 * Detailed stylized-realistic chicken. Forward is +Z; preserves the 3 feather palettes,
 * `createChicken(variant)` API, and `{ legs, head }` animation handles.
 */
export function createChicken(variant = 0): THREE.Group {
  const requested = Number.isFinite(variant) ? Math.trunc(variant) : 0
  const paletteIndex = ((requested % 3) + 3) % 3
  const palette = [
    [0xf4f0e8, 0xd8cfbe, 0x202d1d], // White Leghorn / dark iridescent tail
    [0xaa5824, 0x7b3a12, 0x3b1f10], // Rhode Island Red / chestnut tail
    [0x545454, 0xdcdcdc, 0x262626], // Barred/grey / charcoal tail
  ][paletteIndex]!

  const g = new THREE.Group()
  g.name = `Chicken_${paletteIndex + 1}`

  const feather = mat(palette[0]!, 0.90)
  const featherShade = mat(palette[1]!, 0.93)
  const tailMat = mat(palette[2]!, 0.68)
  const orange = mat(0xe69f22, 0.58)
  const clawMat = mat(0x52463a, 0.72)
  const red = mat(0xc4282b, 0.55)
  const eyeIris = mat(0x9a4b1e, 0.35)
  const black = mat(0x141210, 0.25)
  const highlight = new THREE.MeshBasicMaterial({ color: 0xffffff })

  // Continuous sculpted avian body: rump -> rounded belly & breast -> curved upright neck.
  const bodyKeys: SpineRing[] = [
    { y: 0.49, z: -0.26, rx: 0.032, ryTop: 0.036, ryBot: 0.030, pitch: -0.28 },
    { y: 0.44, z: -0.20, rx: 0.115, ryTop: 0.108, ryBot: 0.108, pitch: -0.18 },
    { y: 0.40, z: -0.08, rx: 0.168, ryTop: 0.145, ryBot: 0.162, pitch: -0.08 },
    { y: 0.39, z: 0.05, rx: 0.172, ryTop: 0.152, ryBot: 0.168, pitch: 0.02 },
    { y: 0.43, z: 0.16, rx: 0.142, ryTop: 0.142, ryBot: 0.150, pitch: -0.26 },
    { y: 0.52, z: 0.22, rx: 0.088, ryTop: 0.095, ryBot: 0.098, pitch: -0.62 },
    { y: 0.61, z: 0.23, rx: 0.058, ryTop: 0.064, ryBot: 0.066, pitch: -0.92 },
    { y: 0.67, z: 0.235, rx: 0.048, ryTop: 0.052, ryBot: 0.052, pitch: -1.10 },
  ]
  addShadowMesh(g, createSpineLoftGeometry(interpolateSpineRings(bodyKeys, 4), 28, true, true, 1, 1), feather)

  // Folded contoured wings hugging both flanks closely.
  for (const side of [-1, 1]) {
    const wing = new THREE.Group()
    wing.position.set(side * 0.152, 0.425, 0.02)
    wing.rotation.y = side * 0.14
    wing.rotation.z = side * -0.12
    wing.rotation.x = -0.12
    g.add(wing)

    const wingKeys: SpineRing[] = [
      { y: -0.04, z: -0.18, rx: 0.012, ryTop: 0.026, ryBot: 0.018 },
      { y: -0.01, z: -0.09, rx: 0.030, ryTop: 0.072, ryBot: 0.060 },
      { y: 0.01, z: 0.02, rx: 0.036, ryTop: 0.095, ryBot: 0.082 },
      { y: 0.01, z: 0.10, rx: 0.024, ryTop: 0.068, ryBot: 0.058 },
      { y: 0.00, z: 0.14, rx: 0.010, ryTop: 0.032, ryBot: 0.024 },
    ]
    addShadowMesh(wing, createSpineLoftGeometry(interpolateSpineRings(wingKeys, 3), 16, true, true, 0.5, 0.5), featherShade)

    // Secondary feather ridge along bottom trailing edge.
    const tipPts = [
      new THREE.Vector3(side * 0.018, -0.045, 0.06),
      new THREE.Vector3(side * 0.022, -0.052, -0.05),
      new THREE.Vector3(side * 0.010, -0.032, -0.19),
    ]
    addShadowMesh(wing, createTaperedTubeGeometry(tipPts, 0.022, 0.008, 12, 8, 0.45), feather)
  }

  // Fanned arching tail feathers rising smoothly from the rump.
  const tailSpecs = [
    { x: 0.0, h: 0.24, back: -0.34, r: 0.032 },
    { x: -0.035, h: 0.21, back: -0.32, r: 0.028 },
    { x: 0.035, h: 0.21, back: -0.32, r: 0.028 },
    { x: -0.062, h: 0.165, back: -0.29, r: 0.024 },
    { x: 0.062, h: 0.165, back: -0.29, r: 0.024 },
  ]
  for (const t of tailSpecs) {
    const pts = [
      new THREE.Vector3(t.x * 0.4, 0.465, -0.21),
      new THREE.Vector3(t.x * 0.85, 0.49 + t.h * 0.55, -0.275),
      new THREE.Vector3(t.x * 1.15, 0.47 + t.h, t.back),
    ]
    addShadowMesh(g, createTaperedTubeGeometry(pts, t.r, 0.008, 14, 8, 0.36), tailMat)
  }

  // Head group pivot at neck top; AnimalSystem adds +0.3..+0.65 rad pitch around X.
  const head = new THREE.Group()
  head.name = 'ChickenHead'
  head.position.set(0, 0.655, 0.235)
  g.add(head)

  // Sculpted head pitched slightly upward in rest pose so AnimalSystem's +0.3 rad looks level & alert.
  const skull = new THREE.Group()
  skull.rotation.x = -0.26
  head.add(skull)

  const headKeys: SpineRing[] = [
    { y: 0.00, z: -0.045, rx: 0.038, ryTop: 0.040, ryBot: 0.038 },
    { y: 0.035, z: -0.005, rx: 0.056, ryTop: 0.058, ryBot: 0.052 },
    { y: 0.045, z: 0.040, rx: 0.052, ryTop: 0.052, ryBot: 0.046 },
    { y: 0.035, z: 0.072, rx: 0.028, ryTop: 0.028, ryBot: 0.025 },
  ]
  addShadowMesh(skull, createSpineLoftGeometry(interpolateSpineRings(headKeys, 3), 22, true, true, 0.6, 0.5), feather)

  // Curved upper & lower beak pointing cleanly forward (+Z).
  addShadowMesh(
    skull,
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(0, 0.036, 0.064),
        new THREE.Vector3(0, 0.034, 0.098),
        new THREE.Vector3(0, 0.024, 0.128),
      ],
      0.019,
      0.003,
      10,
      10,
      0.72,
    ),
    orange,
  )
  addShadowMesh(
    skull,
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(0, 0.024, 0.062),
        new THREE.Vector3(0, 0.020, 0.092),
        new THREE.Vector3(0, 0.016, 0.114),
      ],
      0.014,
      0.003,
      8,
      8,
      0.62,
    ),
    orange,
  )

  // Scalloped red comb along top of crown.
  const combSpecs: Array<[number, number, number, number]> = [
    [0.098, -0.004, 0.022, 0.019],
    [0.106, 0.018, 0.026, 0.020],
    [0.102, 0.040, 0.025, 0.018],
    [0.088, 0.058, 0.018, 0.014],
  ]
  for (const [cy, cz, ry, rz] of combSpecs) {
    ell(skull, red, [0.011, ry, rz], [0, cy, cz], 12)
  }

  // Soft paired red wattles beneath chin.
  for (const side of [-1, 1]) {
    const wattle = ell(skull, red, [0.009, 0.024, 0.014], [side * 0.012, -0.002, 0.064], 12)
    wattle.rotation.x = 0.15

    // Bright alert eyes recessed gently along sides of head.
    const eye = new THREE.Group()
    eye.position.set(side * 0.044, 0.054, 0.036)
    eye.rotation.y = side * 0.95
    skull.add(eye)
    ell(eye, eyeIris, [0.012, 0.012, 0.006], [0, 0, 0], 10)
    ell(eye, black, [0.007, 0.007, 0.004], [0, 0, 0.004], 10)
    ell(eye, highlight, [0.0025, 0.0025, 0.002], [side * 0.002, 0.003, 0.007], 8)
  }

  // Articulated chicken legs: feathered thigh fluff -> tapering shank -> grounded toes (y = 0.000).
  const legs: Array<{ pivot: THREE.Group; side: number; knee: THREE.Group; ankle: THREE.Group }> = []
  for (const side of [1, -1]) {
    const pivot = new THREE.Group()
    pivot.name = side > 0 ? 'LeftChickenLeg' : 'RightChickenLeg'
    pivot.position.set(side * 0.078, 0.315, -0.005)
    g.add(pivot)

    // Feathered drumstick tapering smoothly down toward hock joint.
    const thighRings: VerticalRing[] = [
      { y: -0.155, rx: 0.017, rzFront: 0.018, rzBack: 0.018 },
      { y: -0.115, rx: 0.032, rzFront: 0.034, rzBack: 0.034 },
      { y: -0.045, rx: 0.052, rzFront: 0.058, rzBack: 0.056 },
      { y: 0.035, rx: 0.058, rzFront: 0.064, rzBack: 0.060 },
      { y: 0.085, rx: 0.048, rzFront: 0.052, rzBack: 0.050 },
    ]
    addShadowMesh(pivot, createVerticalLoftGeometry(thighRings, 14, true, true, 0.4), feather)

    const knee = new THREE.Group()
    knee.name = 'ChickenKnee'
    knee.position.set(0, -0.155, 0)
    pivot.add(knee)

    // Smooth scaly lower leg shank from hock down to ankle (world y = 0.315 - 0.155 - 0.145 = 0.015).
    const shankRings: VerticalRing[] = [
      { y: -0.145, rx: 0.011, rzFront: 0.013, rzBack: 0.013 },
      { y: -0.075, rx: 0.012, rzFront: 0.013, rzBack: 0.013 },
      { y: 0.005, rx: 0.016, rzFront: 0.017, rzBack: 0.017 },
    ]
    addShadowMesh(knee, createVerticalLoftGeometry(shankRings, 10, true, true, 0.5), orange)

    const ankle = new THREE.Group()
    ankle.name = 'ChickenAnkle'
    ankle.position.set(0, -0.145, 0)
    knee.add(ankle)

    // Ankle pad resting near y = 0.015 so tapered toes sit flat on ground (y = 0.000).
    ell(ankle, orange, [0.016, 0.014, 0.018], [0, -0.002, 0.002], 10)

    const toeSpecs = [
      { angle: -0.44, len: 0.056 },
      { angle: 0.0, len: 0.068 },
      { angle: 0.44, len: 0.056 },
    ]
    for (const toe of toeSpecs) {
      const tx = Math.sin(toe.angle)
      const tz = Math.cos(toe.angle)
      const pts = [
        new THREE.Vector3(tx * 0.008, -0.004, tz * 0.008),
        new THREE.Vector3(tx * toe.len * 0.55, -0.008, tz * toe.len * 0.55),
        new THREE.Vector3(tx * toe.len, -0.010, tz * toe.len),
      ]
      addShadowMesh(ankle, createTaperedTubeGeometry(pts, 0.0075, 0.0042, 8, 8, 0.72), orange)
      const clawPts = [
        new THREE.Vector3(tx * toe.len, -0.010, tz * toe.len),
        new THREE.Vector3(tx * (toe.len + 0.014), -0.013, tz * (toe.len + 0.014)),
      ]
      addShadowMesh(ankle, createTaperedTubeGeometry(clawPts, 0.0038, 0.0012, 4, 6, 0.8), clawMat)
    }
    // Rear hallux toe for realistic footing.
    addShadowMesh(
      ankle,
      createTaperedTubeGeometry(
        [new THREE.Vector3(0, -0.003, -0.006), new THREE.Vector3(0, -0.010, -0.036)],
        0.0065,
        0.003,
        6,
        6,
        0.72,
      ),
      orange,
    )

    legs.push({ pivot, knee, ankle, side })
  }

  g.userData.animation = { legs, head }
  g.userData.assetId = `animal.chicken.v${paletteIndex + 1}`
  return g
}
