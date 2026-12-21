import * as THREE from 'three'
import { seededNoise } from '../utils/noise'
import { makeCanvasTexture, makeLinearCanvasTexture } from '../utils/canvas'

type FabricKind = 'plaid' | 'denim' | 'straw'
type FabricMaps = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }

const cache = new Map<FabricKind, FabricMaps>()

export function makeFabricMaps(kind: FabricKind): FabricMaps {
  const cached = cache.get(kind)
  if (cached) return cached

  const size = 512
  const albedoCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  albedoCanvas.width = albedoCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size

  const albedo = albedoCanvas.getContext('2d')!
  const bump = bumpCanvas.getContext('2d')!

  const random = seededNoise(kind === 'plaid' ? 17 : kind === 'denim' ? 31 : 47)
  const baseColor = kind === 'plaid' ? '#81282a' : kind === 'denim' ? '#263f61' : '#c7a75d'
  albedo.fillStyle = baseColor
  albedo.fillRect(0, 0, size, size)
  bump.fillStyle = '#808080'
  bump.fillRect(0, 0, size, size)

  if (kind === 'plaid') {
    for (let offset = 0; offset < size; offset += 128) {
      albedo.fillStyle = 'rgba(25, 8, 10, 0.34)'
      albedo.fillRect(offset, 0, 17, size)
      albedo.fillRect(0, offset, size, 17)
      albedo.fillStyle = 'rgba(15, 10, 10, 0.22)'
      albedo.fillRect(offset + 39, 0, 5, size)
      albedo.fillRect(0, offset + 39, size, 5)
      albedo.fillStyle = 'rgba(230, 205, 190, 0.27)'
      albedo.fillRect(offset + 25, 0, 3, size)
      albedo.fillRect(0, offset + 25, size, 3)
    }
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const light = random() > 0.5
        albedo.fillStyle = light ? 'rgba(255,220,205,0.035)' : 'rgba(0,0,0,0.045)'
        albedo.fillRect(x, y, 1, 1)
        bump.fillStyle = light ? '#929292' : '#707070'
        bump.fillRect(x, y, 1, 1)
      }
    }
  } else if (kind === 'denim') {
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const shift = (Math.floor(y / 4) % 2) * 2
        const light = random() > 0.48
        albedo.fillStyle = light ? 'rgba(185,205,225,0.10)' : 'rgba(5,14,28,0.12)'
        albedo.fillRect(x + shift, y, 2, 3)
        bump.fillStyle = light ? '#969696' : '#696969'
        bump.fillRect(x + shift, y, 2, 3)
      }
    }
    for (let i = 0; i < 850; i++) {
      const x = Math.floor(random() * size)
      const y = Math.floor(random() * size)
      albedo.fillStyle = random() > 0.5 ? 'rgba(225,235,245,0.08)' : 'rgba(0,0,0,0.08)'
      albedo.fillRect(x, y, 1, 2)
    }
  } else {
    for (let y = 0; y < size; y += 5) {
      albedo.fillStyle = y % 10 === 0 ? 'rgba(115,78,24,0.20)' : 'rgba(255,235,170,0.20)'
      albedo.fillRect(0, y, size, 1)
      bump.fillStyle = y % 10 === 0 ? '#707070' : '#969696'
      bump.fillRect(0, y, size, 1)
    }
    for (let x = 0; x < size; x += 7) {
      albedo.fillStyle = x % 14 === 0 ? 'rgba(126,87,30,0.18)' : 'rgba(255,242,190,0.17)'
      albedo.fillRect(x, 0, 1, size)
      bump.fillStyle = x % 14 === 0 ? '#737373' : '#929292'
      bump.fillRect(x, 0, 1, size)
    }
  }

  const maps: FabricMaps = {
    map: makeCanvasTexture(albedoCanvas, kind === 'straw' ? 1 : 2, kind === 'straw' ? 1 : 2),
    bumpMap: makeLinearCanvasTexture(bumpCanvas, kind === 'straw' ? 1 : 2, kind === 'straw' ? 1 : 2),
  }
  cache.set(kind, maps)
  return maps
}

export function makeFabricMaterial(kind: FabricKind): THREE.MeshStandardMaterial {
  const maps = makeFabricMaps(kind)
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    bumpMap: maps.bumpMap,
    bumpScale: kind === 'straw' ? 0.035 : 0.018,
    roughness: kind === 'denim' ? 0.92 : 0.88,
    metalness: 0,
  })
}