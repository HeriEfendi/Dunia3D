import * as THREE from 'three'
import { seededNoise } from './noise'

export type TexturePair = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }

const pairCache = new Map<string, TexturePair>()

export function makeCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = anisotropy
  return texture
}

export function makeLinearCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.colorSpace = THREE.NoColorSpace
  texture.anisotropy = anisotropy
  return texture
}

/** Build and cache a paired sRGB albedo + linear bump CanvasTexture. */
export function buildTexturePair(
  key: string,
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (albedo: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, size: number, rand: () => number) => void,
  seed: number,
): TexturePair {
  const cacheKey = `${key}:${repeatX}:${repeatY}`
  const existing = pairCache.get(cacheKey)
  if (existing) return existing

  const albedoCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  albedoCanvas.width = albedoCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size
  const albedo = albedoCanvas.getContext('2d')
  const bump = bumpCanvas.getContext('2d')
  if (!albedo || !bump) throw new Error('Canvas 2D context is unavailable')
  bump.fillStyle = '#808080'
  bump.fillRect(0, 0, size, size)

  draw(albedo, bump, size, seededNoise(seed))

  const pair = {
    map: makeCanvasTexture(albedoCanvas, repeatX, repeatY),
    bumpMap: makeLinearCanvasTexture(bumpCanvas, repeatX, repeatY),
  }
  pairCache.set(cacheKey, pair)
  return pair
}
