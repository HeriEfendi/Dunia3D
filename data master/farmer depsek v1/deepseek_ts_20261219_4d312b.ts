import * as THREE from 'three'
import { seededNoise } from '../utils/noise'

let hairCardCache: THREE.CanvasTexture | null = null

export function makeHairCardTexture(): THREE.CanvasTexture {
  if (hairCardCache) return hairCardCache
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)

  const random = seededNoise(101)
  for (let i = 0; i < 90; i++) {
    const x = 4 + random() * (size - 8)
    const y = 4 + random() * (size - 8)
    const len = 10 + random() * 26
    const angle = (random() - 0.5) * 0.5
    const r = 35 + random() * 45
    const g = 25 + random() * 35
    const b = 20 + random() * 30
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.55 + random() * 0.4})`
    ctx.lineWidth = 0.8 + random() * 1.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.sin(angle) * len, y + Math.cos(angle) * len)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  hairCardCache = tex
  return tex
}