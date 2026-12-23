import * as THREE from 'three'
import { makeCanvasTexture } from '../../core/canvas'

export interface CartoonFaceOptions {
  skinColor: string
  eyeColor?: string
  browColor?: string
  stubble?: boolean
  stubbleColor?: string
  blush?: boolean
  smile?: 'smile' | 'grin' | 'neutral'
  lashes?: boolean
}

export interface CartoonFaceTextures {
  open: THREE.CanvasTexture
  blink: THREE.CanvasTexture
}

const faceCache = new Map<string, CartoonFaceTextures>()

function drawFace(options: CartoonFaceOptions, blink: boolean): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')

  ctx.fillStyle = options.skinColor
  ctx.fillRect(0, 0, size, size)

  // Optional warm beard stubble / lower jaw shading
  if (options.stubble) {
    const grad = ctx.createLinearGradient(0, size * 0.56, 0, size)
    grad.addColorStop(0, 'rgba(60, 48, 40, 0)')
    grad.addColorStop(0.35, options.stubbleColor ?? 'rgba(60, 48, 40, 0.30)')
    grad.addColorStop(1, options.stubbleColor ?? 'rgba(60, 48, 40, 0.42)')
    ctx.fillStyle = grad
    ctx.fillRect(size * 0.08, size * 0.58, size * 0.84, size * 0.42)
  }

  // Cheeks blush
  if (options.blush) {
    ctx.fillStyle = 'rgba(232, 120, 118, 0.32)'
    ctx.beginPath()
    ctx.ellipse(size * 0.24, size * 0.59, 18, 11, 0, 0, Math.PI * 2)
    ctx.ellipse(size * 0.76, size * 0.59, 18, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  const eyeY = size * 0.47
  const eyeXs = [size * 0.34, size * 0.66]
  const browColor = options.browColor ?? '#3b2b20'
  const eyeColor = options.eyeColor ?? '#2c1e16'

  // Eyebrows
  ctx.strokeStyle = browColor
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  for (let i = 0; i < 2; i++) {
    const x = eyeXs[i]!
    const dir = i === 0 ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(x - 16, eyeY - 29 + dir * 1)
    ctx.quadraticCurveTo(x, eyeY - 35, x + 16, eyeY - 29 - dir * 1)
    ctx.stroke()
  }

  // Eyes (open or blink)
  for (let i = 0; i < 2; i++) {
    const x = eyeXs[i]!
    if (blink) {
      ctx.strokeStyle = '#261b14'
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - 14, eyeY + 2)
      ctx.quadraticCurveTo(x, eyeY + 8, x + 14, eyeY + 2)
      ctx.stroke()
      continue
    }

    // Sclera highlight backing (soft white)
    ctx.fillStyle = '#faf8f4'
    ctx.beginPath()
    ctx.ellipse(x, eyeY, 15, 19, 0, 0, Math.PI * 2)
    ctx.fill()

    // Iris/pupil (classic friendly Roblox cartoon look)
    ctx.fillStyle = eyeColor
    ctx.beginPath()
    ctx.ellipse(x, eyeY + 1, 10, 14, 0, 0, Math.PI * 2)
    ctx.fill()

    // Dark pupil core
    ctx.fillStyle = '#141110'
    ctx.beginPath()
    ctx.ellipse(x, eyeY + 2, 5.5, 7.5, 0, 0, Math.PI * 2)
    ctx.fill()

    // Eye catchlight
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x - 4, eyeY - 5, 4.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + 4, eyeY + 5, 2.0, 0, Math.PI * 2)
    ctx.fill()

    if (options.lashes) {
      ctx.strokeStyle = '#241812'
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x, eyeY, 16, Math.PI * 1.12, Math.PI * 1.88)
      ctx.stroke()
    }
  }

  // Cute subtle nose shadow
  ctx.fillStyle = 'rgba(110, 65, 40, 0.22)'
  ctx.beginPath()
  ctx.ellipse(size * 0.5, size * 0.60, 7, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Mouth
  const smile = options.smile ?? 'smile'
  ctx.strokeStyle = '#5c2d23'
  ctx.lineWidth = 6.5
  ctx.lineCap = 'round'
  if (smile === 'grin') {
    ctx.fillStyle = '#f6efe9'
    ctx.beginPath()
    ctx.moveTo(size * 0.37, size * 0.72)
    ctx.quadraticCurveTo(size * 0.5, size * 0.84, size * 0.63, size * 0.72)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (smile === 'neutral') {
    ctx.beginPath()
    ctx.moveTo(size * 0.42, size * 0.74)
    ctx.quadraticCurveTo(size * 0.5, size * 0.76, size * 0.58, size * 0.74)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.moveTo(size * 0.39, size * 0.71)
    ctx.quadraticCurveTo(size * 0.5, size * 0.81, size * 0.61, size * 0.71)
    ctx.stroke()
  }

  return makeCanvasTexture(canvas, 1, 1)
}

export function getCartoonFaceTextures(options: CartoonFaceOptions): CartoonFaceTextures {
  const key = JSON.stringify(options)
  const cached = faceCache.get(key)
  if (cached) return cached
  const textures = {
    open: drawFace(options, false),
    blink: drawFace(options, true),
  }
  faceCache.set(key, textures)
  return textures
}
