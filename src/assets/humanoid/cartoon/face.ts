import * as THREE from 'three'
import { makeCanvasTexture } from '../../core/canvas'

export type CartoonExpression = 'happy' | 'explaining' | 'working' | 'laughing' | 'smile' | 'grin' | 'neutral'

export interface CartoonFaceOptions {
  skinColor: string
  eyeColor?: string
  browColor?: string
  stubble?: boolean
  stubbleColor?: string
  blush?: boolean
  smile?: 'smile' | 'grin' | 'neutral'
  expression?: CartoonExpression
  lashes?: boolean
}

export interface CartoonFaceTextures {
  open: THREE.CanvasTexture
  blink: THREE.CanvasTexture
  expressions: Record<'happy' | 'explaining' | 'working' | 'laughing', THREE.CanvasTexture>
}

const faceCache = new Map<string, CartoonFaceTextures>()

function normalizeExpression(options: CartoonFaceOptions): 'happy' | 'explaining' | 'working' | 'laughing' {
  const expr = options.expression ?? options.smile ?? 'happy'
  if (expr === 'explaining') return 'explaining'
  if (expr === 'working') return 'working'
  if (expr === 'laughing' || expr === 'grin') return 'laughing'
  return 'happy'
}

function drawFace(
  options: CartoonFaceOptions,
  expression: 'happy' | 'explaining' | 'working' | 'laughing',
  blink: boolean,
): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')

  // Transparent decal so face features blend seamlessly onto the rounded head surface
  ctx.clearRect(0, 0, size, size)

  // Soft warm lower jaw shading for subtle stubble (fades out at edges)
  if (options.stubble) {
    const grad = ctx.createRadialGradient(
      size * 0.5, size * 0.78, size * 0.08,
      size * 0.5, size * 0.78, size * 0.34,
    )
    grad.addColorStop(0, options.stubbleColor ?? 'rgba(60, 48, 40, 0.26)')
    grad.addColorStop(0.65, options.stubbleColor ?? 'rgba(60, 48, 40, 0.14)')
    grad.addColorStop(1, 'rgba(60, 48, 40, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(size * 0.5, size * 0.78, size * 0.34, size * 0.20, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Toy-style warm rosy cheeks
  if (options.blush || expression === 'laughing') {
    ctx.fillStyle = expression === 'laughing' ? 'rgba(235, 112, 112, 0.40)' : 'rgba(232, 120, 118, 0.30)'
    ctx.beginPath()
    ctx.ellipse(size * 0.23, size * 0.60, 19, 11, 0, 0, Math.PI * 2)
    ctx.ellipse(size * 0.77, size * 0.60, 19, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  const eyeY = size * 0.46
  const eyeXs = [size * 0.34, size * 0.66]
  const browColor = options.browColor ?? '#3b2b20'
  const eyeColor = options.eyeColor ?? '#241812'

  // Expressive eyebrows (LEGO/Roblox clarity)
  ctx.strokeStyle = browColor
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  for (let i = 0; i < 2; i++) {
    const x = eyeXs[i]!
    const dir = i === 0 ? 1 : -1
    ctx.beginPath()
    if (expression === 'explaining') {
      ctx.moveTo(x - 18, eyeY - 38)
      ctx.quadraticCurveTo(x, eyeY - 48, x + 18, eyeY - 38)
    } else if (expression === 'working') {
      ctx.moveTo(x - 18, eyeY - 34 + dir * 5)
      ctx.quadraticCurveTo(x, eyeY - 30, x + 18, eyeY - 34 - dir * 5)
    } else if (expression === 'laughing') {
      ctx.moveTo(x - 17, eyeY - 36)
      ctx.quadraticCurveTo(x, eyeY - 44, x + 17, eyeY - 36)
    } else {
      ctx.moveTo(x - 17, eyeY - 31 + dir * 1)
      ctx.quadraticCurveTo(x, eyeY - 38, x + 17, eyeY - 31 - dir * 1)
    }
    ctx.stroke()
  }

  // Eyes (glossy bold toy style + laughing arcs + blink)
  for (let i = 0; i < 2; i++) {
    const x = eyeXs[i]!
    if (expression === 'laughing') {
      ctx.strokeStyle = '#241812'
      ctx.lineWidth = 9
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x, eyeY + 6, 15, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      continue
    }
    if (blink) {
      ctx.strokeStyle = '#241812'
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - 15, eyeY + 2)
      ctx.quadraticCurveTo(x, eyeY + 10, x + 15, eyeY + 2)
      ctx.stroke()
      continue
    }

    // Crisp bright sclera rim
    ctx.fillStyle = '#fcfbf8'
    ctx.beginPath()
    ctx.ellipse(x, eyeY, 16, 20, 0, 0, Math.PI * 2)
    ctx.fill()

    // Large glossy LEGO/Roblox iris
    ctx.fillStyle = eyeColor
    ctx.beginPath()
    ctx.ellipse(x, eyeY + 1, 12, 16, 0, 0, Math.PI * 2)
    ctx.fill()

    // Core dark pupil
    ctx.fillStyle = '#141110'
    ctx.beginPath()
    ctx.ellipse(x, eyeY + 2, 6.5, 9, 0, 0, Math.PI * 2)
    ctx.fill()

    // Iconic bright double catchlight
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x - 4.5, eyeY - 5.5, 5.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + 4.5, eyeY + 5.5, 2.4, 0, Math.PI * 2)
    ctx.fill()

    if (options.lashes) {
      ctx.strokeStyle = '#221610'
      ctx.lineWidth = 6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x, eyeY, 17, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
    }
  }

  // Cute tiny toy nose dot/shadow
  ctx.fillStyle = 'rgba(120, 68, 38, 0.22)'
  ctx.beginPath()
  ctx.ellipse(size * 0.5, size * 0.60, 7, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Mouth (4 clear LEGO/Roblox expressions)
  ctx.strokeStyle = '#47211a'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  if (expression === 'laughing') {
    ctx.fillStyle = '#a83c3c'
    ctx.beginPath()
    ctx.moveTo(size * 0.32, size * 0.70)
    ctx.quadraticCurveTo(size * 0.5, size * 0.90, size * 0.68, size * 0.70)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Bright top teeth band
    ctx.fillStyle = '#fcfaf6'
    ctx.fillRect(size * 0.37, size * 0.71, size * 0.26, size * 0.048)
  } else if (expression === 'explaining') {
    ctx.fillStyle = '#a83c3c'
    ctx.beginPath()
    ctx.ellipse(size * 0.5, size * 0.75, 22, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fcfaf6'
    ctx.beginPath()
    ctx.ellipse(size * 0.5, size * 0.71, 14, 5, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (expression === 'working') {
    ctx.beginPath()
    ctx.moveTo(size * 0.40, size * 0.74)
    ctx.quadraticCurveTo(size * 0.51, size * 0.79, size * 0.62, size * 0.72)
    ctx.stroke()
  } else {
    // Classic bright cheerful LEGO smile with teeth
    ctx.fillStyle = '#fcfaf6'
    ctx.beginPath()
    ctx.moveTo(size * 0.35, size * 0.71)
    ctx.quadraticCurveTo(size * 0.5, size * 0.86, size * 0.65, size * 0.71)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  return makeCanvasTexture(canvas, 1, 1)
}

export function getCartoonFaceTextures(options: CartoonFaceOptions): CartoonFaceTextures {
  const key = JSON.stringify(options)
  const cached = faceCache.get(key)
  if (cached) return cached

  const defaultExpr = normalizeExpression(options)
  const expressions: Record<'happy' | 'explaining' | 'working' | 'laughing', THREE.CanvasTexture> = {
    happy: drawFace(options, 'happy', false),
    explaining: drawFace(options, 'explaining', false),
    working: drawFace(options, 'working', false),
    laughing: drawFace(options, 'laughing', false),
  }
  const textures: CartoonFaceTextures = {
    open: expressions[defaultExpr],
    blink: drawFace(options, defaultExpr, true),
    expressions,
  }
  faceCache.set(key, textures)
  return textures
}
