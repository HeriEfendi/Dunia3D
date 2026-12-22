import * as THREE from 'three'
import { makeCanvasTexture, makeLinearCanvasTexture } from '../core/canvas'
import { seededNoise } from '../core/noise'

const bumpCache = new Map<string, THREE.CanvasTexture>()
const coatCache = new Map<string, THREE.CanvasTexture>()

/** Procedural spotted fur/hide albedo texture (reusable across cattle, goats, horses, pigs). */
export function furTexture(
  base: string,
  spot: string,
  spots: number,
  seed: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const key = `${base}:${spot}:${spots}:${seed}:${repeatX}:${repeatY}`
  const cached = coatCache.get(key)
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to create animal fur texture')

  const random = seededNoise(seed)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = spot
  for (let i = 0; i < spots; i++) {
    const x = random() * size
    const y = random() * size
    const radius = 16 + random() * 32
    for (const dx of [-size, 0, size]) {
      for (let j = 0; j < 6; j++) {
        ctx.beginPath()
        ctx.arc(x + dx + (random() - 0.5) * radius, y + (random() - 0.5) * radius, radius * (0.4 + random() * 0.6), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = 'rgba(0,0,0,.05)'
    ctx.fillRect(random() * size, random() * size, 1, 3)
  }

  const texture = makeCanvasTexture(canvas, repeatX, repeatY, 4)
  coatCache.set(key, texture)
  return texture
}

/** Deterministic fine surface relief bump map for animal hides. */
export function makeHideBumpTexture(seed: number, repeatX = 3, repeatY = 2): THREE.CanvasTexture {
  const key = `${seed}:${repeatX}:${repeatY}`
  const cached = bumpCache.get(key)
  if (cached) return cached

  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to create animal hide bump texture')

  const image = ctx.createImageData(size, size)
  const rand = seededNoise(seed)
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = 112 + Math.floor(rand() * 48)
    image.data[i] = image.data[i + 1] = image.data[i + 2] = noise
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)

  const texture = makeLinearCanvasTexture(canvas, repeatX, repeatY, 8)
  bumpCache.set(key, texture)
  return texture
}
