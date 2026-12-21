import * as THREE from 'three'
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

type Vec3 = [number, number, number]
type LegAnimation = { pivot: THREE.Group; side: number; knee: THREE.Group; ankle: THREE.Group }

type WoolTextures = {
  color: THREE.CanvasTexture
  bump: THREE.CanvasTexture
}

function makeWoolTextures(): WoolTextures | null {
  if (typeof document === 'undefined') return null

  const size = 256
  const colorCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  colorCanvas.width = colorCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size

  const colorContext = colorCanvas.getContext('2d')
  const bumpContext = bumpCanvas.getContext('2d')
  if (!colorContext || !bumpContext) return null

  let seed = 20261219
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  colorContext.fillStyle = '#efeae0'
  colorContext.fillRect(0, 0, size, size)
  for (let i = 0; i < 2200; i++) {
    const x = random() * size
    const y = random() * size
    const length = 1.5 + random() * 5.5
    colorContext.strokeStyle = random() > 0.5
      ? 'rgba(255,253,246,0.28)'
      : 'rgba(130,118,98,0.07)'
    colorContext.lineWidth = 0.6 + random() * 0.9
    colorContext.beginPath()
    colorContext.moveTo(x, y)
    colorContext.quadraticCurveTo(x + length * 0.5, y - 1.5, x + length, y + random() * 2)
    colorContext.stroke()
  }

  bumpContext.fillStyle = '#808080'
  bumpContext.fillRect(0, 0, size, size)
  for (let i = 0; i < 420; i++) {
    const x = random() * size
    const y = random() * size
    const radiusX = 2 + random() * 4.5
    const radiusY = 1.5 + random() * 3
    bumpContext.strokeStyle = random() > 0.5 ? '#666666' : '#9c9c9c'
    bumpContext.lineWidth = 0.8 + random() * 1.1
    bumpContext.beginPath()
    bumpContext.ellipse(x, y, radiusX, radiusY, random() * Math.PI, 0, Math.PI * 1.7)
    bumpContext.stroke()
  }
  for (let i = 0; i < 1600; i++) {
    const value = random() > 0.5 ? 105 : 150
    bumpContext.fillStyle = `rgba(${value},${value},${value},0.28)`
    bumpContext.fillRect(random() * size, random() * size, 1, 1)
  }

  const color = new THREE.CanvasTexture(colorCanvas)
  color.colorSpace = THREE.SRGBColorSpace
  color.wrapS = color.wrapT = THREE.RepeatWrapping
  color.repeat.set(2.5, 2)
  color.anisotropy = 8

  const bump = new THREE.CanvasTexture(bumpCanvas)
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping
  bump.repeat.copy(color.repeat)
  bump.anisotropy = 8

  return { color, bump }
}

/**
 * Adds soft fleece tufts hugging a body spine via InstancedMesh.
 * IMPORTANT: do NOT set `vertexColors: true` when using `instanceColor` without a geometry color attribute.
 */
function addSpineFleece(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  rings: SpineRing[],
  count: number,
  baseSize: number,
  seedOffset = 0,
): THREE.InstancedMesh {
  const fleece = new THREE.InstancedMesh(geometry, material, count)
  const dummy = new THREE.Object3D()
  const up = new THREE.Vector3(0, 1, 0)
  const normal = new THREE.Vector3()
  const align = new THREE.Quaternion()
  const twist = new THREE.Quaternion()
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const tint = new THREE.Color()

  for (let i = 0; i < count; i++) {
    // Bias distribution away from exact polar cap tips.
    const t = THREE.MathUtils.clamp((i + 0.5) / count, 0.04, 0.96)
    const rIdx = t * (rings.length - 1)
    const idxA = Math.floor(rIdx)
    const idxB = Math.min(rings.length - 1, idxA + 1)
    const f = rIdx - idxA
    const a = rings[idxA]!, b = rings[idxB]!

    const ry = THREE.MathUtils.lerp(a.y, b.y, f)
    const rz = THREE.MathUtils.lerp(a.z, b.z, f)
    const rx = THREE.MathUtils.lerp(a.rx, b.rx, f)
    const ryTop = THREE.MathUtils.lerp(a.ryTop, b.ryTop, f)
    const ryBot = THREE.MathUtils.lerp(a.ryBot, b.ryBot, f)
    const pitch = THREE.MathUtils.lerp(a.pitch ?? 0, b.pitch ?? 0, f)
    const cosP = Math.cos(pitch)
    const sinP = Math.sin(pitch)

    const angle = i * goldenAngle + seedOffset
    const sx = Math.sin(angle)
    const cy = Math.cos(angle)
    const lx = sx * rx * 0.95
    const ly = cy * (cy >= 0 ? ryTop : ryBot) * 0.95

    dummy.position.set(lx, ry + ly * cosP, rz + ly * sinP)
    normal.set(sx / Math.max(0.05, rx), (cy * cosP) / Math.max(0.05, ryTop), cy * sinP / Math.max(0.05, ryTop)).normalize()
    align.setFromUnitVectors(up, normal)
    twist.setFromAxisAngle(up, angle * 0.73)
    dummy.quaternion.copy(align).multiply(twist)

    const variation = 0.78 + ((i * 37) % 27) / 100
    const endScale = THREE.MathUtils.clamp(Math.sin(t * Math.PI) * 1.35, 0.45, 1.0)
    const size = baseSize * variation * endScale
    dummy.scale.set(size * 1.15, size * 0.68, size * 1.05)
    dummy.updateMatrix()
    fleece.setMatrixAt(i, dummy.matrix)

    // Warm subtle ivory wool shading (0.90..1.00).
    const shade = 0.90 + ((i * 19) % 11) / 100
    tint.setRGB(shade, shade * 0.99, shade * 0.96)
    fleece.setColorAt(i, tint)
  }

  fleece.instanceMatrix.needsUpdate = true
  if (fleece.instanceColor) fleece.instanceColor.needsUpdate = true
  fleece.castShadow = true
  fleece.receiveShadow = true
  parent.add(fleece)
  return fleece
}

function addEllipsoidFleece(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  center: Vec3,
  radii: Vec3,
  count: number,
  baseSize: number,
  seedOffset = 0,
): THREE.InstancedMesh {
  const fleece = new THREE.InstancedMesh(geometry, material, count)
  const dummy = new THREE.Object3D()
  const up = new THREE.Vector3(0, 1, 0)
  const normal = new THREE.Vector3()
  const align = new THREE.Quaternion()
  const twist = new THREE.Quaternion()
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const tint = new THREE.Color()

  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * ((i + 0.5) / count)
    const ring = Math.sqrt(Math.max(0, 1 - y * y))
    const angle = i * goldenAngle + seedOffset
    const x = Math.cos(angle) * ring
    const z = Math.sin(angle) * ring

    dummy.position.set(
      center[0] + x * radii[0] * 0.92,
      center[1] + y * radii[1] * 0.92,
      center[2] + z * radii[2] * 0.92,
    )
    normal.set(x / radii[0], y / radii[1], z / radii[2]).normalize()
    align.setFromUnitVectors(up, normal)
    twist.setFromAxisAngle(up, angle * 0.65)
    dummy.quaternion.copy(align).multiply(twist)

    const size = baseSize * (0.82 + ((i * 29) % 21) / 100)
    dummy.scale.set(size * 1.12, size * 0.68, size)
    dummy.updateMatrix()
    fleece.setMatrixAt(i, dummy.matrix)

    const shade = 0.90 + ((i * 17) % 11) / 100
    tint.setRGB(shade, shade * 0.99, shade * 0.96)
    fleece.setColorAt(i, tint)
  }

  fleece.instanceMatrix.needsUpdate = true
  if (fleece.instanceColor) fleece.instanceColor.needsUpdate = true
  fleece.castShadow = true
  fleece.receiveShadow = true
  parent.add(fleece)
  return fleece
}

/** Smooth organic sheep model with creamy-white fleece (fixed black vertexColors bug). Forward is +Z. */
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
  // Fixed: removed `vertexColors: true` which caused Three.js to render InstancedMesh wool pitch black!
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

  // Continuous woollen body loft: rounded rump -> full barrel -> broad chest -> raised woolly neck.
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

  // Head pivot at top of woolly neck. AnimalSystem rotates `head.rotation.x` between 0.25..0.60.
  const head = new THREE.Group()
  head.name = 'SheepHead'
  head.position.set(0, 1.24, 0.77)
  group.add(head)

  // Continuous sculpted sheep head & tapered snout.
  const headKeys: SpineRing[] = [
    { y: 0.02, z: -0.05, rx: 0.05, ryTop: 0.05, ryBot: 0.05 },
    { y: 0.02, z: 0.04, rx: 0.138, ryTop: 0.142, ryBot: 0.132 },
    { y: -0.01, z: 0.16, rx: 0.128, ryTop: 0.122, ryBot: 0.118, pitch: 0.16 },
    { y: -0.05, z: 0.29, rx: 0.095, ryTop: 0.088, ryBot: 0.082, pitch: 0.22 },
    { y: -0.08, z: 0.39, rx: 0.068, ryTop: 0.060, ryBot: 0.052, pitch: 0.18 },
  ]
  addShadowMesh(head, createSpineLoftGeometry(interpolateSpineRings(headKeys, 3), 26, true, true, 0.65, 0.55), faceMaterial)

  // Soft muzzle nose tip, nostrils, and mouth curve.
  ell(head, muzzleMaterial, [0.072, 0.054, 0.056], [0, -0.072, 0.365], 16)
  ell(head, noseMaterial, [0.042, 0.028, 0.025], [0, -0.055, 0.415], 14)
  for (const side of [-1, 1]) {
    const n = ell(head, eyeSocketMaterial, [0.008, 0.006, 0.005], [side * 0.022, -0.052, 0.436], 8)
    n.rotation.z = side * -0.25
  }
  addShadowMesh(
    head,
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(-0.040, -0.105, 0.382),
        new THREE.Vector3(0, -0.116, 0.402),
        new THREE.Vector3(0.040, -0.105, 0.382),
      ],
      0.0035,
      0.0035,
      10,
      6,
    ),
    noseMaterial,
  )

  // Expressive eyes (warm amber iris, horizontal sheep slit pupil) & tapered drooping ears.
  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(side * 0.112, 0.045, 0.145)
    eye.rotation.y = side * 0.78
    head.add(eye)
    ell(eye, eyeSocketMaterial, [0.028, 0.026, 0.015], [0, 0, 0], 14)
    ell(eye, eyeMaterial, [0.019, 0.019, 0.011], [0, 0, 0.010], 12)
    ell(eye, pupilMaterial, [0.012, 0.0055, 0.007], [0, 0, 0.018], 10)
    ell(eye, highlightMaterial, [0.004, 0.004, 0.003], [side * 0.004, 0.005, 0.022], 8)

    // Tapered slightly drooping ears with recessed inner surface.
    const ear = new THREE.Group()
    ear.position.set(side * 0.125, 0.068, 0.032)
    ear.rotation.z = side * -0.28
    ear.rotation.y = side * 0.18
    head.add(ear)
    const earGeo = createVerticalLoftGeometry(
      [
        { y: 0.0, rx: 0.028, rzFront: 0.018, rzBack: 0.020 },
        { y: 0.08, rx: 0.044, rzFront: 0.022, rzBack: 0.024 },
        { y: 0.16, rx: 0.038, rzFront: 0.016, rzBack: 0.018 },
        { y: 0.21, rx: 0.014, rzFront: 0.009, rzBack: 0.010 },
      ],
      14,
      true,
      true,
      0.4,
    )
    earGeo.rotateZ(side * -Math.PI * 0.5)
    addShadowMesh(ear, earGeo, faceMaterial)
    const inner = ell(ear, earInnerMaterial, [0.075, 0.012, 0.026], [side * 0.105, -0.004, 0.013], 12)
    inner.rotation.x = 0.2
  }

  // Soft fluffy wool topknot framing the forehead.
  ell(head, woolBase, [0.135, 0.072, 0.125], [0, 0.118, 0.035], 16)
  addEllipsoidFleece(head, fleeceGeometry, woolClumps, [0, 0.118, 0.035], [0.138, 0.074, 0.128], 46, 0.048, 0.4)

  // Compact fluffy tapering tail with its own animation pivot.
  const tail = new THREE.Group()
  tail.name = 'SheepTail'
  tail.position.set(0, 1.09, -0.71)
  group.add(tail)
  const tailPts = [
    new THREE.Vector3(0, 0, 0.01),
    new THREE.Vector3(0, -0.045, -0.085),
    new THREE.Vector3(0, -0.135, -0.125),
    new THREE.Vector3(0, -0.21, -0.135),
  ]
  addShadowMesh(tail, createTaperedTubeGeometry(tailPts, 0.068, 0.032, 12, 12, 0.9), woolBase)
  addEllipsoidFleece(tail, fleeceGeometry, woolClumps, [0, -0.11, -0.11], [0.068, 0.115, 0.068], 22, 0.046, 1.7)

  // Four smoothly contoured legs emerging from wool cuffs with grounded cloven hooves (world y = 0.000).
  const legs: LegAnimation[] = []
  const legLayout: Array<{ x: number; z: number; side: number; hind: boolean }> = [
    { x: 0.245, z: 0.41, side: 1, hind: false },
    { x: -0.245, z: 0.41, side: -1, hind: false },
    { x: 0.245, z: -0.45, side: -1, hind: true },
    { x: -0.245, z: -0.45, side: 1, hind: true },
  ]

  for (const legInfo of legLayout) {
    const pivot = new THREE.Group()
    pivot.name = legInfo.hind ? 'HindLegPivot' : 'FrontLegPivot'
    pivot.position.set(legInfo.x, 0.72, legInfo.z)
    group.add(pivot)

    // Woolly upper thigh/shoulder cuff blending deep into the torso fleece (no floating ball!).
    const cuffRings: VerticalRing[] = [
      { y: -0.085, rx: 0.060, rzFront: 0.065, rzBack: 0.068 },
      { y: -0.015, rx: 0.095, rzFront: 0.105, rzBack: 0.112 },
      { y: 0.085, rx: 0.115, rzFront: 0.132, rzBack: 0.136 },
      { y: 0.175, rx: 0.105, rzFront: 0.122, rzBack: 0.125 },
    ]
    addShadowMesh(pivot, createVerticalLoftGeometry(cuffRings, 18, true, true, 0.5), woolBase)

    // Upper limb loft tapering naturally down into the knee/hock.
    const upperRings: VerticalRing[] = [
      { y: -0.26, rx: 0.038, rzFront: 0.042, rzBack: 0.042, zc: legInfo.hind ? -0.022 : 0 },
      { y: -0.16, rx: 0.046, rzFront: 0.052, rzBack: 0.052, zc: legInfo.hind ? -0.010 : 0 },
      { y: -0.05, rx: 0.054, rzFront: 0.062, rzBack: 0.060 },
    ]
    addShadowMesh(pivot, createVerticalLoftGeometry(upperRings, 16, true, true, 0.5), legMaterial)

    const knee = new THREE.Group()
    knee.name = legInfo.hind ? 'SheepHindKnee' : 'SheepFrontKnee'
    knee.position.set(0, -0.26, legInfo.hind ? -0.022 : 0)
    pivot.add(knee)

    // Lower cannon bone tapering smoothly to the fetlock (world y = 0.72 - 0.26 - 0.34 = 0.12).
    const lowerRings: VerticalRing[] = [
      { y: -0.34, rx: 0.030, rzFront: 0.034, rzBack: 0.034, zc: 0.006 },
      { y: -0.22, rx: 0.028, rzFront: 0.031, rzBack: 0.030 },
      { y: -0.09, rx: 0.034, rzFront: 0.037, rzBack: 0.036 },
      { y: 0.02, rx: 0.040, rzFront: 0.043, rzBack: 0.043 },
    ]
    addShadowMesh(knee, createVerticalLoftGeometry(lowerRings, 16, true, true, 0.5), legMaterial)

    // Fetlock pivot at world y = 0.12; cloven hoof bottom lands flat at world y = 0.000.
    const ankle = new THREE.Group()
    ankle.name = 'SheepFetlock'
    ankle.position.set(0, -0.34, 0.006)
    knee.add(ankle)

    const pasternRings: VerticalRing[] = [
      { y: -0.065, rx: 0.034, rzFront: 0.042, rzBack: 0.036, zc: 0.012 },
      { y: -0.025, rx: 0.031, rzFront: 0.036, rzBack: 0.032, zc: 0.006 },
      { y: 0.010, rx: 0.030, rzFront: 0.033, rzBack: 0.032 },
    ]
    addShadowMesh(ankle, createVerticalLoftGeometry(pasternRings, 14, true, true, 0.3), legMaterial)

    for (const toeSide of [-1, 1]) {
      const toeRings: VerticalRing[] = [
        { y: -0.120, rx: 0.020, rzFront: 0.044, rzBack: 0.028, xc: toeSide * 0.020, zc: 0.018 },
        { y: -0.095, rx: 0.019, rzFront: 0.038, rzBack: 0.027, xc: toeSide * 0.019, zc: 0.014 },
        { y: -0.060, rx: 0.017, rzFront: 0.030, rzBack: 0.025, xc: toeSide * 0.018, zc: 0.010 },
      ]
      addShadowMesh(ankle, createVerticalLoftGeometry(toeRings, 12, true, true, 0.3), hoofMaterial)
    }

    legs.push({ pivot, knee, ankle, side: legInfo.side })
  }

  group.userData.animation = { legs, head, tail }
  group.userData.assetId = 'animal.sheep.v2'
  return group
}
