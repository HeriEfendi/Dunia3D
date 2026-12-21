import * as THREE from 'three'
import { box, cylinder, mat, mesh } from './shared'
import {
  getHayMaterial,
  getIronMaterial,
  getStoneMaterial,
  getWoodSidingMaterial,
} from './buildings/materials'

function createGrassTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256
  const colorCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  colorCanvas.width = colorCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size
  const ctx = colorCanvas.getContext('2d')!
  const btx = bumpCanvas.getContext('2d')!

  ctx.fillStyle = '#5a8f40'
  ctx.fillRect(0, 0, size, size)
  btx.fillStyle = '#808080'
  btx.fillRect(0, 0, size, size)

  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Soft organic turf blotches
  for (let i = 0; i < 65; i++) {
    const x = random() * size, y = random() * size, r = 16 + random() * 34
    ctx.fillStyle = random() > 0.5 ? 'rgba(72,118,46,0.22)' : 'rgba(116,158,68,0.18)'
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  // Fine grass blades
  for (let i = 0; i < 3800; i++) {
    const x = random() * size, y = random() * size
    const h = 2 + random() * 4
    ctx.fillStyle = `hsl(${86 + random() * 32},${36 + random() * 26}%,${24 + random() * 24}%)`
    ctx.fillRect(x, y, 1.5, h)
    const bv = Math.round(98 + random() * 68)
    btx.fillStyle = `rgb(${bv},${bv},${bv})`
    btx.fillRect(x, y, 1.5, h)
  }
  // Tiny subtle wildflower flecks (clover/daisy)
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = random() > 0.35 ? 'rgba(245,242,220,0.65)' : 'rgba(235,205,78,0.6)'
    ctx.fillRect(random() * size, random() * size, 2, 2)
  }

  const map = new THREE.CanvasTexture(colorCanvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(42, 42)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(42, 42)
  return { map, bumpMap }
}

function createDirtTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#a2855c'
  ctx.fillRect(0, 0, size, size)
  let seed = 79
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(130,100,64,0.32)' : 'rgba(188,162,122,0.28)'
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 1)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Build the grounded peternakan terrain, pond with reeds/lilies, hay bales, trough, and post-and-rail fence. */
export function addPeternakanEnvironment(scene: THREE.Scene): void {
  const { map: grassMap, bumpMap: grassBump } = createGrassTextures()
  const ground = mesh(
    scene,
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ map: grassMap, bumpMap: grassBump, bumpScale: 0.03, roughness: 1 }),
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
    new THREE.MeshStandardMaterial({ map: createDirtTexture(), roughness: 0.96 }),
    [-2, 0.02, 2],
  )
  path.rotation.x = -Math.PI / 2
  path.receiveShadow = true

  // Pond with deep center ring, varied natural boulders, lily pads, and bank reeds.
  const pondDeep = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e5c7a, roughness: 0.12, metalness: 0.28, transparent: true, opacity: 0.85 }),
  )
  pondDeep.rotation.x = -Math.PI / 2
  pondDeep.position.set(13, 0.03, -20)
  scene.add(pondDeep)

  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 40),
    new THREE.MeshStandardMaterial({ color: 0x358bb2, roughness: 0.08, metalness: 0.34, transparent: true, opacity: 0.78 }),
  )
  pond.rotation.x = -Math.PI / 2
  pond.position.set(13, 0.045, -20)
  scene.add(pond)

  const rockMatLight = getStoneMaterial(0x90928d, 1, 1)
  const rockMatDark = getStoneMaterial(0x6e716d, 1, 1)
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
  const lilyMat = mat(0x3a7a34, 0.7)
  const lilyCoords: Array<[number, number, number]> = [
    [11.2, -18.5, 0.38], [11.9, -18.1, 0.28], [15.4, -21.2, 0.42], [14.7, -21.9, 0.30], [10.4, -21.4, 0.34],
  ]
  for (const [lx, lz, lr] of lilyCoords) {
    const pad = mesh(scene, new THREE.CircleGeometry(lr, 14, 0.2, Math.PI * 1.82), lilyMat, [lx, 0.055, lz])
    pad.rotation.x = -Math.PI / 2
    pad.rotation.z = lx * 1.3
  }

  // Bankside cattail reeds.
  const stemMat = mat(0x4a7532, 0.9)
  const cattailMat = mat(0x57331e, 0.95)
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
  const twine = mat(0x6d522b, 0.95)
  for (const [x, y, z] of [[-6.5, 0.6, -4], [-6.5, 0.6, -5.4], [-6.5, 1.7, -4.7]]) {
    const bale = cylinder(scene, 0.6, 0.6, 1.3, hay, [x, y, z], 20)
    bale.rotation.x = Math.PI / 2
    for (const tz of [-0.36, 0.36]) {
      mesh(scene, new THREE.TorusGeometry(0.605, 0.018, 6, 24), twine, [x, y, z + tz])
    }
  }

  // Planked wooden water trough with corner iron straps & glossy water.
  const troughWood = getWoodSidingMaterial(0x7c5130, 2, 1, false)
  const iron = getIronMaterial()
  box(scene, [3.0, 0.52, 0.82], troughWood, [20, 0.26, -7])
  for (const bx of [18.8, 21.2]) {
    box(scene, [0.06, 0.54, 0.86], iron, [bx, 0.27, -7])
  }
  box(scene, [2.82, 0.08, 0.64], new THREE.MeshStandardMaterial({ color: 0x3b96be, roughness: 0.08, metalness: 0.28 }), [20, 0.49, -7])

  // Post-and-rail painted wooden pasture fence with chamfered post caps.
  const fenceMat = getWoodSidingMaterial(0xefe8da, 1.5, 1, false)
  const capMat = mat(0xded5c2, 0.88)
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
}
