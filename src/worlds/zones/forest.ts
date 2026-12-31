import * as THREE from 'three'
import { solidMat } from '../../assets/animals/cartoon'
import { createInstancedGroup, mergeStaticByMaterial } from '../../assets/core'
import {
  addGableWall,
  addPitchedRoof,
  addWindow,
  getRoofMaterial,
  getWoodSidingMaterial,
} from '../../assets/buildings'
import { createDirtTexture, createGrassTextures } from '../../assets/environment'
import {
  createCartoonHuman,
  type CartoonHumanProfile,
} from '../../assets/humanoid'
import {
  createBushCluster,
  createFlaredTrunk,
  createScallopedCone,
} from '../../assets/plants'
import { createZoneSilhouette } from './silhouette'
import type { WorldZoneDef, ZoneRuntimeEntry } from './types'
import { ForestWildlifeSystem } from './wildlife'

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function createSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#6f4a2a'
  ctx.fillRect(0, 0, 512, 192)
  ctx.strokeStyle = '#3e2612'
  ctx.lineWidth = 14
  ctx.strokeRect(10, 10, 492, 172)
  ctx.fillStyle = '#f8efd8'
  ctx.textAlign = 'center'
  ctx.font = 'bold 46px sans-serif'
  ctx.fillText(title, 256, 86)
  ctx.fillStyle = '#e7d09c'
  ctx.font = '600 28px sans-serif'
  ctx.fillText(subtitle, 256, 138)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createTargetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const rings: Array<[number, string]> = [
    [122, '#efe6cf'],
    [98, '#2b2d42'],
    [72, '#3498db'],
    [46, '#e74c3c'],
    [22, '#f1c40f'],
  ]
  for (const [r, color] of rings) {
    ctx.beginPath()
    ctx.arc(128, 128, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function addHuntingLodge(parent: THREE.Object3D): void {
  const lodge = new THREE.Group()
  lodge.position.set(-4, 0, -9)
  parent.add(lodge)

  const wallMat = getWoodSidingMaterial(0x8a5a32, 2, 1)
  const roofMat = getRoofMaterial('shingle', 0x4b5d3f)
  const trimMat = solidMat('#4d3019', 0.85)
  const stoneMat = solidMat('#7c8280', 0.9)

  // Stone foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 5.4), stoneMat)
  base.position.y = 0.225
  base.receiveShadow = true
  lodge.add(base)

  // Cabin walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.0, 4.8), wallMat)
  body.position.y = 1.95
  body.castShadow = true
  body.receiveShadow = true
  lodge.add(body)

  // Gable & pitched roof
  addGableWall(lodge, [[-3.3, 0], [3.3, 0], [0, 1.9]], 4.8, 3.45, wallMat)
  addPitchedRoof(lodge, {
    halfSpan: 3.3,
    rise: 1.9,
    depth: 4.8,
    yBase: 3.45,
    overhangX: 0.5,
    overhangZ: 0.95,
    roofMat,
    fasciaMat: trimMat,
    ridgeMat: trimMat,
  })

  // Front wooden porch & posts
  const porch = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 1.9), trimMat)
  porch.position.set(0, 0.34, 3.25)
  porch.receiveShadow = true
  lodge.add(porch)
  for (const px of [-2.9, 2.9]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), trimMat)
    post.position.set(px, 1.8, 4.0)
    post.castShadow = true
    lodge.add(post)
  }

  // Door & windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.14), solidMat('#503118', 0.85))
  door.position.set(0, 1.48, 2.42)
  lodge.add(door)
  addWindow(lodge, 1.1, 0.95, [-1.95, 2.0, 2.42], 0, 0xe8dcc4, 0x3b5332)
  addWindow(lodge, 1.1, 0.95, [1.95, 2.0, 2.42], 0, 0xe8dcc4, 0x3b5332)
  addWindow(lodge, 1.1, 0.95, [-3.32, 2.0, 0], -Math.PI / 2, 0xe8dcc4, 0x3b5332)
  addWindow(lodge, 1.1, 0.95, [3.32, 2.0, 0], Math.PI / 2, 0xe8dcc4, 0x3b5332)

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.6, 0.75), stoneMat)
  chimney.position.set(2.1, 4.65, -1.2)
  chimney.castShadow = true
  lodge.add(chimney)

  // Hanging lantern on porch
  const lantern = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 1.2 }),
  )
  lantern.position.set(1.25, 2.65, 3.85)
  lodge.add(lantern)

  // Crates on porch side
  const crateMat = solidMat('#9a6d3c', 0.85)
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), crateMat)
  crate1.position.set(-2.3, 0.88, 3.25)
  crate1.castShadow = true
  lodge.add(crate1)
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), solidMat('#b0804b', 0.85))
  crate2.position.set(-2.15, 1.6, 3.25)
  crate2.rotation.y = 0.28
  crate2.castShadow = true
  lodge.add(crate2)

  mergeStaticByMaterial(lodge)
}

function addTargetStand(parent: THREE.Object3D, x: number, z: number, rotY = 0): void {
  const stand = new THREE.Group()
  stand.position.set(x, 0, z)
  stand.rotation.y = rotY
  const wood = solidMat('#6e4726', 0.88)
  for (const sx of [-0.55, 0.55]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), wood)
    leg.position.set(sx, 0.85, 0)
    leg.castShadow = true
    stand.add(leg)
  }
  const board = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.18, 16), solidMat('#d4b270', 0.9))
  board.rotation.x = Math.PI / 2
  board.position.set(0, 1.35, 0.04)
  board.castShadow = true
  stand.add(board)

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 16),
    new THREE.MeshLambertMaterial({ map: createTargetTexture() }),
  )
  face.position.set(0, 1.35, 0.14)
  stand.add(face)
  mergeStaticByMaterial(stand)
  parent.add(stand)
}

function addForestRanger(parent: THREE.Object3D): THREE.Group {
  const profile: CartoonHumanProfile = {
    assetId: 'ranger_bima',
    name: 'Penjaga Hutan Bima',
    skinColor: '#e2b187',
    hairColor: '#3b2616',
    hairStyle: 'short',
    shirtColor: '#3e623d',
    pantsColor: '#5c4732',
    shoesColor: '#2f2419',
    hat: 'caping',
    hatColor: '#6d5432',
    hatBandColor: '#2d472c',
  }
  const ranger = createCartoonHuman(profile)
  ranger.position.set(-1.2, 0, -2.5)
  ranger.rotation.y = Math.PI * 0.25
  parent.add(ranger)
  return ranger
}

/**
 * Hunting Forest Zone (Hutan Berburu):
 * West of the farmstead/terraces/irrigation loop at center [-168, 0].
 * Stage 1 lays out the lodge, campfire, practice targets, dense forest perimeter,
 * and open hunting glades ready for Stage 2 wild animals & weapons.
 */
export function createForestZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = `Zone_${def.id}`
  detail.position.set(def.center[0], 0, def.center[1])

  const rand = createSeededRandom(20261229)

  // Forest floor meadow & clearing
  const { map: grassMap } = createGrassTextures()
  const floorMat = new THREE.MeshLambertMaterial({
    map: grassMap,
    color: 0x5b8f4d,
  })
  const floor = new THREE.Mesh(new THREE.CircleGeometry(56, 36), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.008
  floor.receiveShadow = true
  detail.add(floor)

  // Dirt clearing around the hunting camp & entrance trail
  const dirtMat = new THREE.MeshLambertMaterial({
    map: createDirtTexture(2, 2, 113),
    color: 0xb7996e,
  })
  const clearing = new THREE.Mesh(new THREE.CircleGeometry(12.5, 24), dirtMat)
  clearing.rotation.x = -Math.PI / 2
  clearing.position.set(-1, 0.018, 0)
  clearing.receiveShadow = true
  detail.add(clearing)

  const entranceTrail = new THREE.Mesh(new THREE.PlaneGeometry(34, 4.4), dirtMat)
  entranceTrail.rotation.x = -Math.PI / 2
  entranceTrail.position.set(22, 0.02, 0)
  entranceTrail.receiveShadow = true
  detail.add(entranceTrail)

  // Hunting lodge & practice targets
  addHuntingLodge(detail)
  addTargetStand(detail, 7.5, -7.2, -0.45)
  addTargetStand(detail, 9.6, -4.6, -0.75)

  // Welcome signboard at east entrance
  const signGroup = new THREE.Group()
  signGroup.position.set(16.5, 0, -4.2)
  signGroup.rotation.y = Math.PI * 0.42
  const postMat = solidMat('#5b3b1f', 0.9)
  for (const px of [-1.0, 1.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), postMat)
    post.position.set(px, 1.1, 0)
    post.castShadow = true
    signGroup.add(post)
  }
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.0, 0.14),
    new THREE.MeshLambertMaterial({ map: createSignTexture('HUTAN BERBURU', 'Area Satwa Liar') }),
  )
  board.position.y = 1.95
  board.castShadow = true
  signGroup.add(board)
  mergeStaticByMaterial(signGroup)
  detail.add(signGroup)

  // Campfire ring with animated ember glow
  const fireGroup = new THREE.Group()
  fireGroup.position.set(1.8, 0, 1.8)
  const stoneMat = solidMat('#6e7372', 0.9)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat)
    rock.position.set(Math.cos(a) * 0.82, 0.16, Math.sin(a) * 0.82)
    rock.scale.set(1.2, 0.72, 1.0)
    fireGroup.add(rock)
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 7), solidMat('#54341a', 0.9))
    log.position.y = 0.14
    log.rotation.z = Math.PI / 2
    log.rotation.y = (i * Math.PI) / 3
    fireGroup.add(log)
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.72, 7),
    new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: 0xff5a00,
      emissiveIntensity: 1.6,
      roughness: 0.4,
    }),
  )
  flame.position.y = 0.45
  fireGroup.add(flame)
  const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 2.3, 8), solidMat('#6c4324', 0.9))
  bench.position.set(0, 0.28, 2.15)
  bench.rotation.z = Math.PI / 2
  bench.castShadow = true
  fireGroup.add(bench)
  detail.add(fireGroup)

  // Ranger NPC near the lodge
  addForestRanger(detail)

  // Wild animals & simple AI (Stage 2)
  const wildlife = new ForestWildlifeSystem()
  detail.add(wildlife.group)

  // Tree & prop materials
  const barkMat = solidMat('#5f4229', 0.92)
  const pineMats = [solidMat('#285433', 0.88), solidMat('#31663c', 0.86), solidMat('#3d7a47', 0.85)]
  const leafMats = [solidMat('#4b8338', 0.86), solidMat('#609944', 0.85), solidMat('#3d6e2e', 0.88)]
  const rockMat = solidMat('#767f78', 0.92)
  const capMat = solidMat('#c0392b', 0.75)

  const obstacleCircles: Array<[number, number, number]> = [
    [1.8, 1.8, 0.95], // campfire
    [16.5, -4.2, 1.1], // sign
    [7.5, -7.2, 0.75], // target 1
    [9.6, -4.6, 0.75], // target 2
  ]

  // Deterministic forest ring & glade trees (instanced so dozens of trees cost only a few draw calls)
  const placedTrees: Array<[number, number]> = []
  const pineTrunkMatrices: THREE.Matrix4[] = []
  const pineTier1Matrices: THREE.Matrix4[] = []
  const pineTier2Matrices: THREE.Matrix4[] = []
  const pineTier3Matrices: THREE.Matrix4[] = []
  const broadTrunkMatrices: THREE.Matrix4[] = []
  const broadCanopyMatrices: [THREE.Matrix4[], THREE.Matrix4[], THREE.Matrix4[]] = [[], [], []]
  const tmpPos = new THREE.Vector3()
  const tmpQuat = new THREE.Quaternion()
  const tmpEuler = new THREE.Euler()
  const tmpScale = new THREE.Vector3()

  for (let i = 0; i < 95; i++) {
    const angle = rand() * Math.PI * 2
    const radius = 15.5 + rand() * 36.5
    const tx = Math.cos(angle) * radius
    const tz = Math.sin(angle) * radius

    // Keep eastern road corridor clear
    if (tx > 6 && Math.abs(tz) < 5.5) continue
    // Keep lodge & target area clear
    if (tx > -11 && tx < 13 && tz > -16 && tz < 6) continue
    // Keep comfortable spacing between trunks
    if (placedTrees.some(([px, pz]) => Math.hypot(px - tx, pz - tz) < 4.4)) continue

    placedTrees.push([tx, tz])
    const s = 0.88 + rand() * 0.58
    if (rand() < 0.68) {
      pineTrunkMatrices.push(new THREE.Matrix4().compose(tmpPos.set(tx, 1.55 * s, tz), tmpQuat.identity(), tmpScale.set(s, s, s)))
      pineTier1Matrices.push(new THREE.Matrix4().compose(tmpPos.set(tx, 3.2 * s, tz), tmpQuat.identity(), tmpScale.set(s, s, s)))
      pineTier2Matrices.push(new THREE.Matrix4().compose(tmpPos.set(tx, 4.65 * s, tz), tmpQuat.identity(), tmpScale.set(s, s, s)))
      pineTier3Matrices.push(new THREE.Matrix4().compose(tmpPos.set(tx, 5.95 * s, tz), tmpQuat.identity(), tmpScale.set(s, s, s)))
    } else {
      broadTrunkMatrices.push(new THREE.Matrix4().compose(tmpPos.set(tx, 1.35 * s, tz), tmpQuat.identity(), tmpScale.set(s, s, s)))
      const clusters: Array<{ pos: [number, number, number]; scale: [number, number, number]; matIndex: number }> = [
        { pos: [0, 3.6, 0], scale: [1.55, 1.25, 1.5], matIndex: 0 },
        { pos: [0.95, 3.2, 0.5], scale: [1.1, 0.9, 1.0], matIndex: 1 },
        { pos: [-0.9, 3.3, -0.45], scale: [1.05, 0.9, 1.1], matIndex: 2 },
        { pos: [0.1, 4.45, -0.2], scale: [1.0, 0.8, 0.95], matIndex: 1 },
      ]
      for (const c of clusters) {
        tmpEuler.set(c.pos[0] * 0.4, c.pos[2] * 0.6, c.pos[1] * 0.2)
        tmpQuat.setFromEuler(tmpEuler)
        broadCanopyMatrices[c.matIndex]!.push(
          new THREE.Matrix4().compose(
            tmpPos.set(tx + c.pos[0] * s, c.pos[1] * s, tz + c.pos[2] * s),
            tmpQuat,
            tmpScale.set(c.scale[0] * s, c.scale[1] * s, c.scale[2] * s),
          ),
        )
      }
    }
    obstacleCircles.push([tx, tz, 0.55 * s])
  }

  if (pineTrunkMatrices.length > 0) {
    const pineTrunkGeo = createFlaredTrunk(3.1, 0.2, 0.34, barkMat).geometry
    detail.add(createInstancedGroup(pineTrunkGeo, barkMat, pineTrunkMatrices, { name: 'ForestPineTrunks' }))
    detail.add(createInstancedGroup(createScallopedCone(2.15, 2.7, 9, 6, 0.24), pineMats[0]!, pineTier1Matrices, { name: 'ForestPineTier1' }))
    detail.add(createInstancedGroup(createScallopedCone(1.65, 2.3, 9, 5, 0.2), pineMats[1]!, pineTier2Matrices, { name: 'ForestPineTier2' }))
    detail.add(createInstancedGroup(createScallopedCone(1.08, 1.85, 8, 5, 0.14), pineMats[2]!, pineTier3Matrices, { name: 'ForestPineTier3' }))
  }
  if (broadTrunkMatrices.length > 0) {
    const broadTrunkGeo = createFlaredTrunk(2.7, 0.22, 0.36, barkMat).geometry
    const canopyGeo = new THREE.IcosahedronGeometry(1, 1)
    detail.add(createInstancedGroup(broadTrunkGeo, barkMat, broadTrunkMatrices, { name: 'ForestBroadTrunks' }))
    for (let m = 0; m < 3; m++) {
      if (broadCanopyMatrices[m]!.length > 0) {
        detail.add(createInstancedGroup(canopyGeo, leafMats[m]!, broadCanopyMatrices[m]!, { name: `ForestBroadCanopy${m}` }))
      }
    }
  }

  // Mossy boulders, bushes, and forest mushrooms (instanced for rocks & mushrooms)
  const rockMatrices: THREE.Matrix4[] = []
  const mushStemMatrices: THREE.Matrix4[] = []
  const mushCapMatrices: THREE.Matrix4[] = []
  for (let i = 0; i < 24; i++) {
    const angle = rand() * Math.PI * 2
    const radius = 13 + rand() * 33
    const rx = Math.cos(angle) * radius
    const rz = Math.sin(angle) * radius
    if (rx > 6 && Math.abs(rz) < 5) continue

    if (i % 3 === 0) {
      const rockScale = 0.65 + rand() * 0.65
      tmpEuler.set(0, rand() * Math.PI, 0)
      tmpQuat.setFromEuler(tmpEuler)
      rockMatrices.push(
        new THREE.Matrix4().compose(
          tmpPos.set(rx, 0.35, rz),
          tmpQuat,
          tmpScale.set(rockScale * 1.2, rockScale * 0.72, rockScale * 1.0),
        ),
      )
      obstacleCircles.push([rx, rz, 0.85])
    } else {
      const bush = createBushCluster(0.75 + rand() * 0.45, i % 2 === 0 ? '#4b8338' : '#3d6e2e')
      bush.position.set(rx, 0, rz)
      mergeStaticByMaterial(bush)
      detail.add(bush)
    }
  }
  if (rockMatrices.length > 0) {
    detail.add(createInstancedGroup(new THREE.DodecahedronGeometry(1, 0), rockMat, rockMatrices, { name: 'ForestRocks' }))
  }

  for (let i = 0; i < 18; i++) {
    const angle = rand() * Math.PI * 2
    const radius = 9 + rand() * 28
    const mx = Math.cos(angle) * radius
    const mz = Math.sin(angle) * radius
    if (mx > 6 && Math.abs(mz) < 4) continue
    tmpQuat.identity()
    mushStemMatrices.push(new THREE.Matrix4().compose(tmpPos.set(mx, 0.11, mz), tmpQuat, tmpScale.set(1, 1, 1)))
    mushCapMatrices.push(new THREE.Matrix4().compose(tmpPos.set(mx, 0.28, mz), tmpQuat, tmpScale.set(1, 1, 1)))
  }
  if (mushStemMatrices.length > 0) {
    detail.add(createInstancedGroup(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 6), solidMat('#f1e8d8', 0.85), mushStemMatrices, { name: 'ForestMushStems', castShadow: false }))
    detail.add(createInstancedGroup(new THREE.ConeGeometry(0.18, 0.16, 7), capMat, mushCapMatrices, { name: 'ForestMushCaps', castShadow: false }))
  }

  // Lightweight distant silhouette
  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { kind: 'box', size: [7.2, 4.2, 5.4], pos: [-4, 2.1, -9] },
    { kind: 'cone', size: [5.5, 9.5, 5.5], pos: [-16, 4.7, -14] },
    { kind: 'cone', size: [6.2, 11.0, 6.2], pos: [-22, 5.5, 8] },
    { kind: 'cone', size: [5.8, 10.2, 5.8], pos: [10, 5.1, -18] },
    { kind: 'cone', size: [6.0, 10.5, 6.0], pos: [12, 5.2, 18] },
    { kind: 'cone', size: [5.4, 9.2, 5.4], pos: [-12, 4.6, 20] },
    { kind: 'cone', size: [6.4, 11.4, 6.4], pos: [-28, 5.7, -2] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  // Offset obstacles into world space
  const obstacles = {
    boxes: [
      [def.center[0] - 7.8, def.center[1] - 11.9, def.center[0] - 0.2, def.center[1] - 5.2] as [number, number, number, number],
    ],
    circles: obstacleCircles.map(([cx, cz, r]) => [def.center[0] + cx, def.center[1] + cz, r] as [number, number, number]),
  }

  let flameTime = 0
  return {
    id: def.id,
    detail,
    silhouette,
    obstacles,
    wildlife,
    update: (delta: number, playerX?: number, playerZ?: number) => {
      flameTime += delta
      const s = 0.9 + Math.sin(flameTime * 11) * 0.1 + Math.sin(flameTime * 19) * 0.05
      flame.scale.set(s, 0.92 + Math.cos(flameTime * 14) * 0.14, s)
      const localX = playerX !== undefined ? playerX - def.center[0] : undefined
      const localZ = playerZ !== undefined ? playerZ - def.center[1] : undefined
      wildlife.update(delta, localX, localZ)
    },
  }
}
