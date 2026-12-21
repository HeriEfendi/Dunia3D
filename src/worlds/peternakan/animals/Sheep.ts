import * as THREE from 'three'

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

  // Fixed seed keeps the wool pattern consistent between reloads.
  let seed = 20261219
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  colorContext.fillStyle = '#eeeae0'
  colorContext.fillRect(0, 0, size, size)
  for (let i = 0; i < 2200; i++) {
    const x = random() * size
    const y = random() * size
    const length = 1 + random() * 5
    colorContext.strokeStyle = random() > 0.5
      ? 'rgba(255,255,248,0.24)'
      : 'rgba(112,101,83,0.055)'
    colorContext.lineWidth = 0.5 + random() * 0.8
    colorContext.beginPath()
    colorContext.moveTo(x, y)
    colorContext.quadraticCurveTo(x + length * 0.5, y - 1.5, x + length, y + random() * 2)
    colorContext.stroke()
  }

  bumpContext.fillStyle = '#808080'
  bumpContext.fillRect(0, 0, size, size)
  for (let i = 0; i < 380; i++) {
    const x = random() * size
    const y = random() * size
    const radiusX = 1.5 + random() * 4
    const radiusY = 1 + random() * 2.5
    bumpContext.strokeStyle = random() > 0.5 ? '#686868' : '#999999'
    bumpContext.lineWidth = 0.7 + random() * 1.1
    bumpContext.beginPath()
    bumpContext.ellipse(x, y, radiusX, radiusY, random() * Math.PI, 0, Math.PI * 1.7)
    bumpContext.stroke()
  }
  for (let i = 0; i < 1800; i++) {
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

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: Vec3,
): THREE.Mesh {
  const item = new THREE.Mesh(geometry, material)
  item.position.set(...position)
  item.castShadow = true
  item.receiveShadow = true
  parent.add(item)
  return item
}

function addEllipsoid(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  size: Vec3,
  position: Vec3,
  rotation: Vec3 = [0, 0, 0],
): THREE.Mesh {
  const item = addMesh(parent, geometry, material, position)
  item.scale.set(...size)
  item.rotation.set(...rotation)
  return item
}

/**
 * Adds fleece clumps with one InstancedMesh instead of creating hundreds of
 * individual Mesh objects. The points follow an ellipsoid surface.
 */
function addFleece(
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

  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * ((i + 0.5) / count)
    const ring = Math.sqrt(Math.max(0, 1 - y * y))
    const angle = i * goldenAngle + seedOffset
    const x = Math.cos(angle) * ring
    const z = Math.sin(angle) * ring

    dummy.position.set(
      center[0] + x * radii[0] * 0.94,
      center[1] + y * radii[1] * 0.94,
      center[2] + z * radii[2] * 0.94,
    )

    normal.set(x / radii[0], y / radii[1], z / radii[2]).normalize()
    align.setFromUnitVectors(up, normal)
    twist.setFromAxisAngle(up, angle * 0.73)
    dummy.quaternion.copy(align).multiply(twist)

    const variation = 0.82 + ((i * 37) % 19) / 100
    const size = baseSize * variation
    dummy.scale.set(size * 1.06, size * 0.82, size)
    dummy.updateMatrix()
    fleece.setMatrixAt(i, dummy.matrix)

    const shade = 0.91 + ((i * 17) % 13) / 100
    fleece.setColorAt(i, new THREE.Color().setScalar(shade))
  }

  fleece.instanceMatrix.needsUpdate = true
  if (fleece.instanceColor) fleece.instanceColor.needsUpdate = true
  fleece.castShadow = true
  fleece.receiveShadow = true
  parent.add(fleece)
  return fleece
}

function addTube(
  parent: THREE.Object3D,
  points: Vec3[],
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  const geometry = new THREE.TubeGeometry(curve, 16, radius, 6, false)
  return addMesh(parent, geometry, material, [0, 0, 0])
}

/** Detailed sheep model. Forward is +Z; leg and head pivots remain animation-compatible. */
export function createSheep(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Sheep'

  const sphere = new THREE.SphereGeometry(1, 24, 16)
  const fleeceGeometry = new THREE.SphereGeometry(1, 9, 7)
  const woolTextures = makeWoolTextures()

  const woolBase = new THREE.MeshStandardMaterial({
    color: 0xf1eee5,
    map: woolTextures?.color,
    bumpMap: woolTextures?.bump,
    bumpScale: 0.018,
    roughness: 0.98,
  })
  const woolClumps = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woolTextures?.color,
    bumpMap: woolTextures?.bump,
    bumpScale: 0.014,
    roughness: 1,
    vertexColors: true,
  })
  const faceMaterial = new THREE.MeshStandardMaterial({ color: 0x51443e, roughness: 0.88 })
  const muzzleMaterial = new THREE.MeshStandardMaterial({ color: 0x6a554b, roughness: 0.82 })
  const noseMaterial = new THREE.MeshStandardMaterial({ color: 0x302724, roughness: 0.72 })
  const earInnerMaterial = new THREE.MeshStandardMaterial({ color: 0x76534d, roughness: 0.9 })
  const hoofMaterial = new THREE.MeshStandardMaterial({ color: 0x292522, roughness: 0.78 })
  const eyeSocketMaterial = new THREE.MeshStandardMaterial({ color: 0x302824, roughness: 0.8 })
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0xc6a66b, roughness: 0.38 })
  const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x171311, roughness: 0.25 })
  const highlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff7e7 })
  const legMaterial = new THREE.MeshStandardMaterial({ color: 0x493b34, roughness: 0.9 })

  // Main fleece mass: a longer oval torso with a fuller chest and rump.
  addEllipsoid(group, sphere, woolBase, [0.51, 0.43, 0.76], [0, 1.04, -0.015])
  addEllipsoid(group, sphere, woolBase, [0.43, 0.37, 0.28], [0, 1.08, 0.48])
  addEllipsoid(group, sphere, woolBase, [0.43, 0.36, 0.27], [0, 1.04, -0.53])
  addFleece(group, fleeceGeometry, woolClumps, [0, 1.04, -0.015], [0.52, 0.44, 0.77], 470, 0.105)
  addFleece(group, fleeceGeometry, woolClumps, [0, 1.08, 0.48], [0.42, 0.36, 0.27], 75, 0.075, 1.2)
  addFleece(group, fleeceGeometry, woolClumps, [0, 1.04, -0.53], [0.42, 0.35, 0.26], 65, 0.073, 2.4)

  // Neck and shoulder wool connect the torso naturally to the head.
  addEllipsoid(group, sphere, woolBase, [0.205, 0.25, 0.25], [0, 1.18, 0.59], [-0.18, 0, 0])
  addFleece(group, fleeceGeometry, woolClumps, [0, 1.18, 0.59], [0.205, 0.24, 0.245], 66, 0.061, 0.8)

  // Head is a separate pivot so existing look/idle animations can rotate it.
  const head = new THREE.Group()
  head.name = 'SheepHead'
  head.position.set(0, 1.23, 0.77)
  head.rotation.x = 0.16
  group.add(head)

  // Long, tapered face and muzzle.
  addEllipsoid(head, sphere, faceMaterial, [0.145, 0.185, 0.225], [0, 0, 0.105])
  addEllipsoid(head, sphere, muzzleMaterial, [0.112, 0.083, 0.145], [0, -0.082, 0.265])
  addEllipsoid(head, sphere, noseMaterial, [0.058, 0.043, 0.038], [0, -0.052, 0.395])

  // Nostrils, lips and a subtle lower jaw line.
  for (const side of [-1, 1]) {
    addEllipsoid(head, sphere, eyeSocketMaterial, [0.009, 0.008, 0.006], [side * 0.031, -0.043, 0.427])
  }
  addTube(head, [
    [-0.052, -0.132, 0.355],
    [0, -0.147, 0.374],
    [0.052, -0.132, 0.355],
  ], 0.0035, noseMaterial)
  addEllipsoid(head, sphere, faceMaterial, [0.072, 0.035, 0.075], [0, -0.145, 0.265])

  // Eyes: recessed sockets, warm irises, dark pupils and small catchlights.
  for (const side of [-1, 1]) {
    addEllipsoid(head, sphere, eyeSocketMaterial, [0.027, 0.032, 0.018], [side * 0.112, 0.065, 0.204])
    addEllipsoid(head, sphere, eyeMaterial, [0.018, 0.023, 0.013], [side * 0.115, 0.066, 0.218])
    addEllipsoid(head, sphere, pupilMaterial, [0.008, 0.014, 0.008], [side * 0.116, 0.065, 0.229])
    addEllipsoid(head, sphere, highlightMaterial, [0.004, 0.005, 0.003], [side * 0.118, 0.073, 0.235])

    // Long, slightly drooping ears with a visible inner surface.
    const ear = addEllipsoid(
      head,
      sphere,
      faceMaterial,
      [0.145, 0.034, 0.064],
      [side * 0.225, 0.075, 0.018],
      [0.05, 0, side * -0.23],
    )
    ear.castShadow = true
    addEllipsoid(
      head,
      sphere,
      earInnerMaterial,
      [0.105, 0.012, 0.038],
      [side * 0.235, 0.086, 0.039],
      [0.05, 0, side * -0.23],
    )
  }

  // Wool cap and small forehead curls frame the face.
  addEllipsoid(head, sphere, woolBase, [0.15, 0.09, 0.15], [0, 0.145, 0.035])
  addFleece(head, fleeceGeometry, woolClumps, [0, 0.145, 0.035], [0.15, 0.09, 0.15], 54, 0.047, 0.4)

  // Short tail with a compact fleece tuft.
  addEllipsoid(group, sphere, woolBase, [0.075, 0.09, 0.16], [0, 1.13, -0.79], [-0.28, 0, 0])
  addFleece(group, fleeceGeometry, woolClumps, [0, 1.13, -0.86], [0.075, 0.075, 0.09], 22, 0.045, 1.6)

  // Four anatomically separated legs with knees, fetlocks and cloven hooves.
  const legs: LegAnimation[] = []
  const legLayout: Array<{ x: number; z: number; side: number; hind: boolean }> = [
    { x: 0.29, z: 0.47, side: 1, hind: false },
    { x: -0.29, z: 0.47, side: -1, hind: false },
    { x: 0.29, z: -0.48, side: -1, hind: true },
    { x: -0.29, z: -0.48, side: 1, hind: true },
  ]

  for (const legInfo of legLayout) {
    const pivot = new THREE.Group()
    pivot.name = legInfo.hind ? 'HindLegPivot' : 'FrontLegPivot'
    pivot.position.set(legInfo.x, 0.76, legInfo.z)
    group.add(pivot)

    const upperRadius = legInfo.hind ? 0.061 : 0.052
    addEllipsoid(pivot, sphere, woolBase, [0.078, 0.115, 0.078], [0, -0.015, 0])
    addMesh(
      pivot,
      new THREE.CylinderGeometry(upperRadius, 0.041, 0.245, 12, 1),
      legMaterial,
      [0, -0.145, 0],
    )
    addEllipsoid(pivot, sphere, legMaterial, [0.042, 0.045, 0.042], [0, -0.27, 0])
    const knee = new THREE.Group()
    knee.name = legInfo.hind ? 'SheepHindKnee' : 'SheepFrontKnee'
    knee.position.set(0, -0.27, 0); pivot.add(knee)
    addEllipsoid(knee, sphere, legMaterial, [0.044, 0.046, 0.044], [0, 0, 0])
    addMesh(knee, new THREE.CylinderGeometry(0.039, 0.027, 0.275, 12, 1), legMaterial, [0, -0.135, 0])
    addEllipsoid(knee, sphere, legMaterial, [0.032, 0.045, 0.032], [0, -0.28, 0])

    const ankle = new THREE.Group(); ankle.name = 'SheepFetlock'; ankle.position.set(0, -0.28, 0); knee.add(ankle)

    // Two separate toes create the visible cleft of a sheep hoof.
    addEllipsoid(ankle, sphere, hoofMaterial, [0.026, 0.052, 0.078], [-0.019, -0.075, 0.025])
    addEllipsoid(ankle, sphere, hoofMaterial, [0.026, 0.052, 0.078], [0.019, -0.075, 0.025])
    addMesh(
      ankle,
      new THREE.BoxGeometry(0.004, 0.043, 0.052),
      eyeSocketMaterial,
      [0, -0.075, 0.035],
    )

    legs.push({ pivot, knee, ankle, side: legInfo.side })
  }

  group.userData.animation = { legs, head }
  group.userData.assetId = 'animal.sheep.v2'
  return group
}
