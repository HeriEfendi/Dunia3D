import * as THREE from 'three'
import {
  addShadowMesh,
  createSpineLoftGeometry,
  createTaperedTubeGeometry,
  ell,
  interpolateSpineRings,
  type SpineRing,
} from '../../../assets/core'
import {
  addAnimalEye,
  addCurvedTail,
  addEllipsoidFleece,
  addSpineFleece,
  addTaperedEar,
  buildQuadrupedLeg,
  makeWoolTextures,
  type QuadrupedLegResult,
} from '../../../assets/animals'

/** Smooth organic sheep composed from shared core lofts, wool kit, and animal part builders. Forward is +Z. */
export function createSheep(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Sheep'

  const fleeceGeometry = new THREE.SphereGeometry(1, 10, 7)
  const woolTextures = makeWoolTextures()

  const woolBase = new THREE.MeshStandardMaterial({
    color: 0xf1ece1,
    map: woolTextures?.color,
    bumpMap: woolTextures?.bump,
    bumpScale: 0.018,
    roughness: 0.96,
    metalness: 0,
  })
  const woolClumps = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woolTextures?.color,
    bumpMap: woolTextures?.bump,
    bumpScale: 0.014,
    roughness: 0.98,
    metalness: 0,
  })
  const faceMaterial = new THREE.MeshStandardMaterial({ color: 0x4f433c, roughness: 0.86 })
  const muzzleMaterial = new THREE.MeshStandardMaterial({ color: 0x67544a, roughness: 0.82 })
  const noseMaterial = new THREE.MeshStandardMaterial({ color: 0x2c2421, roughness: 0.68 })
  const earInnerMaterial = new THREE.MeshStandardMaterial({ color: 0x86615b, roughness: 0.88 })
  const hoofMaterial = new THREE.MeshStandardMaterial({ color: 0x282420, roughness: 0.72 })
  const eyeSocketMaterial = new THREE.MeshStandardMaterial({ color: 0x2c2420, roughness: 0.8 })
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.36 })
  const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.22 })
  const highlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff8ea })
  const legMaterial = new THREE.MeshStandardMaterial({ color: 0x4b3d35, roughness: 0.88 })

  const bodyKeys: SpineRing[] = [
    { y: 1.04, z: -0.76, rx: 0.06, ryTop: 0.06, ryBot: 0.06 },
    { y: 1.05, z: -0.66, rx: 0.31, ryTop: 0.27, ryBot: 0.29, squareTop: 0.14 },
    { y: 1.04, z: -0.42, rx: 0.43, ryTop: 0.35, ryBot: 0.39, squareTop: 0.20 },
    { y: 1.02, z: -0.04, rx: 0.46, ryTop: 0.37, ryBot: 0.42, squareTop: 0.18 },
    { y: 1.04, z: 0.34, rx: 0.42, ryTop: 0.35, ryBot: 0.39, squareTop: 0.14 },
    { y: 1.11, z: 0.56, rx: 0.27, ryTop: 0.26, ryBot: 0.27, pitch: -0.28 },
    { y: 1.21, z: 0.72, rx: 0.18, ryTop: 0.19, ryBot: 0.19, pitch: -0.42 },
    { y: 1.24, z: 0.80, rx: 0.13, ryTop: 0.14, ryBot: 0.14, pitch: -0.35 },
  ]
  const bodyRings = interpolateSpineRings(bodyKeys, 4)
  addShadowMesh(group, createSpineLoftGeometry(bodyRings, 36, true, true, 1.1, 1.2, 0.025), woolBase)
  addSpineFleece(group, fleeceGeometry, woolClumps, bodyRings, 420, 0.098, 0.3)

  const head = new THREE.Group()
  head.name = 'SheepHead'
  head.position.set(0, 1.24, 0.77)
  group.add(head)

  const headKeys: SpineRing[] = [
    { y: 0.02, z: -0.05, rx: 0.05, ryTop: 0.05, ryBot: 0.05 },
    { y: 0.02, z: 0.04, rx: 0.138, ryTop: 0.142, ryBot: 0.132 },
    { y: -0.01, z: 0.16, rx: 0.128, ryTop: 0.122, ryBot: 0.118, pitch: 0.16 },
    { y: -0.05, z: 0.29, rx: 0.095, ryTop: 0.088, ryBot: 0.082, pitch: 0.22 },
    { y: -0.08, z: 0.39, rx: 0.068, ryTop: 0.060, ryBot: 0.052, pitch: 0.18 },
  ]
  addShadowMesh(head, createSpineLoftGeometry(interpolateSpineRings(headKeys, 3), 26, true, true, 0.65, 0.55), faceMaterial)

  ell(head, muzzleMaterial, [0.072, 0.054, 0.056], [0, -0.072, 0.365], 16)
  ell(head, noseMaterial, [0.042, 0.028, 0.025], [0, -0.055, 0.415], 14)
  for (const side of [-1, 1]) {
    const n = ell(head, eyeSocketMaterial, [0.008, 0.006, 0.005], [side * 0.022, -0.052, 0.436], 8)
    n.rotation.z = side * -0.25

    addAnimalEye(head, {
      position: [side * 0.112, 0.045, 0.145],
      yaw: side * 0.78,
      socketMat: eyeSocketMaterial,
      irisMat: eyeMaterial,
      pupilMat: pupilMaterial,
      highlightMat: highlightMaterial,
      side,
      scale: 0.72,
      horizontalPupil: true,
    })

    addTaperedEar(head, side, {
      position: [side * 0.125, 0.068, 0.032],
      rotationZ: side * -0.28,
      rotationY: side * 0.18,
      length: 0.21,
      width: 0.044,
      thickness: 0.022,
      outerMat: faceMaterial,
      innerMat: earInnerMaterial,
    })
  }
  addShadowMesh(
    head,
    createTaperedTubeGeometry(
      [new THREE.Vector3(-0.040, -0.105, 0.382), new THREE.Vector3(0, -0.116, 0.402), new THREE.Vector3(0.040, -0.105, 0.382)],
      0.0035, 0.0035, 10, 6,
    ),
    noseMaterial,
  )

  ell(head, woolBase, [0.135, 0.072, 0.125], [0, 0.118, 0.035], 16)
  addEllipsoidFleece(head, fleeceGeometry, woolClumps, [0, 0.118, 0.035], [0.138, 0.074, 0.128], 46, 0.048, 0.4)

  const tail = addCurvedTail(group, {
    name: 'SheepTail',
    pivotPos: [0, 1.09, -0.71],
    points: [
      new THREE.Vector3(0, 0, 0.01),
      new THREE.Vector3(0, -0.045, -0.085),
      new THREE.Vector3(0, -0.135, -0.125),
      new THREE.Vector3(0, -0.21, -0.135),
    ],
    radiusStart: 0.068,
    radiusEnd: 0.032,
    stemMat: woolBase,
    flattenY: 0.9,
  })
  addEllipsoidFleece(tail, fleeceGeometry, woolClumps, [0, -0.11, -0.11], [0.068, 0.115, 0.068], 22, 0.046, 1.7)

  const legs: QuadrupedLegResult[] = []
  const legLayout = [
    { x: 0.245, z: 0.41, side: 1, hind: false },
    { x: -0.245, z: 0.41, side: -1, hind: false },
    { x: 0.245, z: -0.45, side: -1, hind: true },
    { x: -0.245, z: -0.45, side: 1, hind: true },
  ]
  for (const l of legLayout) {
    legs.push(buildQuadrupedLeg(group, {
      name: l.hind ? 'HindLegPivot' : 'FrontLegPivot',
      pivotPos: [l.x, 0.72, l.z],
      side: l.side,
      cuffMat: woolBase,
      cuffRings: [
        { y: -0.085, rx: 0.060, rzFront: 0.065, rzBack: 0.068 },
        { y: -0.015, rx: 0.095, rzFront: 0.105, rzBack: 0.112 },
        { y: 0.085, rx: 0.115, rzFront: 0.132, rzBack: 0.136 },
        { y: 0.175, rx: 0.105, rzFront: 0.122, rzBack: 0.125 },
      ],
      upperMat: legMaterial,
      upperRings: [
        { y: -0.26, rx: 0.038, rzFront: 0.042, rzBack: 0.042, zc: l.hind ? -0.022 : 0 },
        { y: -0.16, rx: 0.046, rzFront: 0.052, rzBack: 0.052, zc: l.hind ? -0.010 : 0 },
        { y: -0.05, rx: 0.054, rzFront: 0.062, rzBack: 0.060 },
      ],
      kneeOffset: [0, -0.26, l.hind ? -0.022 : 0],
      kneeName: l.hind ? 'SheepHindKnee' : 'SheepFrontKnee',
      lowerMat: legMaterial,
      lowerRings: [
        { y: -0.34, rx: 0.030, rzFront: 0.034, rzBack: 0.034, zc: 0.006 },
        { y: -0.22, rx: 0.028, rzFront: 0.031, rzBack: 0.030 },
        { y: -0.09, rx: 0.034, rzFront: 0.037, rzBack: 0.036 },
        { y: 0.02, rx: 0.040, rzFront: 0.043, rzBack: 0.043 },
      ],
      ankleOffset: [0, -0.34, 0.006],
      ankleName: 'SheepFetlock',
      foot: {
        hoofMat: hoofMaterial,
        pasternMat: legMaterial,
        pasternRings: [
          { y: -0.065, rx: 0.034, rzFront: 0.042, rzBack: 0.036, zc: 0.012 },
          { y: -0.025, rx: 0.031, rzFront: 0.036, rzBack: 0.032, zc: 0.006 },
          { y: 0.010, rx: 0.030, rzFront: 0.033, rzBack: 0.032 },
        ],
        toeYBottom: -0.120,
        toeHeight: 0.060,
        toeSpreadX: 0.020,
        toeRadiusX: 0.020,
        toeRadiusFront: 0.044,
        toeRadiusBack: 0.028,
        toeZCenter: 0.018,
      },
    }))
  }

  group.userData.animation = { legs, head, tail }
  group.userData.assetId = 'animal.sheep.v2'
  return group
}
