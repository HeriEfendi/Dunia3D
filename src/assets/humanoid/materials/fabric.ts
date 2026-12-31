import * as THREE from 'three'
import { makeCanvasTexture, makeLinearCanvasTexture } from '../../core/canvas'
import { seededNoise } from '../../core/noise'
import { makeSurfaceMaterial } from '../../core/performance'
export type FabricKind = 'plaid' | 'denim' | 'straw' | 'plain'
type FabricMaps = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }
const cache = new Map<string, FabricMaps>()

export function makeFabricMaps(kind: FabricKind, baseColor?: string): FabricMaps {
  const defaultBase =
    kind === 'plaid' ? '#81282a' :
    kind === 'denim' ? '#263f61' :
    kind === 'straw' ? '#c7a75d' :
    '#5e6f52'
  const base = baseColor ?? defaultBase
  const key = `${kind}:${base}`
  const cached = cache.get(key)
  if (cached) return cached

  const size = 512
  const albedoCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  albedoCanvas.width = albedoCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size
  const albedo = albedoCanvas.getContext('2d')
  const bump = bumpCanvas.getContext('2d')
  if (!albedo || !bump) throw new Error('Canvas 2D context is unavailable')

  const random = seededNoise(kind === 'plaid' ? 17 : kind === 'denim' ? 31 : kind === 'straw' ? 47 : 61)
  albedo.fillStyle = base
  albedo.fillRect(0, 0, size, size)
  bump.fillStyle = '#808080'
  bump.fillRect(0, 0, size, size)

  if (kind === 'plaid') {
    for (let offset = 0; offset < size; offset += 128) {
      albedo.fillStyle = 'rgba(25,8,10,.34)'; albedo.fillRect(offset, 0, 17, size); albedo.fillRect(0, offset, size, 17)
      albedo.fillStyle = 'rgba(15,10,10,.22)'; albedo.fillRect(offset + 39, 0, 5, size); albedo.fillRect(0, offset + 39, size, 5)
      albedo.fillStyle = 'rgba(230,205,190,.27)'; albedo.fillRect(offset + 25, 0, 3, size); albedo.fillRect(0, offset + 25, size, 3)
      albedo.fillStyle = 'rgba(205,165,145,.18)'; albedo.fillRect(offset + 31, 0, 1, size); albedo.fillRect(0, offset + 31, size, 1)
    }
    for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) {
      const light = random() > 0.5
      albedo.fillStyle = light ? 'rgba(255,220,205,.035)' : 'rgba(0,0,0,.045)'; albedo.fillRect(x, y, 1, 1)
      bump.fillStyle = light ? '#929292' : '#707070'; bump.fillRect(x, y, 1, 1)
    }
  } else if (kind === 'denim') {
    for (let y = 0; y < size; y += 4) for (let x = 0; x < size; x += 4) {
      const shift = Math.floor(y / 4) % 2 * 2, light = random() > 0.48
      albedo.fillStyle = light ? 'rgba(185,205,225,.10)' : 'rgba(5,14,28,.12)'; albedo.fillRect(x + shift, y, 2, 3)
      bump.fillStyle = light ? '#969696' : '#696969'; bump.fillRect(x + shift, y, 2, 3)
    }
    for (let i = 0; i < 850; i++) {
      albedo.fillStyle = random() > 0.5 ? 'rgba(225,235,245,.08)' : 'rgba(0,0,0,.08)'
      albedo.fillRect(random() * size, random() * size, 1, 2)
    }
  } else if (kind === 'straw') {
    for (let y = 0; y < size; y += 5) {
      albedo.fillStyle = y % 10 === 0 ? 'rgba(115,78,24,.20)' : 'rgba(255,235,170,.20)'; albedo.fillRect(0, y, size, 1)
      bump.fillStyle = y % 10 === 0 ? '#707070' : '#969696'; bump.fillRect(0, y, size, 1)
    }
    for (let x = 0; x < size; x += 7) {
      albedo.fillStyle = x % 14 === 0 ? 'rgba(126,87,30,.18)' : 'rgba(255,242,190,.17)'; albedo.fillRect(x, 0, 1, size)
      bump.fillStyle = x % 14 === 0 ? '#737373' : '#929292'; bump.fillRect(x, 0, 1, size)
    }
    for (let i = 0; i < 1800; i++) {
      albedo.fillStyle = random() > 0.5 ? 'rgba(255,245,205,.13)' : 'rgba(95,65,25,.12)'
      albedo.fillRect(random() * size, random() * size, 2, 1)
    }
  } else {
    // Plain woven cotton/linen with subtle cross-hatch weave.
    for (let y = 0; y < size; y += 3) for (let x = 0; x < size; x += 3) {
      const light = random() > 0.5
      albedo.fillStyle = light ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)'
      albedo.fillRect(x, y, 2, 2)
      bump.fillStyle = light ? '#8d8d8d' : '#747474'
      bump.fillRect(x, y, 2, 2)
    }
  }

  const repeat = kind === 'straw' ? 1 : 2
  const maps = {
    map: makeCanvasTexture(albedoCanvas, repeat, repeat),
    bumpMap: makeLinearCanvasTexture(bumpCanvas, repeat, repeat),
  }
  cache.set(key, maps)
  return maps
}

export function makeFabricMaterial(kind: FabricKind, baseColor?: string): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const maps = makeFabricMaps(kind, baseColor)
  return makeSurfaceMaterial({
    color: 0xffffff,
    map: maps.map,
    bumpMap: maps.bumpMap,
    bumpScale: kind === 'straw' ? 0.035 : 0.018,
    roughness: kind === 'denim' ? 0.92 : 0.88,
  })
}
