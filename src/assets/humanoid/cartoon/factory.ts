import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeCanvasTexture } from '../../core/canvas'
import { attachBlobShadow, makeSurfaceMaterial } from '../../core/performance'
import { makeFabricMaterial } from '../materials/fabric'
import type { FabricKind } from '../materials/fabric'
import {
  ALL_FACE_EXPRESSION_IDS,
  TALK_SEQUENCES,
  type FaceExpressionId,
  type FaceGender,
  type TalkSequenceStyle,
} from './expressions'
import { getCartoonFaceTextures, type CartoonExpression } from './face'

export type CartoonPose = 'idle' | 'greet' | 'explain' | 'working' | 'laugh' | 'highfive' | 'hug' | 'gift' | 'carry' | 'sit' | 'milk'

export type CartoonHairStyle =
  | 'short'
  | 'side_part'
  | 'buzz'
  | 'spiky'
  | 'curly'
  | 'pompadour'
  | 'long'
  | 'ponytail'
  | 'bun'
  | 'bob'
  | 'twin_tails'
  | 'braid'

export interface CartoonHumanProfile {
  name: string
  assetId?: string
  scale?: number
  skinColor: string
  gender?: FaceGender
  hairColor: string
  hairStyle: CartoonHairStyle
  eyeColor?: string
  browColor?: string
  lipColor?: string
  stubble?: boolean
  blush?: boolean
  lashes?: boolean
  smile?: 'smile' | 'grin' | 'neutral'
  expression?: CartoonExpression
  shirtColor: string
  shirtKind?: FabricKind
  pantsColor: string
  pantsKind?: FabricKind
  shoesColor?: string
  beltColor?: string
  gloveColor?: string
  handStyle?: 'mitten' | 'block' | 'lego-c'
  overalls?: boolean
  overallsColor?: string
  scarf?: boolean
  scarfColor?: string
  pocket?: boolean
  hat?: 'straw' | 'caping' | 'none'
  hatColor?: string
  hatBandColor?: string
  build?: 'regular' | 'slim' | 'broad'
}

const geoCache = new Map<string, THREE.BufferGeometry>()
const matCache = new Map<string, THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>()

function roundedBox(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  const key = `rb:${w}:${h}:${d}:${segments}:${radius}`
  let geo = geoCache.get(key)
  if (!geo) {
    geo = new RoundedBoxGeometry(w, h, d, segments, radius)
    geoCache.set(key, geo)
  }
  return geo
}

function solidMat(color: string, roughness = 0.56, metalness = 0): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const key = `sm:${color}:${roughness}:${metalness}`
  let mat = matCache.get(key)
  if (!mat) {
    mat = makeSurfaceMaterial({ color, roughness, metalness })
    matCache.set(key, mat)
  }
  return mat
}

let fingerLinesMat: THREE.MeshStandardMaterial | undefined

function getFingerLinesMaterial(): THREE.MeshStandardMaterial {
  if (fingerLinesMat) return fingerLinesMat
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')
  ctx.clearRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(35, 25, 20, 0.88)'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  for (const x of [size * 0.25, size * 0.5, size * 0.75]) {
    ctx.beginPath()
    ctx.moveTo(x, size * 0.14)
    ctx.lineTo(x, size * 0.88)
    ctx.stroke()
  }
  fingerLinesMat = new THREE.MeshStandardMaterial({
    map: makeCanvasTexture(canvas, 1, 1),
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.7,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  return fingerLinesMat
}

function addMittenHand(
  pivot: THREE.Object3D,
  armW: number,
  side: number,
  isFemale: boolean,
  handMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
): void {
  const s = isFemale ? 0.90 : 1.0
  const handGroup = new THREE.Group()
  handGroup.position.set(0, -0.39, 0.0)
  pivot.add(handGroup)

  const palmW = armW * 0.80
  const palmH = 0.145 * s
  const palmD = 0.145 * s

  // Rounded wrist + palm + joined 4-finger block
  addBox(handGroup, palmW, 0.055 * s, palmD * 0.96, 1, 0.02 * s, handMat, 0, -0.015 * s, 0)
  addBox(handGroup, palmW * 1.04, palmH, palmD, 2, 0.042 * s, handMat, 0, -0.078 * s, 0.005)

  // Mirrored thumb tucked slightly inward & forward
  const thumb = addBox(
    handGroup,
    0.052 * s,
    0.088 * s,
    0.062 * s,
    1,
    0.022 * s,
    handMat,
    -side * (palmW * 0.56),
    -0.065 * s,
    0.032 * s,
  )
  thumb.rotation.z = -side * 0.36
  thumb.rotation.x = -0.25

  // Flat transparent sticker decal for the 3 finger separator lines (tucked inside flat face)
  const decalMat = getFingerLinesMaterial()
  const decalW = palmW * 0.66
  const decalH = palmH * 0.36
  const decalY = -0.082 * s
  const decalGeoKey = `fline:${decalW}:${decalH}`
  let decalGeo = geoCache.get(decalGeoKey)
  if (!decalGeo) {
    decalGeo = new THREE.PlaneGeometry(decalW, decalH)
    geoCache.set(decalGeoKey, decalGeo)
  }

  const frontDecal = new THREE.Mesh(decalGeo, decalMat)
  frontDecal.position.set(0, decalY, 0.005 + palmD * 0.5 + 0.0005)
  frontDecal.receiveShadow = true
  handGroup.add(frontDecal)

  const backDecal = new THREE.Mesh(decalGeo, decalMat)
  backDecal.position.set(0, decalY, 0.005 - palmD * 0.5 - 0.0005)
  backDecal.rotation.y = Math.PI
  backDecal.receiveShadow = true
  handGroup.add(backDecal)
}

function getCapingGeo(kind: 'outer' | 'rim' | 'cap'): THREE.BufferGeometry {
  const key = `caping:${kind}`
  let geo = geoCache.get(key)
  if (!geo) {
    geo = kind === 'outer'
      ? new THREE.ConeGeometry(0.46, 0.25, 18, 1)
      : kind === 'rim'
        ? new THREE.TorusGeometry(0.45, 0.022, 6, 18)
        : new THREE.CylinderGeometry(0.24, 0.26, 0.06, 14)
    geoCache.set(key, geo)
  }
  return geo
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  segments: number,
  radius: number,
  material: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, segments, radius), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = castShadow
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function addCartoonStrawHat(head: THREE.Object3D, hatColor: string, bandColor: string): void {
  const hat = new THREE.Group()
  hat.name = 'CartoonStrawHat'
  hat.position.set(0, 0.21, -0.01)
  hat.rotation.x = -0.05
  head.add(hat)

  const straw = makeFabricMaterial('straw', hatColor)
  const band = solidMat(bandColor, 0.85)

  // Solid rounded brim (zero z-fighting!)
  const brim = new THREE.Mesh(roundedBox(0.70, 0.045, 0.70, 2, 0.02), straw)
  brim.scale.set(1.0, 1.0, 1.04)
  brim.castShadow = true
  brim.receiveShadow = true
  hat.add(brim)

  // Soft slightly-curved rim edge cylinder for friendly farm silhouette
  const crown = new THREE.Mesh(roundedBox(0.42, 0.20, 0.43, 2, 0.065), straw)
  crown.position.set(0, 0.11, 0)
  crown.castShadow = true
  crown.receiveShadow = true
  hat.add(crown)

  // Ribbon band
  const ribbon = new THREE.Mesh(roundedBox(0.435, 0.052, 0.445, 1, 0.018), band)
  ribbon.position.set(0, 0.046, 0)
  ribbon.castShadow = true
  hat.add(ribbon)
}

function addCartoonCapingHat(head: THREE.Object3D, hatColor: string, bandColor: string): void {
  const hat = new THREE.Group()
  hat.name = 'CartoonCapingHat'
  hat.position.set(0, 0.20, -0.005)
  hat.rotation.x = -0.04
  head.add(hat)

  const straw = makeFabricMaterial('straw', hatColor)
  const strawDouble = straw.clone()
  strawDouble.side = THREE.DoubleSide
  const rimMat = solidMat(bandColor, 0.62)

  // Conical woven bamboo hat (caping) with clean thickness rim
  const cone = new THREE.Mesh(getCapingGeo('outer'), strawDouble)
  cone.position.set(0, 0.12, 0)
  cone.castShadow = true
  cone.receiveShadow = true
  hat.add(cone)

  const rim = new THREE.Mesh(getCapingGeo('rim'), rimMat)
  rim.rotation.x = Math.PI / 2
  rim.position.set(0, 0.0, 0)
  rim.castShadow = true
  hat.add(rim)

  const innerCap = new THREE.Mesh(getCapingGeo('cap'), rimMat)
  innerCap.position.set(0, 0.025, 0)
  hat.add(innerCap)
}

function addCartoonHair(head: THREE.Object3D, style: CartoonHairStyle, color: string): void {
  const hairMat = solidMat(color, 0.86)
  // Base top cap (buzz cut sits slightly lower/tighter on the head)
  if (style === 'buzz') {
    addBox(head, 0.415, 0.105, 0.405, 2, 0.045, hairMat, 0, 0.155, -0.01)
    addBox(head, 0.41, 0.21, 0.10, 1, 0.035, hairMat, 0, 0.055, -0.165)
    addBox(head, 0.045, 0.15, 0.17, 1, 0.018, hairMat, -0.195, 0.085, -0.035)
    addBox(head, 0.045, 0.15, 0.17, 1, 0.018, hairMat, 0.195, 0.085, -0.035)
    return
  }

  // Standard top cap, back volume, and temple frames
  addBox(head, 0.435, 0.15, 0.425, 2, 0.055, hairMat, 0, 0.155, -0.015)
  addBox(head, 0.43, 0.26, 0.13, 1, 0.04, hairMat, 0, 0.04, -0.165)
  addBox(head, 0.06, 0.19, 0.20, 1, 0.02, hairMat, -0.195, 0.075, -0.04)
  addBox(head, 0.06, 0.19, 0.20, 1, 0.02, hairMat, 0.195, 0.075, -0.04)

  // Front bangs tailored per style
  if (style === 'side_part') {
    const leftSweep = addBox(head, 0.23, 0.095, 0.10, 1, 0.032, hairMat, -0.075, 0.172, 0.172)
    leftSweep.rotation.z = 0.14
    const rightSweep = addBox(head, 0.15, 0.08, 0.095, 1, 0.028, hairMat, 0.105, 0.18, 0.17)
    rightSweep.rotation.z = -0.18
    // Extra crest on parted side
    addBox(head, 0.22, 0.07, 0.26, 1, 0.03, hairMat, -0.07, 0.22, 0.02)
  } else if (style === 'spiky') {
    addBox(head, 0.34, 0.08, 0.09, 1, 0.03, hairMat, 0, 0.175, 0.175)
    for (const [sx, sy, sz, rz, rx] of [
      [-0.12, 0.24, 0.08, 0.35, -0.25],
      [0.0, 0.255, 0.10, 0.04, -0.35],
      [0.12, 0.24, 0.08, -0.35, -0.25],
      [-0.08, 0.235, -0.08, 0.22, 0.2],
      [0.08, 0.235, -0.08, -0.22, 0.2],
    ] as const) {
      const spike = addBox(head, 0.11, 0.13, 0.11, 1, 0.035, hairMat, sx, sy, sz)
      spike.rotation.set(rx, 0, rz)
    }
  } else if (style === 'curly') {
    addBox(head, 0.36, 0.09, 0.10, 1, 0.035, hairMat, 0, 0.175, 0.17)
    for (const [cx, cy, cz, cs] of [
      [-0.14, 0.21, 0.08, 0.14],
      [0.0, 0.23, 0.09, 0.155],
      [0.14, 0.21, 0.08, 0.14],
      [-0.16, 0.19, -0.07, 0.145],
      [0.0, 0.22, -0.10, 0.16],
      [0.16, 0.19, -0.07, 0.145],
    ] as const) {
      addBox(head, cs, cs * 0.92, cs, 2, cs * 0.42, hairMat, cx, cy, cz)
    }
  } else if (style === 'pompadour') {
    addBox(head, 0.32, 0.08, 0.09, 1, 0.03, hairMat, 0, 0.17, 0.16)
    const wave = addBox(head, 0.26, 0.135, 0.28, 2, 0.055, hairMat, 0, 0.235, 0.085)
    wave.rotation.x = -0.22
  } else {
    addBox(head, 0.34, 0.085, 0.09, 1, 0.03, hairMat, 0, 0.175, 0.175)
  }

  if (style === 'long') {
    addBox(head, 0.42, 0.44, 0.14, 2, 0.05, hairMat, 0, -0.19, -0.175)
    addBox(head, 0.085, 0.32, 0.14, 1, 0.03, hairMat, -0.185, -0.12, -0.06)
    addBox(head, 0.085, 0.32, 0.14, 1, 0.03, hairMat, 0.185, -0.12, -0.06)
  } else if (style === 'bob') {
    // Chin-length rounded bob framing the cheeks
    addBox(head, 0.44, 0.25, 0.15, 2, 0.055, hairMat, 0, -0.09, -0.165)
    addBox(head, 0.09, 0.26, 0.24, 2, 0.04, hairMat, -0.195, -0.04, -0.04)
    addBox(head, 0.09, 0.26, 0.24, 2, 0.04, hairMat, 0.195, -0.04, -0.04)
  } else if (style === 'ponytail') {
    const tail = addBox(head, 0.14, 0.30, 0.14, 2, 0.05, hairMat, 0, -0.06, -0.255)
    tail.rotation.x = 0.28
  } else if (style === 'twin_tails') {
    for (const side of [-1, 1]) {
      const tail = addBox(head, 0.115, 0.29, 0.12, 2, 0.045, hairMat, side * 0.25, -0.04, -0.08)
      tail.rotation.z = side * 0.24
      tail.rotation.x = 0.14
    }
  } else if (style === 'braid') {
    addBox(head, 0.42, 0.24, 0.13, 2, 0.045, hairMat, 0, -0.08, -0.165)
    for (let i = 0; i < 3; i++) {
      addBox(head, 0.105 - i * 0.01, 0.12, 0.105 - i * 0.01, 2, 0.04, hairMat, 0.135, -0.10 - i * 0.095, -0.16 + i * 0.04)
    }
  } else if (style === 'bun') {
    addBox(head, 0.18, 0.17, 0.17, 2, 0.07, hairMat, 0, 0.11, -0.265)
  }
}

/**
 * Lightweight Roblox-style rounded cartoon human (~1,400 tris, instant load, blinking face).
 * Forward is +Z. Feet rest cleanly at y = 0.
 */
export function createCartoonHuman(profile: CartoonHumanProfile): THREE.Group {
  const root = new THREE.Group()
  root.name = profile.name
  root.userData.assetId = profile.assetId ?? `character.cartoon.${profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.v1`

  const resolvedGender: FaceGender =
    profile.gender ??
    (profile.lashes ||
    profile.hairStyle === 'long' ||
    profile.hairStyle === 'ponytail' ||
    profile.hairStyle === 'bun' ||
    profile.hairStyle === 'bob' ||
    profile.hairStyle === 'twin_tails' ||
    profile.hairStyle === 'braid'
      ? 'female'
      : 'male')

  const isFemale = resolvedGender === 'female'
  const isMale = resolvedGender === 'male'
  const shape = {
    torsoW: isFemale ? 0.86 : isMale ? 1.04 : 1.0,
    torsoD: isFemale ? 0.255 : isMale ? 0.29 : 0.28,
    pelvisW: isFemale ? 1.02 : isMale ? 0.98 : 1.0,
    armW: isFemale ? 0.84 : isMale ? 1.05 : 1.0,
    legW: isFemale ? 0.90 : isMale ? 1.03 : 1.0,
    legX: isFemale ? 0.92 : isMale ? 1.02 : 1.0,
    neckW: isFemale ? 0.125 : isMale ? 0.16 : 0.15,
    shoeExtraW: isFemale ? 0.01 : 0.02,
    shoeD: isFemale ? 0.265 : 0.29,
  }

  const buildScale = profile.build === 'broad' ? 1.06 : profile.build === 'slim' ? 0.88 : 0.96
  const scale = profile.scale ?? 1.0

  const skin = solidMat(profile.skinColor, 0.50)
  const shirt = makeFabricMaterial(profile.shirtKind ?? 'plain', profile.shirtColor)
  const pants = makeFabricMaterial(profile.pantsKind ?? 'denim', profile.pantsColor)
  const shoes = solidMat(profile.shoesColor ?? '#5b3a24', 0.48)
  const belt = solidMat(profile.beltColor ?? '#3b2619', 0.52)
  const handMat = profile.gloveColor ? solidMat(profile.gloveColor, 0.46) : skin
  const overallsMat = profile.overalls ? makeFabricMaterial('denim', profile.overallsColor ?? profile.pantsColor) : pants
  const buttonMat = solidMat('#d8dde6', 0.30, 0.72)

  const body = new THREE.Group()
  body.name = 'CartoonBody'
  body.scale.setScalar(scale)
  root.add(body)

  // --- LEGS (hip pivot at y = 0.66, knee pivot at y = -0.25, foot bottom lands at y = 0) ---
  const hipY = 0.66
  const legW = 0.22 * buildScale * shape.legW
  const legD = 0.23 * (isFemale ? 0.94 : 1.0)
  const legX = 0.125 * buildScale * shape.legX
  const legs: Array<{ pivot: THREE.Group; side: number; knee: THREE.Group }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * legX, hipY, 0)
    body.add(pivot)
    // Upper thigh (slight overlap at knee joint hides seam when bent 90°)
    addBox(pivot, legW, 0.28, legD, 1, 0.045, pants, 0, -0.14, 0)
    // Knee joint pivot
    const knee = new THREE.Group()
    knee.position.set(0, -0.25, 0)
    pivot.add(knee)
    // Lower calf + shoe cap (bottom lands at -0.25 - 0.33 - 0.08 = -0.66 -> y = 0)
    addBox(knee, legW * 0.96, 0.27, legD * 0.96, 1, 0.045, pants, 0, -0.125, 0)
    addBox(knee, legW + shape.shoeExtraW, 0.16, shape.shoeD, 1, 0.045, shoes, 0, -0.33, 0.028)
    legs.push({ pivot, side, knee })
  }

  // --- UPPER BODY (waist pivot for lively bounce & tilt) ---
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, hipY, 0)
  body.add(torsoPivot)

  const torsoW = 0.48 * buildScale * shape.torsoW
  const torsoD = shape.torsoD
  const pelvisW = torsoW * shape.pelvisW
  // Pelvis / belt band (slightly wider hip curve on female silhouettes)
  addBox(torsoPivot, pelvisW, 0.145, torsoD + 0.008, 1, isFemale ? 0.055 : 0.04, profile.overalls ? overallsMat : pants, 0, 0.06, 0)
  if (!profile.overalls) {
    addBox(torsoPivot, pelvisW * 1.02, 0.055, torsoD + 0.018, 1, 0.015, belt, 0, 0.11, 0)
    addBox(torsoPivot, 0.075, 0.065, 0.04, 1, 0.01, buttonMat, 0, 0.11, torsoD * 0.5 + 0.005)
  }

  // Main shirt torso (subtly narrower waist/shoulders on female, broader on male)
  addBox(torsoPivot, torsoW, 0.48, torsoD, 1, isFemale ? 0.075 : 0.06, shirt, 0, 0.34, 0)
  // Subtle rounded bust contour for female cartoon silhouette
  if (isFemale) {
    const bustMat = profile.overalls ? overallsMat : shirt
    const bustZ = torsoD * 0.5 + 0.014
    addBox(torsoPivot, torsoW * 0.84, 0.17, 0.105, 2, 0.05, bustMat, 0, 0.415, bustZ)
  }

  // Optional denim overalls bib, straps, pocket, brass buttons
  const frontZ = isFemale ? torsoD * 0.5 + 0.025 : torsoD * 0.5 - 0.015
  const backZ = torsoD * 0.5 - 0.015
  if (profile.overalls) {
    addBox(torsoPivot, torsoW * 0.68, 0.30, 0.06, 1, 0.02, overallsMat, 0, 0.27, frontZ)
    for (const side of [-1, 1]) {
      // Front & back straps
      addBox(torsoPivot, 0.08 * shape.torsoW, 0.46, 0.045, 1, 0.012, overallsMat, side * torsoW * 0.28, 0.37, frontZ + 0.005)
      addBox(torsoPivot, 0.08 * shape.torsoW, 0.46, 0.045, 1, 0.012, overallsMat, side * torsoW * 0.28, 0.37, -(backZ + 0.005))
      addBox(torsoPivot, 0.08 * shape.torsoW, 0.045, torsoD + 0.01, 1, 0.012, overallsMat, side * torsoW * 0.28, 0.58, 0)
      // Brass buttons
      addBox(torsoPivot, 0.042, 0.042, 0.025, 1, 0.01, buttonMat, side * torsoW * 0.28, 0.38, frontZ + 0.035)
    }
    if (profile.pocket) {
      addBox(torsoPivot, 0.14 * shape.torsoW, 0.10, 0.025, 1, 0.01, overallsMat, 0, 0.25, frontZ + 0.033)
    }
  } else if (profile.pocket) {
    addBox(torsoPivot, 0.11, 0.095, 0.025, 1, 0.008, shirt, torsoW * 0.23, 0.38, frontZ + 0.02)
  }

  // Optional neck scarf/bandana
  if (profile.scarf) {
    const scarfMat = solidMat(profile.scarfColor ?? '#c44b3c', 0.88)
    addBox(torsoPivot, 0.28 * shape.torsoW, 0.065, torsoD, 1, 0.025, scarfMat, 0, 0.585, 0)
    const knot = addBox(torsoPivot, 0.09, 0.12, 0.05, 1, 0.018, scarfMat, 0, 0.50, torsoD * 0.5 + 0.005)
    knot.rotation.z = 0.25
  }

  // --- ARMS ---
  const armW = 0.18 * buildScale * shape.armW
  const shoulderX = torsoW * 0.5 + armW * 0.5 + 0.022
  const arms: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * shoulderX, 0.50, 0)
    torsoPivot.add(pivot)
    // Short sleeve + bare forearm + rounded mitten hand (thumb + joined fingers with dark lines)
    addBox(pivot, armW, 0.22, 0.19 * (isFemale ? 0.90 : 1.0), 1, 0.045, shirt, 0, -0.07, 0)
    addBox(pivot, armW * 0.90, 0.24, 0.175 * (isFemale ? 0.90 : 1.0), 1, 0.045, skin, 0, -0.27, 0)
    if (profile.handStyle === 'block') {
      addBox(pivot, armW * 0.86, 0.12, 0.16 * (isFemale ? 0.90 : 1.0), 1, 0.045, handMat, 0, -0.44, 0.01)
    } else {
      addMittenHand(pivot, armW, side, isFemale, handMat)
    }
    arms.push({ pivot, side })
  }

  // --- NECK & EXPRESSIVE HEAD (slightly heroic Roblox ratio for readability) ---
  addBox(torsoPivot, shape.neckW, 0.10, shape.neckW, 1, 0.04, skin, 0, 0.60, 0)
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.84, 0)
  torsoPivot.add(headPivot)

  const faceTextures = getCartoonFaceTextures({
    skinColor: profile.skinColor,
    gender: resolvedGender,
    eyeColor: profile.eyeColor,
    browColor: profile.browColor ?? profile.hairColor,
    lipColor: profile.lipColor,
    stubble: profile.stubble,
    blush: profile.blush,
    lashes: profile.lashes,
    smile: profile.smile,
    expression: profile.expression,
  })
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTextures.open,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.48,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  // Head block (segments = 2 for smooth pillowy cartoon cheeks!)
  addBox(headPivot, 0.40, 0.39, 0.38, 2, 0.10, skin, 0, 0, 0)
  // Transparent face decal sized to sit cleanly inside the flat front face (0.20 × 0.19)
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.25), faceMat)
  facePlane.position.set(0, 0.01, 0.1905)
  facePlane.receiveShadow = true
  headPivot.add(facePlane)

  // Tiny rounded ears
  for (const side of [-1, 1]) {
    addBox(headPivot, 0.06, 0.10, 0.07, 1, 0.025, skin, side * 0.21, -0.01, -0.01)
  }

  addCartoonHair(headPivot, profile.hairStyle, profile.hairColor)
  if (profile.hat === 'caping') {
    addCartoonCapingHat(headPivot, profile.hatColor ?? '#d9b56c', profile.hatBandColor ?? '#916336')
  } else if (profile.hat === 'straw') {
    addCartoonStrawHat(headPivot, profile.hatColor ?? '#d4b362', profile.hatBandColor ?? '#7d3026')
  }

  // --- LIVELY CARTOON ANIMATION + POSE PRESETS + EXPRESSION/LIP-SYNC CONTROL ---
  let time = 0
  let blinkTimer = 2.2 + ((profile.name.length * 0.47) % 2.4)
  let blinkRemaining = 0
  let walkPhase = 0
  let blend = 0
  let activePose: CartoonPose = 'idle'
  let poseTimer = 0
  const baseExpression: FaceExpressionId = profile.expression ?? profile.smile ?? 'happy'
  let currentExpression: FaceExpressionId = baseExpression
  let talkingStyle: TalkSequenceStyle | null = null
  let talkingTimer = 0
  let talkFrameTimer = 0
  let talkFrameIndex = 0

  const setFaceTexture = (tex: THREE.CanvasTexture) => {
    if (faceMat.map !== tex) {
      faceMat.map = tex
      faceMat.needsUpdate = true
    }
  }

  const setExpression = (id: FaceExpressionId) => {
    currentExpression = id
    setFaceTexture(faceTextures.getExpression(id, false))
  }

  const startTalking = (style: TalkSequenceStyle = 'normal', duration = 0) => {
    talkingStyle = style
    talkingTimer = duration
    talkFrameTimer = 0
    talkFrameIndex = 0
    const seq = TALK_SEQUENCES[style]
    const first = seq[0]
    if (first) setFaceTexture(faceTextures.getExpression(first, false))
  }

  const stopTalking = () => {
    talkingStyle = null
    talkingTimer = 0
    setFaceTexture(faceTextures.getExpression(currentExpression, false))
  }

  const applyPoseFace = (pose: CartoonPose) => {
    if (pose === 'explain') {
      startTalking('normal', 0)
      return
    }
    talkingStyle = null
    talkingTimer = 0
    const nextId: FaceExpressionId =
      pose === 'laugh' ? 'laughing' :
      pose === 'working' ? 'working' :
      pose === 'highfive' ? 'laughing' :
      pose === 'hug' ? 'love' :
      pose === 'gift' ? 'happy' :
      pose === 'carry' ? 'happy' :
      pose === 'milk' ? 'working' :
      currentExpression
    setFaceTexture(faceTextures.getExpression(nextId, false))
  }

  const playPose = (poseName: string): boolean => {
    const key = poseName.toLowerCase()
    const mapped: CartoonPose | null =
      key === 'greet' || key === 'wave' ? 'greet' :
      key === 'explain' || key === 'talk' ? 'explain' :
      key === 'working' || key === 'plant' || key === 'harvest' ? 'working' :
      key === 'laugh' || key === 'happy' ? 'laugh' :
      key === 'highfive' || key === 'tos' ? 'highfive' :
      key === 'hug' || key === 'peluk' ? 'hug' :
      key === 'gift' || key === 'hadiah' ? 'gift' :
      key === 'carry' || key === 'gendong' ? 'carry' :
      key === 'sit' || key === 'duduk' ? 'sit' :
      key === 'milk' || key === 'perah' ? 'milk' :
      key === 'idle' ? 'idle' : null
    if (!mapped) return false
    activePose = mapped
    poseTimer = mapped === 'idle' || mapped === 'carry' || mapped === 'sit' ? 0 : mapped === 'highfive' ? 1.15 : mapped === 'hug' ? 1.65 : mapped === 'gift' ? 1.5 : mapped === 'milk' ? 2.4 : 2.6
    applyPoseFace(mapped)
    return true
  }

  root.userData.face = {
    gender: resolvedGender,
    getExpression: () => currentExpression,
    setExpression,
    listExpressions: () => [...ALL_FACE_EXPRESSION_IDS],
    startTalking,
    stopTalking,
  }

  root.userData.animation = {
    animator: { hasClipDriver: true },
    legs,
    arms,
    update: (delta: number, moving = false, running = false) => {
      time += delta
      // Keep 'carry' pose active even while walking so hands keep cradling the animal
      if (moving && activePose !== 'idle' && activePose !== 'carry') {
        activePose = 'idle'
        poseTimer = 0
        applyPoseFace('idle')
      } else if (poseTimer > 0) {
        poseTimer = Math.max(0, poseTimer - delta)
        if (poseTimer === 0) {
          activePose = 'idle'
          applyPoseFace('idle')
        }
      }

      // Lip-sync cycle while talking (from startTalking() or 'explain'/'talk' pose)
      if (talkingStyle) {
        if (talkingTimer > 0) {
          talkingTimer = Math.max(0, talkingTimer - delta)
          if (talkingTimer === 0) {
            stopTalking()
          }
        }
        if (talkingStyle) {
          talkFrameTimer -= delta
          if (talkFrameTimer <= 0) {
            const seq = TALK_SEQUENCES[talkingStyle]
            const exprId = seq[talkFrameIndex % seq.length]!
            talkFrameIndex = (talkFrameIndex + 1) % seq.length
            talkFrameTimer = 0.13 + (talkFrameIndex % 3) * 0.04
            setFaceTexture(faceTextures.getExpression(exprId, false))
          }
        }
      } else if (activePose === 'idle') {
        // Smooth blink on idle expression
        if (blinkRemaining > 0) {
          blinkRemaining -= delta
          if (blinkRemaining <= 0) {
            setFaceTexture(faceTextures.getExpression(currentExpression, false))
          }
        } else {
          blinkTimer -= delta
          if (blinkTimer <= 0) {
            blinkRemaining = 0.13
            blinkTimer = 2.8 + Math.random() * 2.6
            setFaceTexture(faceTextures.getExpression(currentExpression, true))
          }
        }
      }

      const targetBlend = moving ? (running ? 1.15 : 1.0) : 0
      blend += (targetBlend - blend) * Math.min(1, delta * 12)
      if (moving) walkPhase += delta * (running ? 13.5 : 10.2)

      // Legs swing + natural knee bend on forward swing phase (when foot lifts off ground)
      const isSeatedPose = !moving && activePose === 'sit'
      const isMilkingPose = !moving && activePose === 'milk'
      for (const { pivot, side, knee } of legs) {
        if (isSeatedPose) {
          pivot.rotation.x += (-Math.PI * 0.46 - pivot.rotation.x) * Math.min(1, delta * 10)
          knee.rotation.x += (Math.PI * 0.46 - knee.rotation.x) * Math.min(1, delta * 10)
          continue
        }
        if (isMilkingPose) {
          // Squat down next to the cow's udder
          pivot.rotation.x += (-0.68 - pivot.rotation.x) * Math.min(1, delta * 10)
          knee.rotation.x += (0.86 - knee.rotation.x) * Math.min(1, delta * 10)
          continue
        }
        const swing = Math.sin(walkPhase) * side * (0.76 * blend)
        pivot.rotation.x += (swing - pivot.rotation.x) * Math.min(1, delta * 14)
        const forwardSwingLift = Math.max(0, -Math.cos(walkPhase) * side)
        const targetKnee = moving
          ? forwardSwingLift * (running ? 0.95 : 0.62) * blend
          : 0
        knee.rotation.x += (targetKnee - knee.rotation.x) * Math.min(1, delta * 14)
      }
      // Smoothly interpolate arm poses for natural, non-snapping transitions
      const armLerp = Math.min(1, delta * 11)
      for (const { pivot, side } of arms) {
        let targetX = -Math.sin(walkPhase) * side * (0.68 * blend)
        let targetZ = side * (0.06 + Math.sin(time * 2.1 + side) * 0.035 * (1 - blend))
        if (activePose === 'carry') {
          // Both arms bent forward cradling an animal at waist/chest height
          const carryBob = Math.sin(walkPhase * 2) * 0.05 * blend
          targetX = -1.08 + carryBob
          targetZ = -side * 0.24
        } else if (!moving && activePose === 'greet' && side === 1) {
          targetX = -2.35
          targetZ = 0.35 + Math.sin(time * 12) * 0.28
        } else if (!moving && activePose === 'highfive' && side === 1) {
          // Quick slap upward and slightly inward
          const slap = Math.sin(Math.min(1, (1.15 - poseTimer) / 0.45) * Math.PI)
          targetX = -2.15 - slap * 0.35
          targetZ = -0.18 + slap * 0.1
        } else if (!moving && activePose === 'hug') {
          // Both arms open briefly then wrap warmly forward/inward
          const elapsed = 1.65 - poseTimer
          const wrap = Math.min(1, Math.max(0, (elapsed - 0.15) / 0.3))
          targetX = -1.25 - wrap * 0.22
          targetZ = THREE.MathUtils.lerp(side * 0.55, -side * 0.48, wrap)
        } else if (!moving && activePose === 'gift') {
          // Hold out gift gently with both hands
          targetX = -1.35 + Math.sin(time * 4) * 0.05
          targetZ = -side * 0.18
        } else if (!moving && activePose === 'explain' && side === 1) {
          targetX = -1.05 + Math.sin(time * 5.2) * 0.18
          targetZ = 0.28
        } else if (!moving && activePose === 'milk') {
          // Alternating gentle downward milking motion with both hands in front
          const pump = Math.sin(time * 9.5 + (side === 1 ? 0 : Math.PI))
          targetX = -1.05 + pump * 0.16
          targetZ = -side * 0.22
        } else if (!moving && activePose === 'working') {
          targetX = -0.85 + Math.sin(time * 6.5 + side * 0.6) * 0.28
          targetZ = side * 0.14
        } else if (!moving && activePose === 'laugh') {
          targetX = -0.45 + Math.sin(time * 10) * 0.12
          targetZ = side * 0.32
        } else if (isSeatedPose) {
          targetX = -0.35
          targetZ = side * 0.12
        }
        pivot.rotation.x += (targetX - pivot.rotation.x) * armLerp
        pivot.rotation.z += (targetZ - pivot.rotation.z) * armLerp
      }
      // Smooth torso bounce, lean, and head bob
      const torsoLerp = Math.min(1, delta * 10)
      const breathe = Math.sin(time * 2.2) * 0.012
      const bounce = Math.abs(Math.sin(walkPhase)) * 0.055 * blend
      const laughBounce = !moving && activePose === 'laugh' ? Math.abs(Math.sin(time * 11)) * 0.035 : 0
      const targetTorsoY = isSeatedPose
        ? hipY - 0.24
        : isMilkingPose
          ? hipY - 0.18 + Math.sin(time * 4.5) * 0.015
          : hipY + bounce + laughBounce + breathe * (1 - blend)
      const targetTorsoX = running
        ? 0.11 * blend
        : isMilkingPose
          ? 0.46
          : !moving && activePose === 'working'
            ? 0.26
            : !moving && activePose === 'hug'
              ? 0.18
              : !moving && activePose === 'gift'
                ? 0.1
                : 0.04 * blend
      const targetTorsoZ = Math.sin(walkPhase) * 0.035 * blend
      torsoPivot.position.y += (targetTorsoY - torsoPivot.position.y) * torsoLerp
      torsoPivot.rotation.x += (targetTorsoX - torsoPivot.rotation.x) * torsoLerp
      torsoPivot.rotation.z += (targetTorsoZ - torsoPivot.rotation.z) * torsoLerp
      // Gentle head look bob
      const targetHeadY = Math.sin(time * 1.1) * 0.06 * (1 - blend)
      const targetHeadX = Math.sin(time * 2.2) * 0.025 * (1 - blend) - targetTorsoX * 0.5
      headPivot.rotation.y += (targetHeadY - headPivot.rotation.y) * torsoLerp
      headPivot.rotation.x += (targetHeadX - headPivot.rotation.x) * torsoLerp
    },
    playAction: (clipName: string) => playPose(clipName),
  }
  root.userData.playAction = (clipName: string) => playPose(clipName)
  // Lightweight blob shadow shown automatically when real-time shadows are off (Low preset).
  attachBlobShadow(root, 0.44, 0.36, 0.015)

  // Geometries/materials/textures are shared in caches for maximum lightness.
  root.userData.dispose = () => undefined
  return root
}
