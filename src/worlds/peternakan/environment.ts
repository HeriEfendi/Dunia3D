import * as THREE from 'three'
import { box, cylinder, mat, mesh } from '../../assets/core'
import {
  getHayMaterial,
  getIronMaterial,
  getStoneMaterial,
  getWoodSidingMaterial,
} from '../../assets/buildings'
import { createDirtTexture, createGrassTextures } from '../../assets/environment'
import { createTree as createEnvironmentTree } from './plants/Tree'

/** Build the grounded peternakan terrain, pond with reeds/lilies, hay bales, trough, and post-and-rail fence. */
export function addPeternakanEnvironment(scene: THREE.Scene): void {
  const { map: grassMap, bumpMap: grassBump } = createGrassTextures()
  const ground = mesh(
    scene,
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ map: grassMap, bumpMap: grassBump, bumpScale: 0.014, roughness: 0.76 }),
    [0, 0, 0],
  )
  ground.rotation.x = -Math.PI / 2

  // Packed dirt farm path with subtle rounded stone border pebbles.
  const pathShape = new THREE.Shape()
  const pw = 12, ph = 3.1, pr = 1.2
  pathShape.moveTo(-pw / 2 + pr, -ph / 2)
  pathShape.lineTo(pw / 2 - pr, -ph / 2)
  pathShape.quadraticCurveTo(pw / 2, -ph / 2, pw / 2, -ph / 2 + pr)
  pathShape.lineTo(pw / 2, ph / 2 - pr)
  pathShape.quadraticCurveTo(pw / 2, ph / 2, pw / 2 - pr, ph / 2)
  pathShape.lineTo(-pw / 2 + pr, ph / 2)
  pathShape.quadraticCurveTo(-pw / 2, ph / 2, -pw / 2, ph / 2 - pr)
  pathShape.lineTo(-pw / 2, -ph / 2 + pr)
  pathShape.quadraticCurveTo(-pw / 2, -ph / 2, -pw / 2 + pr, -ph / 2)
  const pathGeo = new THREE.ShapeGeometry(pathShape, 12)
  const path = mesh(
    scene,
    pathGeo,
    new THREE.MeshStandardMaterial({ map: createDirtTexture(), roughness: 0.72 }),
    [-2, 0.02, 2],
  )
  path.rotation.x = -Math.PI / 2
  path.receiveShadow = true

  // Outbound packed-dirt branches lead toward the future town (east) and forest (north-west).
  const branchMaterial = new THREE.MeshStandardMaterial({ map: createDirtTexture(), roughness: 0.74 })
  const addRoadBranch = (points: THREE.Vector2[], width = 5) => {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(point.x, 0, point.y)))
    const samples = curve.getPoints(Math.max(24, points.length * 16))
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i]!, b = samples[i + 1]!
      const dx = b.x - a.x, dz = b.z - a.z
      const segment = mesh(scene, new THREE.PlaneGeometry(Math.hypot(dx, dz) + 0.08, width), branchMaterial,
        [(a.x + b.x) * 0.5, 0.028, (a.z + b.z) * 0.5])
      segment.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx))
      segment.receiveShadow = true
    }
  }
  // Head west out of the paddock opening, then route south of its fence before turning east.
  addRoadBranch([new THREE.Vector2(-3, 2), new THREE.Vector2(-8, -2), new THREE.Vector2(-8, -14), new THREE.Vector2(25, -15), new THREE.Vector2(62, -15), new THREE.Vector2(108, -15)])
  // Forest branch passes west of the barn/silo and terminates in a dense tree line.
  addRoadBranch([new THREE.Vector2(-3, 2), new THREE.Vector2(-22, 1), new THREE.Vector2(-34, -12), new THREE.Vector2(-55, -30), new THREE.Vector2(-88, -56), new THREE.Vector2(-112, -82)])

  // Distant forest destination: dense reusable farm trees, with staggered rows for depth.
  // Buildings added below form the town destination at the end of the east branch.
  const townMaterials = [0x3498db, 0xf1c40f, 0x2ecc71, 0xe67e22, 0xecf0f1].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.52 }))
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xa6e1fa, emissive: 0x2980b9, emissiveIntensity: 0.25, roughness: 0.18 })
  for (let i = 0; i < 11; i++) {
    const x = 92 + (i % 4) * 8 + (Math.floor(i / 4) % 2) * 3
    const z = -39 + Math.floor(i / 4) * 11
    const width = 5 + (i % 3) * 1.2
    const depth = 5 + ((i + 1) % 3) * 1.1
    const height = 14 + ((i * 17) % 5) * 4
    const building = new THREE.Group()
    building.position.set(x, 0, z)
    const material = townMaterials[i % townMaterials.length]!
    box(building, [width, height, depth], material, [0, height / 2, 0])
    for (let floor = 1; floor < height / 3; floor++) for (const side of [-1, 1]) {
      box(building, [0.7, 1.1, 0.045], windowMat, [side * width * 0.23, floor * 2.7, depth / 2 + 0.025])
    }
    scene.add(building)
  }
  for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) {
    const x = -110 + col * 7 + (row % 2) * 3
    const z = -76 - row * 8
    const tree = createEnvironmentTree(1.0 + ((row * 3 + col) % 4) * 0.18, row * 7 + col)
    tree.position.set(x, 0, z)
    scene.add(tree)
  }

  // Pond with deep center ring, varied natural boulders, lily pads, and bank reeds.
  const pondDeep = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 32),
    new THREE.MeshStandardMaterial({ color: 0x1f7ab8, roughness: 0.12, metalness: 0.22, transparent: true, opacity: 0.86 }),
  )
  pondDeep.rotation.x = -Math.PI / 2
  pondDeep.position.set(13, 0.03, -20)
  scene.add(pondDeep)

  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 40),
    new THREE.MeshStandardMaterial({ color: 0x3498db, roughness: 0.08, metalness: 0.26, transparent: true, opacity: 0.80 }),
  )
  pond.rotation.x = -Math.PI / 2
  pond.position.set(13, 0.045, -20)
  scene.add(pond)

  const rockMatLight = getStoneMaterial(0xb4bac0, 1, 1)
  const rockMatDark = getStoneMaterial(0x8d959c, 1, 1)
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2
    const rDist = 5.45 + ((i * 37) % 10) * 0.06
    const sx = 0.42 + ((i * 19) % 10) * 0.045
    const sy = 0.22 + ((i * 13) % 7) * 0.035
    const sz = 0.36 + ((i * 23) % 10) * 0.04
    const rock = mesh(
      scene,
      new THREE.DodecahedronGeometry(1, 1),
      i % 2 === 0 ? rockMatLight : rockMatDark,
      [13 + Math.cos(a) * rDist, sy * 0.45, -20 + Math.sin(a) * rDist],
    )
    rock.scale.set(sx, sy, sz)
    rock.rotation.set(i * 0.4, i * 0.9, i * 0.2)
  }

  // Floating lily pads on pond.
  const lilyMat = mat(0x2ecc71, 0.52)
  const lotusMat = mat(0xffa6c9, 0.45)
  const lilyCoords: Array<[number, number, number]> = [
    [11.2, -18.5, 0.38], [11.9, -18.1, 0.28], [15.4, -21.2, 0.42], [14.7, -21.9, 0.30], [10.4, -21.4, 0.34],
  ]
  for (let i = 0; i < lilyCoords.length; i++) {
    const [lx, lz, lr] = lilyCoords[i]!
    const pad = mesh(scene, new THREE.CircleGeometry(lr, 14, 0.2, Math.PI * 1.82), lilyMat, [lx, 0.055, lz])
    pad.rotation.x = -Math.PI / 2
    pad.rotation.z = lx * 1.3
    if (i % 2 === 0) mesh(scene, new THREE.SphereGeometry(0.085, 8, 6), lotusMat, [lx + 0.04, 0.095, lz])
  }

  // Bankside cattail reeds.
  const stemMat = mat(0x27ae60, 0.58)
  const cattailMat = mat(0x8b4d2b, 0.62)
  for (const angle of [0.3, 0.55, 1.9, 2.15, 3.6, 3.85, 5.1]) {
    for (let k = 0; k < 3; k++) {
      const a = angle + (k - 1) * 0.06
      const dist = 5.1 + (k % 2) * 0.22
      const h = 1.05 + (k % 3) * 0.22
      const rx = 13 + Math.cos(a) * dist
      const rz = -20 + Math.sin(a) * dist
      cylinder(scene, 0.018, 0.025, h, stemMat, [rx, h * 0.5, rz], 6)
      if (k === 1) cylinder(scene, 0.042, 0.042, 0.22, cattailMat, [rx, h * 0.85, rz], 8)
    }
  }

  // Textured stacked round hay bales bound with dark twine straps.
  const hay = getHayMaterial()
  const twine = mat(0x9c6b28, 0.64)
  for (const [x, y, z] of [[-6.5, 0.6, -4], [-6.5, 0.6, -5.4], [-6.5, 1.7, -4.7]]) {
    const bale = cylinder(scene, 0.6, 0.6, 1.3, hay, [x, y, z], 20)
    bale.rotation.x = Math.PI / 2
    for (const tz of [-0.36, 0.36]) {
      mesh(scene, new THREE.TorusGeometry(0.605, 0.018, 6, 24), twine, [x, y, z + tz])
    }
  }

  // Planked wooden water trough with corner iron straps & glossy water.
  const troughWood = getWoodSidingMaterial(0x9e6334, 2, 1, false)
  const iron = getIronMaterial()
  box(scene, [3.0, 0.52, 0.82], troughWood, [20, 0.26, -7])
  for (const bx of [18.8, 21.2]) {
    box(scene, [0.06, 0.54, 0.86], iron, [bx, 0.27, -7])
  }
  box(scene, [2.82, 0.08, 0.64], new THREE.MeshStandardMaterial({ color: 0x3498db, roughness: 0.08, metalness: 0.24 }), [20, 0.49, -7])

  // Post-and-rail painted wooden pasture fence with clean chamfered caps.
  const fenceMat = getWoodSidingMaterial(0xfbfaf7, 1.5, 1, false)
  const capMat = mat(0xece4d2, 0.54)
  const fenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const length = Math.hypot(x2 - x1, z2 - z1)
    const group = new THREE.Group()
    group.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2)
    group.rotation.y = Math.atan2(x2 - x1, z2 - z1)
    // Main post + sloped cap
    box(group, [0.16, 1.24, 0.16], fenceMat, [0, 0.62, -length / 2])
    box(group, [0.20, 0.06, 0.20], capMat, [0, 1.26, -length / 2])
    // Double horizontal rails
    box(group, [0.08, 0.13, length], fenceMat, [0, 0.44, 0])
    box(group, [0.08, 0.13, length], fenceMat, [0, 0.94, 0])
    scene.add(group)
  }
  for (let x = 3; x < 23; x += 2) { fenceSegment(x, -10, x + 2, -10); fenceSegment(x + 2, 10, x, 10) }
  for (let z = -10; z < 10; z += 2) { fenceSegment(23, z, 23, z + 2); if (z !== 0 && z !== 2) fenceSegment(3, z + 2, 3, z) }

  // Double swinging wooden pasture gate spanning the opening (x = 3, z = 0..4)
  const gateTimber = getWoodSidingMaterial(0xdcb47e, 1.5, 1, false)
  const gates: Array<{
    pivot: THREE.Group
    hingeX: number
    hingeZ: number
    side: 1 | -1
    angle: number
    targetAngle: number
  }> = []

  for (const [hingeZ, dir] of [[0, 1], [4, -1]] as const) {
    // Sturdy end post on each side of the gate opening
    box(scene, [0.22, 1.38, 0.22], fenceMat, [3, 0.69, hingeZ])
    box(scene, [0.26, 0.08, 0.26], capMat, [3, 1.40, hingeZ])

    const pivot = new THREE.Group()
    pivot.position.set(3, 0, hingeZ)
    scene.add(pivot)

    const leafLen = 1.92
    const midZ = dir * (leafLen * 0.5 + 0.04)
    // Iron hinges
    for (const hy of [0.36, 0.94]) {
      box(pivot, [0.12, 0.1, 0.24], iron, [0, hy, dir * 0.12])
    }
    // Top, middle, bottom horizontal rails
    box(pivot, [0.09, 0.12, leafLen], gateTimber, [0, 1.02, midZ])
    box(pivot, [0.08, 0.1, leafLen], gateTimber, [0, 0.64, midZ])
    box(pivot, [0.09, 0.12, leafLen], gateTimber, [0, 0.28, midZ])
    // End vertical stiles
    box(pivot, [0.1, 0.88, 0.1], gateTimber, [0, 0.65, dir * 0.10])
    box(pivot, [0.1, 0.88, 0.1], gateTimber, [0, 0.65, dir * (leafLen - 0.02)])
    // Diagonal brace
    const brace = box(pivot, [0.07, 0.09, 1.92], gateTimber, [0, 0.65, midZ])
    brace.rotation.x = dir * 0.38
    // Latch handle near center meet
    box(pivot, [0.16, 0.14, 0.08], iron, [0, 0.88, dir * (leafLen - 0.04)])

    gates.push({ pivot, hingeX: 3, hingeZ, side: dir, angle: 0, targetAngle: 0 })
  }
  scene.userData.gates = gates

  // Warm outdoor activity lanterns in key farmstead areas so night mode stays cozy and readable.
  const lampPostMat = getWoodSidingMaterial(0x6e472b, 1, 2, false)
  const lampCapMat = iron
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xf5b041,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  })
  const postGeo = new THREE.CylinderGeometry(0.08, 0.11, 2.85, 8)
  const armGeo = new THREE.BoxGeometry(0.62, 0.08, 0.08)
  const capGeo = new THREE.ConeGeometry(0.28, 0.18, 6)
  const bulbGeo = new THREE.BoxGeometry(0.24, 0.28, 0.24)
  const outdoorLights: THREE.PointLight[] = []

  const lampSpots: Array<{ x: number; z: number; rotY: number; intensity: number; distance: number }> = [
    { x: 2.2, z: 4.9, rotY: Math.PI * 0.25, intensity: 6.5, distance: 38 },   // Gerbang paddock
    { x: -1.4, z: -1.1, rotY: Math.PI * 0.5, intensity: 6.0, distance: 36 },  // Jalan utama
    { x: -7.5, z: 4.2, rotY: Math.PI * 0.65, intensity: 6.8, distance: 38 },  // Teras rumah
    { x: -6.2, z: -6.6, rotY: 0, intensity: 7.0, distance: 40 },              // Depan lumbung
    { x: -16.5, z: 6.2, rotY: Math.PI * 0.4, intensity: 5.8, distance: 36 },  // Kandang ayam
    { x: 8.2, z: -15.4, rotY: -Math.PI * 0.25, intensity: 5.8, distance: 36 },// Tepi kolam
    { x: -0.6, z: -17.4, rotY: Math.PI, intensity: 5.5, distance: 34 },       // Kincir angin
    { x: 17.8, z: -6.8, rotY: -Math.PI * 0.5, intensity: 5.8, distance: 36 }, // Bak minum paddock
  ]

  for (const spot of lampSpots) {
    const g = new THREE.Group()
    g.position.set(spot.x, 0, spot.z)
    g.rotation.y = spot.rotY
    const post = mesh(g, postGeo, lampPostMat, [0, 1.425, 0])
    post.castShadow = false
    const arm = mesh(g, armGeo, lampPostMat, [0.24, 2.74, 0])
    arm.castShadow = false
    const cap = mesh(g, capGeo, lampCapMat, [0.46, 2.66, 0])
    cap.castShadow = false
    const bulb = mesh(g, bulbGeo, lampBulbMat, [0.46, 2.44, 0])
    bulb.castShadow = false
    scene.add(g)

    const pt = new THREE.PointLight(0xffcb78, 0, spot.distance, 0.9)
    pt.position.set(spot.x, 2.75, spot.z)
    pt.userData.nightIntensity = spot.intensity
    scene.add(pt)
    outdoorLights.push(pt)
  }
  scene.userData.outdoorLights = outdoorLights
}
