import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeCanvasTexture } from '../../core/canvas'
import { seededNoise } from '../../core/noise'
import { makeSurfaceMaterial } from '../../core/performance'

const geoCache = new Map<string, THREE.BufferGeometry>()
const matCache = new Map<string, THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>()
const spotTexCache = new Map<string, THREE.CanvasTexture>()
const isCoarsePointer = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)

export function roundedBox(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  const effectiveSegments = isCoarsePointer ? Math.min(segments, 1) : segments
  const key = `arb:${w}:${h}:${d}:${effectiveSegments}:${radius}`
  let geo = geoCache.get(key)
  if (!geo) {
    geo = new RoundedBoxGeometry(w, h, d, effectiveSegments, radius)
    geoCache.set(key, geo)
  }
  return geo
}

export function solidMat(color: string, roughness = 0.56, metalness = 0): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const key = `asm:${color}:${roughness}:${metalness}`
  let mat = matCache.get(key)
  if (!mat) {
    mat = makeSurfaceMaterial({ color, roughness, metalness })
    matCache.set(key, mat)
  }
  return mat
}

export function addCartoonBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  segments: number,
  radius: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, segments, radius), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  parent.add(mesh)
  return mesh
}

/** Cute glossy Roblox-style cartoon eye with sclera rim, pupil, and bright catchlight. */
export function addCartoonAnimalEye(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  size = 0.055,
  facing: 'side' | 'front' = 'front',
): void {
  const whiteMat = solidMat('#faf8f4', 0.45)
  const pupilMat = solidMat('#1b1614', 0.25)
  const shineMat = solidMat('#ffffff', 0.1)

  const group = new THREE.Group()
  group.position.set(x, y, z)
  if (facing === 'side') group.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2
  parent.add(group)

  addCartoonBox(group, size, size * 1.12, size * 0.35, 1, size * 0.28, whiteMat, 0, 0, 0, false, false)
  addCartoonBox(group, size * 0.62, size * 0.72, size * 0.24, 1, size * 0.2, pupilMat, 0, -size * 0.04, size * 0.12, false, false)
  addCartoonBox(group, size * 0.24, size * 0.24, size * 0.14, 1, size * 0.08, shineMat, -size * 0.16, size * 0.22, size * 0.22, false, false)
}

/** Cached 256×256 canvas cow spot texture — zero external image files. */
export function makeCowSpotTexture(baseColor = '#f4f0e8', spotColor = '#2a2725', seed = 1): THREE.CanvasTexture {
  const variant = ((seed % 4) + 4) % 4
  const key = `${baseColor}:${spotColor}:${variant}`
  const cached = spotTexCache.get(key)
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')

  const random = seededNoise(101 + variant * 37)
  ctx.fillStyle = baseColor
  ctx.fillRect(0, 0, size, size)

  ctx.fillStyle = spotColor
  const spotCount = 6 + variant
  for (let i = 0; i < spotCount; i++) {
    const cx = random() * size
    const cy = random() * size
    const rx = 24 + random() * 34
    const ry = 20 + random() * 30
    const rot = random() * Math.PI
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath()
        ctx.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  const texture = makeCanvasTexture(canvas, 1, 1)
  spotTexCache.set(key, texture)
  return texture
}
