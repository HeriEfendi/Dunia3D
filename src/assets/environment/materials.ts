import * as THREE from 'three'
import { buildTexturePair, makeCanvasTexture, type TexturePair } from '../core/canvas'
import { seededNoise } from '../core/noise'

const dirtCache = new Map<string, THREE.CanvasTexture>()

/** Procedural grassy meadow albedo + bump map pair (reusable across worlds). */
export function createGrassTextures(repeatX = 42, repeatY = 42, seed = 11): TexturePair {
  return buildTexturePair(
    `grass-${seed}`,
    256,
    repeatX,
    repeatY,
    (ctx, btx, size, random) => {
      ctx.fillStyle = '#5a8f40'
      ctx.fillRect(0, 0, size, size)
      // Soft organic turf blotches
      for (let i = 0; i < 65; i++) {
        const x = random() * size
        const y = random() * size
        const r = 16 + random() * 34
        ctx.fillStyle = random() > 0.5 ? 'rgba(72,118,46,0.22)' : 'rgba(116,158,68,0.18)'
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      // Fine grass blades
      for (let i = 0; i < 3800; i++) {
        const x = random() * size
        const y = random() * size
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
    },
    seed,
  )
}

/** Procedural packed dirt path albedo texture (reusable across worlds). */
export function createDirtTexture(repeatX = 4, repeatY = 1, seed = 79): THREE.CanvasTexture {
  const key = `dirt:${seed}:${repeatX}:${repeatY}`
  const cached = dirtCache.get(key)
  if (cached) return cached

  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')

  ctx.fillStyle = '#a2855c'
  ctx.fillRect(0, 0, size, size)
  const rand = seededNoise(seed)
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(130,100,64,0.32)' : 'rgba(188,162,122,0.28)'
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2)
  }

  const tex = makeCanvasTexture(canvas, repeatX, repeatY, 4)
  dirtCache.set(key, tex)
  return tex
}
