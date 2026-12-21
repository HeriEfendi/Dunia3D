import * as THREE from 'three'
import {
  addShadowMesh,
  createLoftGeometry,
  createSpineLoftGeometry,
  createTaperedTubeGeometry,
  ell,
  interpolateSpineRings,
  mat,
  seededNoise,
  type SpineRing,
} from '../../../assets/core'
import {
  addAnimalEye,
  addCurvedTail,
  addTaperedEar,
  buildQuadrupedLeg,
  type QuadrupedLegResult,
} from '../../../assets/animals'
import { furTexture } from '../textures'

const coats = [
  ['#f2eee6', '#1a1a1a'],
  ['#7b4a2b', '#efe8da'],
  ['#f2eee6', '#6b4025'],
  ['#5a3520', '#d8c8aa'],
] as const

function makeHideBumpTexture(seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to create cow hide bump texture')
  const image = ctx.createImageData(128, 128)
  const rand = seededNoise(seed)
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = 112 + Math.floor(rand() * 48)
    image.data[i] = image.data[i + 1] = image.data[i + 2] = noise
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

function createHorn(parent: THREE.Object3D, side: number, hornMat: THREE.Material, baseMat: THREE.Material): void {
  const points = [
    new THREE.Vector3(side * 0.125, 0.195, 0.045),
    new THREE.Vector3(side * 0.165, 0.255, 0.040),
    new THREE.Vector3(side * 0.210, 0.315, 0.010),
    new THREE.Vector3(side * 0.230, 0.365, -0.045),
  ]
  addShadowMesh(parent, createTaperedTubeGeometry(points, 0.028, 0.006, 18, 12, 1, 0.4), hornMat)
  ell(parent, baseMat, [0.032, 0.026, 0.032], [side * 0.128, 0.198, 0.045], 14)
}

/** Stylized-realistic cow composed from shared core lofts and animal part builders. Forward is +Z. */
export function createCow(variant = 0): THREE.Group {
  const requestedVariant = Number.isFinite(variant) ? Math.trunc(variant) : 0
  const coatIndex = ((requestedVariant % coats.length) + coats.length) % coats.length
  const [base, spots] = coats[coatIndex]!
  const seed = 71 + coatIndex * 97

  const group = new THREE.Group()
  group.name = `Cow_${coatIndex + 1}`

  const hide = new THREE.MeshStandardMaterial({
    map: furTexture(base, spots, [9, 6, 8, 4][coatIndex]!, seed),
    bumpMap: makeHideBumpTexture(seed),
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
  const highlight = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, emissive: 0x222222 })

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
  addShadowMesh(group, createSpineLoftGeometry(interpolateSpineRings(bodyKeys, 4), 40, true, true, 1, 1.35), hide)

  const dewlapKeys: SpineRing[] = [
    { y: 0.98, z: 0.58, rx: 0.08, ryTop: 0.06, ryBot: 0.08 },
    { y: 1.04, z: 0.72, rx: 0.075, ryTop: 0.09, ryBot: 0.11, pitch: -0.35 },
    { y: 1.18, z: 0.88, rx: 0.065, ryTop: 0.09, ryBot: 0.09, pitch: -0.45 },
    { y: 1.32, z: 1.00, rx: 0.045, ryTop: 0.05, ryBot: 0.05, pitch: -0.45 },
  ]
  addShadowMesh(group, createSpineLoftGeometry(interpolateSpineRings(dewlapKeys, 4), 16, true, true, 0.4, 0.5), hide)

  const head = new THREE.Group()
  head.name = 'CowHead'
  head.position.set(0, 1.55, 1.035)
  head.rotation.x = 0.22
  group.add(head)

  const headKeys: SpineRing[] = [
    { y: 0.04, z: -0.05, rx: 0.06, ryTop: 0.06, ryBot: 0.06 },
    { y: 0.05, z: 0.04, rx: 0.18, ryTop: 0.19, ryBot: 0.18, squareTop: 0.22 },
    { y: 0.04, z: 0.18, rx: 0.19, ryTop: 0.18, ryBot: 0.17, squareTop: 0.18 },
    { y: -0.02, z: 0.34, rx: 0.145, ryTop: 0.13, ryBot: 0.135, pitch: 0.16, squareTop: 0.15 },
    { y: -0.07, z: 0.48, rx: 0.135, ryTop: 0.11, ryBot: 0.105, pitch: 0.18, squareTop: 0.12 },
    { y: -0.09, z: 0.55, rx: 0.115, ryTop: 0.085, ryBot: 0.08, pitch: 0.12 },
  ]
  addShadowMesh(head, createSpineLoftGeometry(interpolateSpineRings(headKeys, 4), 32, true, true, 0.75, 0.65), hide)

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

    addAnimalEye(head, {
      position: [side * 0.162, 0.068, 0.245],
      yaw: side * 0.72,
      socketMat: hornBase,
      scleraMat: eyeWhite,
      irisMat: iris,
      pupilMat: pupil,
      highlightMat: highlight,
      browMat: hide,
      side,
    })

    addTaperedEar(head, side, {
      position: [side * 0.165, 0.125, 0.055],
      rotationZ: side * -0.22,
      rotationY: side * 0.18,
      length: 0.25,
      width: 0.062,
      thickness: 0.030,
      outerMat: hide,
      innerMat: innerEar,
    })

    createHorn(head, side, horn, hornBase)
  }

  addShadowMesh(
    head,
    createTaperedTubeGeometry(
      [new THREE.Vector3(-0.082, -0.148, 0.565), new THREE.Vector3(0, -0.160, 0.588), new THREE.Vector3(0.082, -0.148, 0.565)],
      0.005, 0.005, 12, 8,
    ),
    dark,
  )

  const tail = addCurvedTail(group, {
    name: 'CowTail',
    pivotPos: [0, 1.34, -0.855],
    points: [
      new THREE.Vector3(0, 0.01, 0.02),
      new THREE.Vector3(0.006, -0.10, -0.095),
      new THREE.Vector3(0.010, -0.32, -0.115),
      new THREE.Vector3(0.004, -0.56, -0.120),
    ],
    radiusStart: 0.034,
    radiusEnd: 0.014,
    stemMat: hide,
    tuftRings: [
      { y: -0.78, rx: 0.008, rzFront: 0.010 },
      { y: -0.72, rx: 0.036, rzFront: 0.042 },
      { y: -0.64, rx: 0.044, rzFront: 0.050 },
      { y: -0.57, rx: 0.026, rzFront: 0.030 },
      { y: -0.53, rx: 0.014, rzFront: 0.016 },
    ],
    tuftMat: dark,
    tuftOffset: [0.004, 0, -0.120],
  })

  // Udder & teats
  const udder = addShadowMesh(
    group,
    createLoftGeometry(
      [
        { y: 0.56, rx: 0.09, rzFront: 0.11, rzBack: 0.11 },
        { y: 0.63, rx: 0.19, rzFront: 0.21, rzBack: 0.20 },
        { y: 0.72, rx: 0.22, rzFront: 0.25, rzBack: 0.24 },
        { y: 0.82, rx: 0.19, rzFront: 0.22, rzBack: 0.21 },
      ],
      24, true, true, 0.5, 0.5,
    ),
    skin,
  )
  udder.position.set(0, 0, -0.44)
  for (const x of [-0.095, 0.095]) for (const z of [-0.515, -0.365]) {
    const teat = addShadowMesh(
      group,
      createLoftGeometry(
        [{ y: 0.48, rx: 0.014, rzFront: 0.014 }, { y: 0.52, rx: 0.018, rzFront: 0.018 }, { y: 0.58, rx: 0.022, rzFront: 0.022 }],
        12, true, true, 0.3, 0.5,
      ),
      skin,
    )
    teat.position.set(x, 0, z)
  }

  const legs: QuadrupedLegResult[] = []
  const legDefs = [
    { x: 0.275, z: 0.50, side: 1, hind: false },
    { x: -0.275, z: 0.50, side: -1, hind: false },
    { x: 0.275, z: -0.58, side: -1, hind: true },
    { x: -0.275, z: -0.58, side: 1, hind: true },
  ]
  for (const d of legDefs) {
    legs.push(buildQuadrupedLeg(group, {
      name: d.hind ? 'CowHindLeg' : 'CowFrontLeg',
      pivotPos: [d.x, 0.86, d.z],
      side: d.side,
      upperMat: hide,
      upperRings: d.hind
        ? [
            { y: -0.37, rx: 0.070, rzFront: 0.082, rzBack: 0.082, zc: -0.058 },
            { y: -0.24, rx: 0.095, rzFront: 0.118, rzBack: 0.112, zc: -0.036 },
            { y: -0.08, rx: 0.130, rzFront: 0.165, rzBack: 0.155, zc: -0.012 },
            { y: 0.08, rx: 0.152, rzFront: 0.195, rzBack: 0.175, zc: 0.008 },
            { y: 0.22, rx: 0.145, rzFront: 0.185, rzBack: 0.165, zc: 0.015 },
          ]
        : [
            { y: -0.37, rx: 0.064, rzFront: 0.068, rzBack: 0.068, zc: -0.004 },
            { y: -0.22, rx: 0.084, rzFront: 0.092, rzBack: 0.088, zc: -0.002 },
            { y: -0.06, rx: 0.112, rzFront: 0.128, rzBack: 0.118, zc: 0.004 },
            { y: 0.10, rx: 0.132, rzFront: 0.155, rzBack: 0.140, zc: 0.008 },
            { y: 0.24, rx: 0.128, rzFront: 0.145, rzBack: 0.132, zc: 0.010 },
          ],
      kneeOffset: [0, -0.36, d.hind ? -0.058 : -0.004],
      kneeName: 'CowKnee',
      lowerMat: hide,
      lowerRings: [
        { y: -0.35, rx: 0.054, rzFront: 0.056, rzBack: 0.054, zc: 0.004 },
        { y: -0.24, rx: 0.048, rzFront: 0.052, rzBack: 0.050 },
        { y: -0.10, rx: 0.055, rzFront: 0.058, rzBack: 0.056 },
        { y: 0.02, rx: 0.065, rzFront: 0.072, rzBack: 0.072 },
      ],
      foot: {
        hoofMat: hoof,
        pasternMat: hornBase,
        pasternRings: [
          { y: -0.425, rx: 0.062, rzFront: 0.072, rzBack: 0.062, zc: 0.018 },
          { y: -0.380, rx: 0.056, rzFront: 0.064, rzBack: 0.056, zc: 0.012 },
          { y: -0.335, rx: 0.054, rzFront: 0.056, rzBack: 0.054, zc: 0.004 },
        ],
        toeYBottom: -0.500,
        toeHeight: 0.080,
        toeSpreadX: 0.034,
        toeRadiusX: 0.036,
        toeRadiusFront: 0.068,
        toeRadiusBack: 0.046,
        toeZCenter: 0.026,
        dewclaws: true,
      },
    }))
  }

  group.userData.animation = { legs, tail, head }
  group.userData.assetId = `animal.cow.v${coatIndex + 1}`
  group.userData.variant = coatIndex
  group.userData.forward = '+Z'
  return group
}
