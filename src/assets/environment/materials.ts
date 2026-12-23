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
      ctx.fillStyle = '#48c668'
      ctx.fillRect(0, 0, size, size)
      // Clean stylized toy meadow blotches (Paddy Green palette)
      for (let i = 0; i < 55; i++) {
        const x = random() * size
        const y = random() * size
        const r = 18 + random() * 34
        ctx.fillStyle = random() > 0.5 ? 'rgba(46,184,96,0.24)' : 'rgba(116,222,126,0.20)'
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      // Crisp cheerful grass tufts
      for (let i = 0; i < 2400; i++) {
        const x = random() * size
        const y = random() * size
        const h = 2 + random() * 4
        ctx.fillStyle = `hsl(${118 + random() * 24},${52 + random() * 18}%,${38 + random() * 18}%)`
        ctx.fillRect(x, y, 2, h)
        const bv = Math.round(108 + random() * 48)
        btx.fillStyle = `rgb(${bv},${bv},${bv})`
        btx.fillRect(x, y, 2, h)
      }
      // Tiny playful wildflower specks (daisy & Rice Gold)
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = random() > 0.4 ? 'rgba(255,253,245,0.82)' : 'rgba(241,196,15,0.85)'
        ctx.fillRect(random() * size, random() * size, 3, 3)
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

  ctx.fillStyle = '#c89b62'
  ctx.fillRect(0, 0, size, size)
  const rand = seededNoise(seed)
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(168,116,66,0.28)' : 'rgba(228,194,142,0.28)'
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 1.5)
  }

  const tex = makeCanvasTexture(canvas, repeatX, repeatY, 4)
  dirtCache.set(key, tex)
  return tex
}
