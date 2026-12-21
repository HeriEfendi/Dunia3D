import * as THREE from 'three'
import { makeCanvasTexture } from '../../core/canvas'
import { seededNoise } from '../../core/noise'

let cardCache: THREE.CanvasTexture | undefined

export function makeHairCardTexture(): THREE.CanvasTexture {
  if (cardCache) return cardCache
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')
  ctx.clearRect(0, 0, 128, 128)
  const random = seededNoise(101)
  for (let i = 0; i < 90; i++) {
    const x = 4 + random() * 120, y = 4 + random() * 120, length = 10 + random() * 26
    const gradient = ctx.createLinearGradient(x, y, x + (random() - 0.5) * 8, y + length)
    gradient.addColorStop(0, 'rgba(45,34,28,0)')
    gradient.addColorStop(0.2, 'rgba(45,34,28,.7)')
    gradient.addColorStop(1, 'rgba(45,34,28,0)')
    ctx.strokeStyle = gradient
    ctx.lineWidth = 1 + random() * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + (random() - 0.5) * 12, y + length * 0.5, x, y + length)
    ctx.stroke()
  }
  cardCache = makeCanvasTexture(canvas)
  return cardCache
}

export function createHairCardMaterial(color = 0x3b3029): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: makeHairCardTexture(),
    alphaMap: makeHairCardTexture(),
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.92,
  })
}
