import * as THREE from 'three'
import { makeCanvasTexture } from '../../core/canvas'
import {
  getExpressionSpec,
  getGenderFaceStyle,
  type BrowStyle,
  type EyeStyle,
  type FaceExpressionId,
  type FaceGender,
  type GenderFaceStyle,
  type MouthStyle,
} from './expressions'

/** Backward-compatible alias supporting all 40 dataset expressions. */
export type CartoonExpression = FaceExpressionId

export interface CartoonFaceOptions {
  skinColor: string
  gender?: FaceGender
  eyeColor?: string
  browColor?: string
  lipColor?: string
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
  getExpression: (id: FaceExpressionId, blink?: boolean) => THREE.CanvasTexture
  gender: FaceGender
}

const faceBundleCache = new Map<string, CartoonFaceTextures>()
const singleTexCache = new Map<string, THREE.CanvasTexture>()

function normalizeExpression(options: CartoonFaceOptions): FaceExpressionId {
  return options.expression ?? options.smile ?? 'happy'
}

function drawEyebrows(
  ctx: CanvasRenderingContext2D,
  style: BrowStyle,
  gender: GenderFaceStyle,
  browColor: string,
  eyeXs: [number, number],
  eyeY: number,
): void {
  ctx.strokeStyle = browColor
  ctx.lineWidth = gender.browWidth
  ctx.lineCap = 'round'
  const arch = gender.browArch

  for (let i = 0; i < 2; i++) {
    const x = eyeXs[i]!
    const dir = i === 0 ? 1 : -1
    ctx.beginPath()
    switch (style) {
      case 'raised':
        ctx.moveTo(x - 18, eyeY - 38)
        ctx.quadraticCurveTo(x, eyeY - 38 - 11 * arch, x + 18, eyeY - 38)
        break
      case 'surprised':
        ctx.moveTo(x - 18, eyeY - 42)
        ctx.quadraticCurveTo(x, eyeY - 42 - 14 * arch, x + 18, eyeY - 42)
        break
      case 'angry':
        ctx.moveTo(x - 19, eyeY - 36 - dir * 7)
        ctx.quadraticCurveTo(x, eyeY - 28, x + 19, eyeY - 36 + dir * 7)
        break
      case 'focused':
        ctx.moveTo(x - 18, eyeY - 33 - dir * 4)
        ctx.quadraticCurveTo(x, eyeY - 29, x + 18, eyeY - 33 + dir * 4)
        break
      case 'sad':
        ctx.moveTo(x - 17, eyeY - 35 + dir * 5)
        ctx.quadraticCurveTo(x, eyeY - 40, x + 17, eyeY - 35 - dir * 5)
        break
      case 'worried':
        ctx.moveTo(x - 18, eyeY - 31 + dir * 8)
        ctx.quadraticCurveTo(x, eyeY - 41, x + 18, eyeY - 31 - dir * 8)
        break
      case 'confused':
        if (i === 0) {
          ctx.moveTo(x - 18, eyeY - 34)
          ctx.quadraticCurveTo(x, eyeY - 46 * Math.max(1, arch * 0.9), x + 18, eyeY - 36)
        } else {
          ctx.moveTo(x - 18, eyeY - 28)
          ctx.quadraticCurveTo(x, eyeY - 30, x + 18, eyeY - 26)
        }
        break
      case 'smirk':
        if (i === 1) {
          ctx.moveTo(x - 17, eyeY - 38)
          ctx.quadraticCurveTo(x, eyeY - 47, x + 17, eyeY - 36)
        } else {
          ctx.moveTo(x - 17, eyeY - 30)
          ctx.quadraticCurveTo(x, eyeY - 32, x + 17, eyeY - 32)
        }
        break
      case 'happy':
        ctx.moveTo(x - 17, eyeY - 31 + dir * 1)
        ctx.quadraticCurveTo(x, eyeY - 31 - 8 * arch, x + 17, eyeY - 31 - dir * 1)
        break
      case 'neutral':
      default:
        ctx.moveTo(x - 17, eyeY - 32)
        ctx.quadraticCurveTo(x, eyeY - 32 - 4 * arch, x + 17, eyeY - 32)
        break
    }
    ctx.stroke()
  }
}

function drawStandardEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  eyeY: number,
  eyeColor: string,
  gender: GenderFaceStyle,
  showLashes: boolean,
  pupilOffsetX = 0,
  pupilOffsetY = 0,
  scaleX = 1,
  scaleY = 1,
  sparkle = false,
): void {
  const rx = 16 * gender.eyeScaleX * scaleX
  const ry = 20 * gender.eyeScaleY * scaleY
  const irx = 12 * gender.eyeScaleX * Math.min(scaleX, 1.08)
  const iry = 16 * gender.eyeScaleY * Math.min(scaleY, 1.08)
  const prx = 6.5 * gender.eyeScaleX
  const pry = 9 * gender.eyeScaleY
  const cl = gender.catchlightScale

  // Sclera
  ctx.fillStyle = '#fcfbf8'
  ctx.beginPath()
  ctx.ellipse(x, eyeY, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()

  // Iris
  ctx.fillStyle = eyeColor
  ctx.beginPath()
  ctx.ellipse(x + pupilOffsetX, eyeY + 1 + pupilOffsetY, irx, iry, 0, 0, Math.PI * 2)
  ctx.fill()

  // Pupil
  ctx.fillStyle = '#141110'
  ctx.beginPath()
  ctx.ellipse(x + pupilOffsetX, eyeY + 2 + pupilOffsetY, prx, pry, 0, 0, Math.PI * 2)
  ctx.fill()

  // Double catchlight
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x - 4.5 + pupilOffsetX * 0.4, eyeY - 5.5 + pupilOffsetY * 0.4, (sparkle ? 6.4 : 5.0) * cl, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x + 4.5 + pupilOffsetX * 0.4, eyeY + 5.5 + pupilOffsetY * 0.4, (sparkle ? 3.4 : 2.3) * cl, 0, Math.PI * 2)
  ctx.fill()

  if (sparkle) {
    ctx.beginPath()
    ctx.arc(x + 6, eyeY - 7, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }

  if (showLashes) {
    ctx.strokeStyle = '#221610'
    ctx.lineWidth = Math.max(5.5, gender.lashWidth)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.ellipse(x, eyeY - 1, rx + 1.5, ry + 0.5, 0, Math.PI * 1.12, Math.PI * 1.88)
    ctx.stroke()
    // Subtle outer winged flick for female look
    const flickDir = x < 128 ? -1 : 1
    ctx.beginPath()
    ctx.moveTo(x + flickDir * (rx - 1), eyeY - ry * 0.35)
    ctx.lineTo(x + flickDir * (rx + 6.5), eyeY - ry * 0.68)
    ctx.stroke()
  }
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  style: EyeStyle,
  blink: boolean,
  eyeColor: string,
  gender: GenderFaceStyle,
  showLashes: boolean,
  eyeXs: [number, number],
  eyeY: number,
): void {
  for (let i = 0; i < 2; i++) {
    const x = eyeXs[i]!
    const isLeft = i === 0

    if (blink && style !== 'happy_arc' && style !== 'heart' && style !== 'dizzy') {
      ctx.strokeStyle = '#241812'
      ctx.lineWidth = showLashes ? 8.5 : 7.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - 15, eyeY + 2)
      ctx.quadraticCurveTo(x, eyeY + 10, x + 15, eyeY + 2)
      ctx.stroke()
      continue
    }

    if (style === 'happy_arc' || (style === 'wink_left' && isLeft) || (style === 'wink_right' && !isLeft)) {
      ctx.strokeStyle = '#241812'
      ctx.lineWidth = showLashes ? 9.5 : 8.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x, eyeY + 6, 15, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      continue
    }

    switch (style) {
      case 'closed':
        ctx.strokeStyle = '#241812'
        ctx.lineWidth = showLashes ? 8.5 : 7.5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(x - 15, eyeY + 2)
        ctx.quadraticCurveTo(x, eyeY + 10, x + 15, eyeY + 2)
        ctx.stroke()
        break
      case 'wide':
        drawStandardEye(ctx, x, eyeY, eyeColor, gender, showLashes, 0, 0, 1.16, 1.18)
        break
      case 'narrow':
        drawStandardEye(ctx, x, eyeY + 2, eyeColor, gender, showLashes, 0, 0, 1.0, 0.70)
        break
      case 'angry':
        drawStandardEye(ctx, x, eyeY + 2, eyeColor, gender, showLashes, 0, 0, 1.0, 0.78)
        break
      case 'sad':
        drawStandardEye(ctx, x, eyeY + 2, eyeColor, gender, showLashes, 0, 2, 1.02, 0.94, true)
        break
      case 'sparkle':
        drawStandardEye(ctx, x, eyeY, eyeColor, gender, showLashes, 0, 0, 1.1, 1.12, true)
        break
      case 'side_left':
        drawStandardEye(ctx, x, eyeY, eyeColor, gender, showLashes, -4.5, 0)
        break
      case 'side_right':
        drawStandardEye(ctx, x, eyeY, eyeColor, gender, showLashes, 4.5, -1)
        break
      case 'heart': {
        ctx.fillStyle = '#e0425f'
        ctx.beginPath()
        const s = 13.5 * gender.eyeScaleX
        ctx.moveTo(x, eyeY + s * 0.95)
        ctx.bezierCurveTo(x - s * 1.4, eyeY + s * 0.1, x - s * 1.2, eyeY - s * 1.15, x, eyeY - s * 0.35)
        ctx.bezierCurveTo(x + s * 1.2, eyeY - s * 1.15, x + s * 1.4, eyeY + s * 0.1, x, eyeY + s * 0.95)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.75)'
        ctx.beginPath()
        ctx.arc(x - 4.5, eyeY - 4.5, 3.2, 0, Math.PI * 2)
        ctx.fill()
        break
      }
      case 'dizzy':
        ctx.strokeStyle = '#241812'
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(x - 12, eyeY - 10)
        ctx.lineTo(x + 12, eyeY + 10)
        ctx.moveTo(x + 12, eyeY - 10)
        ctx.lineTo(x - 12, eyeY + 10)
        ctx.stroke()
        break
      case 'normal':
      case 'wink_left':
      case 'wink_right':
      default:
        drawStandardEye(ctx, x, eyeY, eyeColor, gender, showLashes)
        break
    }
  }
}

function drawMouth(
  ctx: CanvasRenderingContext2D,
  style: MouthStyle,
  gender: GenderFaceStyle,
  lipColor: string | undefined,
  size: number,
): void {
  const strokeColor = lipColor ? '#5a2626' : '#47211a'
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = gender.mouthLineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const cx = size * 0.5
  const insideMouth = lipColor ?? '#a83c3c'

  switch (style) {
    case 'grin':
      ctx.fillStyle = '#fcfaf6'
      ctx.beginPath()
      ctx.moveTo(size * 0.31, size * 0.70)
      ctx.quadraticCurveTo(cx, size * 0.90, size * 0.69, size * 0.70)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(size * 0.34, size * 0.75)
      ctx.lineTo(size * 0.66, size * 0.75)
      ctx.stroke()
      break
    case 'laugh':
    case 'talk_happy':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.moveTo(size * 0.32, size * 0.70)
      ctx.quadraticCurveTo(cx, size * 0.91, size * 0.68, size * 0.70)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fcfaf6'
      ctx.fillRect(size * 0.37, size * 0.71, size * 0.26, size * 0.048)
      // Subtle tongue hint
      ctx.fillStyle = '#e56f6f'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.80, 14, 7, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'neutral':
    case 'serious':
      ctx.beginPath()
      ctx.moveTo(size * 0.39, size * 0.75)
      ctx.lineTo(size * 0.61, size * 0.75)
      ctx.stroke()
      break
    case 'sad':
    case 'worried':
      ctx.beginPath()
      ctx.moveTo(size * 0.38, size * 0.79)
      ctx.quadraticCurveTo(cx, size * 0.69, size * 0.62, size * 0.79)
      ctx.stroke()
      break
    case 'cry':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.moveTo(size * 0.35, size * 0.82)
      ctx.quadraticCurveTo(cx, size * 0.66, size * 0.65, size * 0.82)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      break
    case 'angry':
      ctx.beginPath()
      ctx.moveTo(size * 0.37, size * 0.80)
      ctx.quadraticCurveTo(cx, size * 0.70, size * 0.63, size * 0.80)
      ctx.stroke()
      break
    case 'furious':
      ctx.fillStyle = '#fcfaf6'
      ctx.beginPath()
      ctx.roundRect(size * 0.35, size * 0.71, size * 0.30, size * 0.11, 8)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(size * 0.36, size * 0.765)
      ctx.lineTo(size * 0.64, size * 0.765)
      ctx.stroke()
      break
    case 'surprised':
    case 'talk_o':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.75, 16, 18, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      break
    case 'shocked':
      ctx.fillStyle = '#8b2e2e'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.76, 20, 22, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fcfaf6'
      ctx.fillRect(size * 0.44, size * 0.695, size * 0.12, size * 0.032)
      break
    case 'shy':
      ctx.beginPath()
      ctx.moveTo(size * 0.43, size * 0.74)
      ctx.quadraticCurveTo(cx, size * 0.79, size * 0.57, size * 0.74)
      ctx.stroke()
      break
    case 'smirk':
      ctx.beginPath()
      ctx.moveTo(size * 0.39, size * 0.76)
      ctx.quadraticCurveTo(size * 0.53, size * 0.79, size * 0.64, size * 0.70)
      ctx.stroke()
      break
    case 'confused':
      ctx.beginPath()
      ctx.moveTo(size * 0.37, size * 0.76)
      ctx.bezierCurveTo(size * 0.44, size * 0.70, size * 0.54, size * 0.82, size * 0.63, size * 0.74)
      ctx.stroke()
      break
    case 'sleepy':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.76, 11, 13, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      break
    case 'thinking':
      ctx.beginPath()
      ctx.moveTo(size * 0.42, size * 0.76)
      ctx.quadraticCurveTo(size * 0.52, size * 0.74, size * 0.59, size * 0.75)
      ctx.stroke()
      break
    case 'proud':
      ctx.beginPath()
      ctx.moveTo(size * 0.38, size * 0.73)
      ctx.quadraticCurveTo(cx, size * 0.83, size * 0.62, size * 0.72)
      ctx.stroke()
      break
    case 'determined':
      ctx.beginPath()
      ctx.moveTo(size * 0.40, size * 0.74)
      ctx.quadraticCurveTo(size * 0.51, size * 0.79, size * 0.62, size * 0.72)
      ctx.stroke()
      break
    case 'cheeky':
      ctx.beginPath()
      ctx.moveTo(size * 0.37, size * 0.72)
      ctx.quadraticCurveTo(cx, size * 0.82, size * 0.63, size * 0.71)
      ctx.stroke()
      // Cute tongue sticking out
      ctx.fillStyle = '#e56f6f'
      ctx.beginPath()
      ctx.ellipse(size * 0.56, size * 0.785, 11, 10, 0.2, 0, Math.PI)
      ctx.fill()
      ctx.stroke()
      break
    case 'love':
      ctx.fillStyle = lipColor ?? '#e35f73'
      ctx.beginPath()
      ctx.moveTo(size * 0.37, size * 0.72)
      ctx.quadraticCurveTo(cx, size * 0.86, size * 0.63, size * 0.72)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      break
    // --- TALKING / LIP-SYNC VISEMES ---
    case 'talk_m':
      ctx.strokeStyle = lipColor ?? '#5a2626'
      ctx.beginPath()
      ctx.moveTo(size * 0.39, size * 0.745)
      ctx.quadraticCurveTo(cx, size * 0.76, size * 0.61, size * 0.745)
      ctx.stroke()
      break
    case 'talk_a':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.76, 22, 20, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fcfaf6'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.71, 15, 5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#e56f6f'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.81, 12, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'talk_i':
      ctx.fillStyle = '#fcfaf6'
      ctx.beginPath()
      ctx.roundRect(size * 0.33, size * 0.72, size * 0.34, size * 0.085, 10)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(size * 0.35, size * 0.762)
      ctx.lineTo(size * 0.65, size * 0.762)
      ctx.stroke()
      break
    case 'talk_u':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.755, 10, 12, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      break
    case 'talk_e':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.75, 22, 15, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fcfaf6'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.71, 14, 5, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'talk_f':
      ctx.fillStyle = insideMouth
      ctx.beginPath()
      ctx.roundRect(size * 0.37, size * 0.725, size * 0.26, size * 0.075, 8)
      ctx.fill()
      ctx.fillStyle = '#fcfaf6'
      ctx.fillRect(size * 0.40, size * 0.725, size * 0.20, size * 0.036)
      ctx.stroke()
      break
    case 'talk_angry':
      ctx.fillStyle = '#8e2d2d'
      ctx.beginPath()
      ctx.moveTo(size * 0.35, size * 0.80)
      ctx.quadraticCurveTo(cx, size * 0.67, size * 0.65, size * 0.80)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fcfaf6'
      ctx.fillRect(size * 0.40, size * 0.755, size * 0.20, size * 0.032)
      break
    case 'talk_sad':
      ctx.fillStyle = '#a83c3c'
      ctx.beginPath()
      ctx.ellipse(cx, size * 0.77, 15, 11, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      break
    case 'smile':
    default:
      ctx.fillStyle = '#fcfaf6'
      ctx.beginPath()
      ctx.moveTo(size * 0.35, size * 0.71)
      ctx.quadraticCurveTo(cx, size * 0.86, size * 0.65, size * 0.71)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      if (lipColor) {
        ctx.strokeStyle = lipColor
        ctx.lineWidth = 3.2
        ctx.beginPath()
        ctx.moveTo(size * 0.36, size * 0.72)
        ctx.quadraticCurveTo(cx, size * 0.85, size * 0.64, size * 0.72)
        ctx.stroke()
      }
      break
  }
}

function drawFace(
  options: CartoonFaceOptions,
  expressionId: FaceExpressionId,
  blink: boolean,
): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')

  const gender = getGenderFaceStyle(options.gender ?? (options.lashes ? 'female' : 'neutral'))
  const spec = getExpressionSpec(expressionId)
  const showLashes = options.lashes ?? gender.lashes
  const lipColor = options.lipColor ?? gender.defaultLipColor
  const useStubble = options.stubble ?? gender.defaultStubble

  // Transparent decal so face features blend seamlessly onto the rounded head surface
  ctx.clearRect(0, 0, size, size)

  // Soft warm lower jaw shading for subtle stubble (male / opted-in)
  if (useStubble) {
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

  // Toy-style warm rosy cheeks (stronger default for female or rosy expressions)
  const blushEnabled = options.blush ?? gender.defaultBlush
  const blushStrength = blushEnabled ? Math.max(gender.blushAlpha, spec.blushLevel * 0.55) : spec.blushLevel * 0.42
  if (blushStrength > 0.05) {
    ctx.fillStyle = `rgba(235, 114, 118, ${Math.min(0.62, blushStrength).toFixed(2)})`
    ctx.beginPath()
    ctx.ellipse(size * 0.23, size * 0.60, 19, 11, 0, 0, Math.PI * 2)
    ctx.ellipse(size * 0.77, size * 0.60, 19, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  const eyeY = size * 0.46
  const eyeXs: [number, number] = [size * 0.34, size * 0.66]
  const browColor = options.browColor ?? '#3b2b20'
  const eyeColor = options.eyeColor ?? '#241812'

  drawEyebrows(ctx, spec.brows, gender, browColor, eyeXs, eyeY)
  drawEyes(ctx, spec.eyes, blink, eyeColor, gender, showLashes, eyeXs, eyeY)

  // Tears for crying
  if (spec.tear) {
    ctx.fillStyle = 'rgba(116, 195, 245, 0.85)'
    for (const x of eyeXs) {
      ctx.beginPath()
      ctx.moveTo(x, eyeY + 12)
      ctx.quadraticCurveTo(x - 8, eyeY + 34, x, eyeY + 42)
      ctx.quadraticCurveTo(x + 8, eyeY + 34, x, eyeY + 12)
      ctx.fill()
    }
  }

  // Comic sweat drop
  if (spec.sweat) {
    ctx.fillStyle = 'rgba(130, 206, 250, 0.88)'
    ctx.strokeStyle = 'rgba(54, 118, 168, 0.65)'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(size * 0.82, size * 0.25)
    ctx.quadraticCurveTo(size * 0.77, size * 0.36, size * 0.82, size * 0.39)
    ctx.quadraticCurveTo(size * 0.87, size * 0.36, size * 0.82, size * 0.25)
    ctx.fill()
    ctx.stroke()
  }

  // Sparkle accent
  if (spec.sparkle) {
    ctx.fillStyle = 'rgba(255, 246, 178, 0.95)'
    const sx = size * 0.16
    const sy = size * 0.36
    ctx.beginPath()
    ctx.moveTo(sx, sy - 10)
    ctx.lineTo(sx + 3, sy - 3)
    ctx.lineTo(sx + 10, sy)
    ctx.lineTo(sx + 3, sy + 3)
    ctx.lineTo(sx, sy + 10)
    ctx.lineTo(sx - 3, sy + 3)
    ctx.lineTo(sx - 10, sy)
    ctx.lineTo(sx - 3, sy - 3)
    ctx.closePath()
    ctx.fill()
  }

  // Tiny toy nose dot/shadow
  ctx.fillStyle = `rgba(120, 68, 38, ${gender.noseAlpha.toFixed(2)})`
  ctx.beginPath()
  ctx.ellipse(size * 0.5, size * 0.60, 7, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()

  drawMouth(ctx, spec.mouth, gender, lipColor, size)

  return makeCanvasTexture(canvas, 1, 1)
}

export function getCartoonFaceTextures(options: CartoonFaceOptions): CartoonFaceTextures {
  const key = JSON.stringify(options)
  const cached = faceBundleCache.get(key)
  if (cached) return cached

  const resolvedGender: FaceGender = options.gender ?? (options.lashes ? 'female' : 'neutral')
  const defaultExpr = normalizeExpression(options)

  const getExpression = (id: FaceExpressionId, blink = false): THREE.CanvasTexture => {
    const texKey = `${key}::${id}::${blink ? 'b' : 'o'}`
    let tex = singleTexCache.get(texKey)
    if (!tex) {
      tex = drawFace(options, id, blink)
      singleTexCache.set(texKey, tex)
    }
    return tex
  }

  const textures: CartoonFaceTextures = {
    open: getExpression(defaultExpr, false),
    blink: getExpression(defaultExpr, true),
    expressions: {
      happy: getExpression('happy', false),
      explaining: getExpression('explaining', false),
      working: getExpression('working', false),
      laughing: getExpression('laughing', false),
    },
    getExpression,
    gender: resolvedGender,
  }
  faceBundleCache.set(key, textures)
  return textures
}
