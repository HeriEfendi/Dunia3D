import * as THREE from 'three'
import { makeLinearCanvasTexture } from '../../core/canvas'
import { seededNoise } from '../../core/noise'

let bumpCache: THREE.CanvasTexture | undefined

export function makeSkinBumpTexture(): THREE.CanvasTexture {
  if (bumpCache) return bumpCache
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable')
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 256, 256)
  const random = seededNoise(83)
  for (let i = 0; i < 9500; i++) {
    const shade = Math.round(112 + random() * 36)
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`
    ctx.fillRect(random() * 256, random() * 256, 1, 1)
  }
  bumpCache = makeLinearCanvasTexture(canvas, 2, 2)
  return bumpCache
}

export function createSkinMaterial(color: number, lightVariant = false): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: lightVariant ? 0.82 : 0.78,
    metalness: 0,
    bumpMap: makeSkinBumpTexture(),
    bumpScale: lightVariant ? 0.007 : 0.012,
    sheen: 0.12,
    sheenRoughness: 0.9,
  })
}
