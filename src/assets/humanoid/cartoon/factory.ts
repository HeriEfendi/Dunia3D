import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeFabricMaterial } from '../materials/fabric'
import type { FabricKind } from '../types'
import { getCartoonFaceTextures } from './face'

export interface CartoonHumanProfile {
  name: string
  assetId?: string
  scale?: number
  skinColor: string
  hairColor: string
  hairStyle: 'short' | 'long' | 'ponytail' | 'bun'
  eyeColor?: string
  browColor?: string
  stubble?: boolean
  blush?: boolean
  lashes?: boolean
  smile?: 'smile' | 'grin' | 'neutral'
  shirtColor: string
  shirtKind?: FabricKind
  pantsColor: string
  pantsKind?: FabricKind
  shoesColor?: string
  beltColor?: string
  overalls?: boolean
  overallsColor?: string
  scarf?: boolean
  scarfColor?: string
  pocket?: boolean
  hat?: 'straw' | 'none'
  hatColor?: string
  hatBandColor?: string
  build?: 'regular' | 'slim' | 'broad'
}

const geoCache = new Map<string, THREE.BufferGeometry>()
const matCache = new Map<string, THREE.MeshStandardMaterial>()

function roundedBox(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  const key = `rb:${w}:${h}:${d}:${segments}:${radius}`
  let geo = geoCache.get(key)
  if (!geo) {
    geo = new RoundedBoxGeometry(w, h, d, segments, radius)
    geoCache.set(key, geo)
  }
  return geo
}

function solidMat(color: string, roughness = 0.78, metalness = 0): THREE.MeshStandardMaterial {
  const key = `sm:${color}:${roughness}:${metalness}`
  let mat = matCache.get(key)
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness })
    matCache.set(key, mat)
  }
  return mat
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

function addCartoonHair(head: THREE.Object3D, style: CartoonHumanProfile['hairStyle'], color: string): void {
  const hairMat = solidMat(color, 0.86)
  // Top cap
  addBox(head, 0.435, 0.15, 0.425, 2, 0.055, hairMat, 0, 0.155, -0.015)
  // Back volume
  addBox(head, 0.43, 0.26, 0.13, 1, 0.04, hairMat, 0, 0.04, -0.165)
  // Sideburns / temple frames
  addBox(head, 0.06, 0.19, 0.20, 1, 0.02, hairMat, -0.195, 0.075, -0.04)
  addBox(head, 0.06, 0.19, 0.20, 1, 0.02, hairMat, 0.195, 0.075, -0.04)
  // Soft front bangs tuft
  addBox(head, 0.34, 0.085, 0.09, 1, 0.03, hairMat, 0, 0.175, 0.175)

  if (style === 'long') {
    addBox(head, 0.42, 0.44, 0.14, 2, 0.05, hairMat, 0, -0.19, -0.175)
    addBox(head, 0.085, 0.32, 0.14, 1, 0.03, hairMat, -0.185, -0.12, -0.06)
    addBox(head, 0.085, 0.32, 0.14, 1, 0.03, hairMat, 0.185, -0.12, -0.06)
  } else if (style === 'ponytail') {
    const tail = addBox(head, 0.14, 0.30, 0.14, 2, 0.05, hairMat, 0, -0.06, -0.255)
    tail.rotation.x = 0.28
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

  const buildScale = profile.build === 'broad' ? 1.06 : profile.build === 'slim' ? 0.88 : 0.96
  const scale = profile.scale ?? 1.0

  const skin = solidMat(profile.skinColor, 0.72)
  const shirt = makeFabricMaterial(profile.shirtKind ?? 'plain', profile.shirtColor)
  const pants = makeFabricMaterial(profile.pantsKind ?? 'denim', profile.pantsColor)
  const shoes = solidMat(profile.shoesColor ?? '#4a3122', 0.8)
  const belt = solidMat(profile.beltColor ?? '#3b2619', 0.75)
  const overallsMat = profile.overalls ? makeFabricMaterial('denim', profile.overallsColor ?? profile.pantsColor) : pants
  const buttonMat = solidMat('#d4a84f', 0.35, 0.65)

  const body = new THREE.Group()
  body.name = 'CartoonBody'
  body.scale.setScalar(scale)
  root.add(body)

  // --- LEGS (hip pivot at y = 0.66, foot bottom lands at y = 0) ---
  const hipY = 0.66
  const legW = 0.22 * buildScale
  const legX = 0.125 * buildScale
  const legs: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * legX, hipY, 0)
    body.add(pivot)
    // Upper/lower leg merged into one crisp rounded R15-style block + shoe cap
    addBox(pivot, legW, 0.50, 0.23, 1, 0.045, pants, 0, -0.25, 0)
    addBox(pivot, legW + 0.02, 0.16, 0.29, 1, 0.045, shoes, 0, -0.58, 0.03)
    legs.push({ pivot, side })
  }

  // --- UPPER BODY (waist pivot for lively bounce & tilt) ---
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, hipY, 0)
  body.add(torsoPivot)

  const torsoW = 0.48 * buildScale
  // Pelvis / belt band
  addBox(torsoPivot, torsoW * 0.98, 0.14, 0.28, 1, 0.04, profile.overalls ? overallsMat : pants, 0, 0.06, 0)
  if (!profile.overalls) {
    addBox(torsoPivot, torsoW * 1.01, 0.055, 0.295, 1, 0.015, belt, 0, 0.11, 0)
    addBox(torsoPivot, 0.075, 0.065, 0.04, 1, 0.01, buttonMat, 0, 0.11, 0.145)
  }

  // Main shirt torso
  addBox(torsoPivot, torsoW, 0.48, 0.28, 1, 0.06, shirt, 0, 0.34, 0)

  // Optional denim overalls bib, straps, pocket, brass buttons
  if (profile.overalls) {
    addBox(torsoPivot, torsoW * 0.68, 0.30, 0.06, 1, 0.02, overallsMat, 0, 0.27, 0.125)
    for (const side of [-1, 1]) {
      // Front & back straps
      addBox(torsoPivot, 0.085, 0.46, 0.045, 1, 0.012, overallsMat, side * torsoW * 0.28, 0.37, 0.13)
      addBox(torsoPivot, 0.085, 0.46, 0.045, 1, 0.012, overallsMat, side * torsoW * 0.28, 0.37, -0.13)
      addBox(torsoPivot, 0.085, 0.045, 0.29, 1, 0.012, overallsMat, side * torsoW * 0.28, 0.58, 0)
      // Brass buttons
      addBox(torsoPivot, 0.042, 0.042, 0.025, 1, 0.01, buttonMat, side * torsoW * 0.28, 0.38, 0.16)
    }
    if (profile.pocket) {
      addBox(torsoPivot, 0.14, 0.10, 0.025, 1, 0.01, overallsMat, 0, 0.25, 0.158)
    }
  } else if (profile.pocket) {
    addBox(torsoPivot, 0.11, 0.095, 0.025, 1, 0.008, shirt, torsoW * 0.23, 0.38, 0.145)
  }

  // Optional neck scarf/bandana
  if (profile.scarf) {
    const scarfMat = solidMat(profile.scarfColor ?? '#c44b3c', 0.88)
    addBox(torsoPivot, 0.28, 0.065, 0.28, 1, 0.025, scarfMat, 0, 0.585, 0)
    const knot = addBox(torsoPivot, 0.09, 0.12, 0.05, 1, 0.018, scarfMat, 0, 0.50, 0.145)
    knot.rotation.z = 0.25
  }

  // --- ARMS ---
  const armW = 0.18 * buildScale
  const shoulderX = torsoW * 0.5 + armW * 0.5 + 0.025
  const arms: Array<{ pivot: THREE.Group; side: number }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * shoulderX, 0.50, 0)
    torsoPivot.add(pivot)
    // Short sleeve + bare forearm/hand (friendly Roblox silhouette)
    addBox(pivot, armW, 0.22, 0.19, 1, 0.045, shirt, 0, -0.07, 0)
    addBox(pivot, armW * 0.90, 0.26, 0.175, 1, 0.045, skin, 0, -0.28, 0)
    addBox(pivot, armW * 0.86, 0.12, 0.16, 1, 0.045, skin, 0, -0.44, 0.01)
    arms.push({ pivot, side })
  }

  // --- NECK & EXPRESSIVE HEAD (slightly heroic Roblox ratio for readability) ---
  addBox(torsoPivot, 0.15, 0.10, 0.15, 1, 0.04, skin, 0, 0.60, 0)
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.84, 0)
  torsoPivot.add(headPivot)

  const faceTextures = getCartoonFaceTextures({
    skinColor: profile.skinColor,
    eyeColor: profile.eyeColor,
    browColor: profile.browColor ?? profile.hairColor,
    stubble: profile.stubble,
    blush: profile.blush,
    lashes: profile.lashes,
    smile: profile.smile,
  })
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTextures.open,
    roughness: 0.72,
    metalness: 0,
  })
  // Head block (segments = 2 for smooth pillowy cartoon cheeks!)
  addBox(headPivot, 0.40, 0.39, 0.38, 2, 0.10, skin, 0, 0, 0)
  // Face decal plane cleanly offset in front (+Z) so zero z-fighting
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.31), faceMat)
  facePlane.position.set(0, -0.01, 0.193)
  facePlane.receiveShadow = true
  headPivot.add(facePlane)

  // Tiny rounded ears
  for (const side of [-1, 1]) {
    addBox(headPivot, 0.06, 0.10, 0.07, 1, 0.025, skin, side * 0.21, -0.01, -0.01)
  }

  addCartoonHair(headPivot, profile.hairStyle, profile.hairColor)
  if (profile.hat === 'straw') {
    addCartoonStrawHat(headPivot, profile.hatColor ?? '#d4b362', profile.hatBandColor ?? '#7d3026')
  }

  // --- LIVELY CARTOON ANIMATION (zero heavy mixer/bones/IK!) ---
  let time = 0
  let blinkTimer = 2.2 + ((profile.name.length * 0.47) % 2.4)
  let blinkRemaining = 0
  let walkPhase = 0
  let blend = 0

  root.userData.animation = {
    animator: { hasClipDriver: true },
    update: (delta: number, moving = false, running = false) => {
      time += delta
      // Smooth blink
      if (blinkRemaining > 0) {
        blinkRemaining -= delta
        if (blinkRemaining <= 0 && faceMat.map !== faceTextures.open) {
          faceMat.map = faceTextures.open
          faceMat.needsUpdate = true
        }
      } else {
        blinkTimer -= delta
        if (blinkTimer <= 0) {
          blinkRemaining = 0.13
          blinkTimer = 2.8 + Math.random() * 2.6
          faceMat.map = faceTextures.blink
          faceMat.needsUpdate = true
        }
      }

      const targetBlend = moving ? (running ? 1.0 : 0.72) : 0
      blend += (targetBlend - blend) * Math.min(1, delta * 10)
      if (moving) walkPhase += delta * (running ? 12.5 : 8.5)

      // Legs swing
      for (const { pivot, side } of legs) {
        const swing = Math.sin(walkPhase) * side * (0.68 * blend)
        pivot.rotation.x = swing
      }
      // Arms swing opposite + subtle idle sway
      for (const { pivot, side } of arms) {
        const idleSway = Math.sin(time * 2.1 + side) * 0.035 * (1 - blend)
        pivot.rotation.x = -Math.sin(walkPhase) * side * (0.62 * blend)
        pivot.rotation.z = side * (0.06 + idleSway)
      }
      // Lively torso bounce + lean forward when running + subtle breathing
      const breathe = Math.sin(time * 2.2) * 0.012
      const bounce = Math.abs(Math.sin(walkPhase)) * 0.055 * blend
      torsoPivot.position.y = hipY + bounce + breathe * (1 - blend)
      torsoPivot.rotation.x = running ? 0.11 * blend : 0.04 * blend
      torsoPivot.rotation.z = Math.sin(walkPhase) * 0.035 * blend
      // Gentle head look bob
      headPivot.rotation.y = Math.sin(time * 1.1) * 0.06 * (1 - blend)
      headPivot.rotation.x = Math.sin(time * 2.2) * 0.025 * (1 - blend) - torsoPivot.rotation.x * 0.5
    },
    playAction: () => false,
  }
  root.userData.playAction = () => false
  // Geometries/materials/textures are shared in caches for maximum lightness.
  root.userData.dispose = () => undefined
  return root
}
