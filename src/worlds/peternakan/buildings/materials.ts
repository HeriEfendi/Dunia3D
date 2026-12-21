import * as THREE from 'three'

type TexturePair = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }

const pairCache = new Map<string, TexturePair>()
const materialCache = new Map<string, THREE.MeshStandardMaterial>()

function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 8
  return tex
}

function buildPair(
  key: string,
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (albedo: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, size: number, rand: () => number) => void,
  seed: number,
): TexturePair {
  const cacheKey = `${key}:${repeatX}:${repeatY}`
  const existing = pairCache.get(cacheKey)
  if (existing) return existing

  const albedoCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  albedoCanvas.width = albedoCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size
  const albedo = albedoCanvas.getContext('2d')!
  const bump = bumpCanvas.getContext('2d')!
  bump.fillStyle = '#808080'
  bump.fillRect(0, 0, size, size)

  draw(albedo, bump, size, seededRandom(seed))

  const pair = {
    map: finalizeTexture(albedoCanvas, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bumpCanvas, repeatX, repeatY, false),
  }
  pairCache.set(cacheKey, pair)
  return pair
}

export function getWoodSidingMaterial(color: number, repeatX = 2, repeatY = 1, vertical = true): THREE.MeshStandardMaterial {
  const key = `wood:${color}:${repeatX}:${repeatY}:${vertical}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildPair(
    `wood-${baseHex}-${vertical}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex
      a.fillRect(0, 0, s, s)
      const planks = 8
      const step = s / planks
      for (let i = 0; i < planks; i++) {
        const shade = (rand() - 0.5) * 0.14
        a.fillStyle = shade >= 0 ? `rgba(255,245,230,${shade})` : `rgba(20,10,5,${-shade})`
        if (vertical) {
          a.fillRect(i * step, 0, step, s)
          // Plank seam groove
          a.fillStyle = 'rgba(0,0,0,0.28)'
          a.fillRect(i * step, 0, 2, s)
          a.fillStyle = 'rgba(255,255,255,0.08)'
          a.fillRect(i * step + 2, 0, 2, s)
          b.fillStyle = '#383838'
          b.fillRect(i * step, 0, 2, s)
          b.fillStyle = '#a4a4a4'
          b.fillRect(i * step + 2, 0, 3, s)
        } else {
          a.fillRect(0, i * step, s, step)
          a.fillStyle = 'rgba(0,0,0,0.24)'
          a.fillRect(0, i * step, s, 2)
          a.fillStyle = 'rgba(255,255,255,0.09)'
          a.fillRect(0, i * step + 2, s, 2)
          b.fillStyle = '#404040'
          b.fillRect(0, i * step, s, 3)
          b.fillStyle = '#a8a8a8'
          b.fillRect(0, i * step + step - 4, s, 4)
        }
      }
      // Fine wood grain fibers
      for (let i = 0; i < 650; i++) {
        const alpha = 0.03 + rand() * 0.06
        a.fillStyle = rand() > 0.5 ? `rgba(255,240,220,${alpha})` : `rgba(0,0,0,${alpha})`
        const v = Math.round(115 + (rand() - 0.5) * 40)
        b.fillStyle = `rgb(${v},${v},${v})`
        if (vertical) {
          const x = rand() * s, y = rand() * s, h = 10 + rand() * 34
          a.fillRect(x, y, 1, h)
          b.fillRect(x, y, 1, h)
        } else {
          const x = rand() * s, y = rand() * s, w = 10 + rand() * 34
          a.fillRect(x, y, w, 1)
          b.fillRect(x, y, w, 1)
        }
      }
    },
    color ^ (vertical ? 101 : 211),
  )

  const mat = new THREE.MeshStandardMaterial({
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0,
  })
  materialCache.set(key, mat)
  return mat
}

export function getRoofMaterial(kind: 'metal' | 'shingle' | 'slate', color: number, repeatX = 3, repeatY = 2): THREE.MeshStandardMaterial {
  const key = `roof:${kind}:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildPair(
    `roof-${kind}-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex
      a.fillRect(0, 0, s, s)
      if (kind === 'metal') {
        const ribs = 16
        const step = s / ribs
        for (let i = 0; i < ribs; i++) {
          const x = i * step
          a.fillStyle = 'rgba(0,0,0,0.22)'
          a.fillRect(x, 0, step * 0.25, s)
          a.fillStyle = 'rgba(255,255,255,0.12)'
          a.fillRect(x + step * 0.25, 0, step * 0.2, s)
          b.fillStyle = '#505050'
          b.fillRect(x, 0, step * 0.25, s)
          b.fillStyle = '#c8c8c8'
          b.fillRect(x + step * 0.25, 0, step * 0.25, s)
        }
      } else {
        const rows = 10
        const cols = 8
        const rh = s / rows
        const cw = s / cols
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (cw * 0.5)
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + offset
            const y = r * rh
            const shade = (rand() - 0.5) * 0.16
            a.fillStyle = shade >= 0 ? `rgba(255,245,235,${shade})` : `rgba(0,0,0,${-shade})`
            a.fillRect(x, y, cw - 1, rh - 1)
            a.fillStyle = 'rgba(0,0,0,0.34)'
            a.fillRect(x, y + rh - 2.5, cw, 2.5)
            a.fillRect(x, y, 1.5, rh)
            b.fillStyle = '#404040'
            b.fillRect(x, y + rh - 3, cw, 3)
            b.fillStyle = '#b4b4b4'
            b.fillRect(x + 2, y + 2, cw - 4, rh - 6)
          }
        }
      }
      for (let i = 0; i < 900; i++) {
        a.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)'
        a.fillRect(rand() * s, rand() * s, 2, 2)
      }
    },
    color ^ 409,
  )

  const mat = new THREE.MeshStandardMaterial({
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: kind === 'metal' ? 0.04 : 0.048,
    roughness: kind === 'metal' ? 0.48 : 0.84,
    metalness: kind === 'metal' ? 0.45 : 0.04,
  })
  materialCache.set(key, mat)
  return mat
}

export function getStoneMaterial(color = 0x8b8a83, repeatX = 3, repeatY = 1): THREE.MeshStandardMaterial {
  const key = `stone:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildPair(
    `stone-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = '#5a5953' // mortar
      a.fillRect(0, 0, s, s)
      b.fillStyle = '#383838'
      b.fillRect(0, 0, s, s)

      const rows = 6
      const rh = s / rows
      for (let r = 0; r < rows; r++) {
        let x = r % 2 === 0 ? 0 : -24
        while (x < s) {
          const w = 38 + rand() * 34
          const shade = Math.round((rand() - 0.5) * 42)
          const cr = THREE.MathUtils.clamp(((color >> 16) & 255) + shade, 60, 220)
          const cg = THREE.MathUtils.clamp(((color >> 8) & 255) + shade - 2, 58, 215)
          const cb = THREE.MathUtils.clamp((color & 255) + shade - 4, 55, 210)
          a.fillStyle = `rgb(${cr},${cg},${cb})`
          a.fillRect(x + 2, r * rh + 2, w - 4, rh - 4)
          const bv = Math.round(145 + (rand() - 0.5) * 50)
          b.fillStyle = `rgb(${bv},${bv},${bv})`
          b.fillRect(x + 2, r * rh + 2, w - 4, rh - 4)
          x += w
        }
      }
      for (let i = 0; i < 1200; i++) {
        a.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'
        a.fillRect(rand() * s, rand() * s, 2, 2)
      }
    },
    color ^ 613,
  )

  const mat = new THREE.MeshStandardMaterial({
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0,
  })
  materialCache.set(key, mat)
  return mat
}

export function getStuccoMaterial(color = 0xf0e6d0, repeatX = 2, repeatY = 2): THREE.MeshStandardMaterial {
  const key = `stucco:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildPair(
    `stucco-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex
      a.fillRect(0, 0, s, s)
      for (let i = 0; i < 3200; i++) {
        const x = rand() * s, y = rand() * s, r = 1 + rand() * 3.5
        a.fillStyle = rand() > 0.5 ? 'rgba(255,255,250,0.08)' : 'rgba(110,95,70,0.055)'
        a.fillRect(x, y, r, r)
        const v = Math.round(128 + (rand() - 0.5) * 44)
        b.fillStyle = `rgb(${v},${v},${v})`
        b.fillRect(x, y, r, r)
      }
    },
    color ^ 733,
  )

  const mat = new THREE.MeshStandardMaterial({
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: 0.022,
    roughness: 0.90,
    metalness: 0,
  })
  materialCache.set(key, mat)
  return mat
}

export function getCorrugatedMetalMaterial(color = 0xbac5cd, repeatX = 4, repeatY = 2): THREE.MeshStandardMaterial {
  const key = `galv:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildPair(
    `galv-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex
      a.fillRect(0, 0, s, s)
      const courses = 8
      const ch = s / courses
      for (let r = 0; r < courses; r++) {
        const shade = (rand() - 0.5) * 0.08
        a.fillStyle = shade >= 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`
        a.fillRect(0, r * ch, s, ch)
        a.fillStyle = 'rgba(0,0,0,0.18)'
        a.fillRect(0, r * ch, s, 2)
        b.fillStyle = '#555555'
        b.fillRect(0, r * ch, s, 2)
        for (let x = 0; x < s; x += 8) {
          a.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'
          a.fillRect(x, r * ch + 2, 4, ch - 2)
          b.fillStyle = x % 16 === 0 ? '#a8a8a8' : '#707070'
          b.fillRect(x, r * ch + 2, 4, ch - 2)
        }
      }
      // Subtle vertical seam bolts
      for (let r = 0; r < courses; r++) {
        for (let x = 16; x < s; x += 64) {
          a.fillStyle = 'rgba(40,48,54,0.35)'
          a.fillRect(x, r * ch + 6, 3, 3)
          a.fillRect(x, r * ch + ch - 9, 3, 3)
        }
      }
    },
    color ^ 887,
  )

  const mat = new THREE.MeshStandardMaterial({
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: 0.025,
    roughness: 0.40,
    metalness: 0.62,
  })
  materialCache.set(key, mat)
  return mat
}

export function getWindowGlassMaterial(): THREE.MeshStandardMaterial {
  const key = 'window:glass'
  const cached = materialCache.get(key)
  if (cached) return cached
  const mat = new THREE.MeshStandardMaterial({
    color: 0x7eb4d6,
    emissive: 0x1a3448,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.35,
  })
  materialCache.set(key, mat)
  return mat
}

export function getBrickMaterial(color = 0x8e4232, repeatX = 1.5, repeatY = 2.5): THREE.MeshStandardMaterial {
  const key = `brick:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached
  const pair = buildPair(
    `brick-${color}`,
    128,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = '#c5bdb0'
      a.fillRect(0, 0, s, s)
      b.fillStyle = '#404040'
      b.fillRect(0, 0, s, s)
      const rows = 8, cols = 4, rh = s / rows, cw = s / cols
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5)
        for (let c = -1; c <= cols; c++) {
          const shade = Math.round((rand() - 0.5) * 34)
          const cr = THREE.MathUtils.clamp(((color >> 16) & 255) + shade, 60, 200)
          const cg = THREE.MathUtils.clamp(((color >> 8) & 255) + Math.round(shade * 0.6), 30, 140)
          const cb = THREE.MathUtils.clamp((color & 255) + Math.round(shade * 0.5), 25, 130)
          a.fillStyle = `rgb(${cr},${cg},${cb})`
          a.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3)
          b.fillStyle = '#b4b4b4'
          b.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3)
        }
      }
    },
    color ^ 941,
  )
  const mat = new THREE.MeshStandardMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.032, roughness: 0.9 })
  materialCache.set(key, mat)
  return mat
}

export function getBarkMaterial(color = 0x563c27, repeatX = 1.5, repeatY = 2.2): THREE.MeshStandardMaterial {
  const key = `bark:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached
  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildPair(
    `bark-${baseHex}`,
    128,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex
      a.fillRect(0, 0, s, s)
      for (let i = 0; i < 420; i++) {
        const x = rand() * s, y = rand() * s, w = 1 + rand() * 3, h = 10 + rand() * 28
        a.fillStyle = rand() > 0.45 ? 'rgba(20,12,6,0.32)' : 'rgba(135,105,78,0.22)'
        a.fillRect(x, y, w, h)
        const v = rand() > 0.45 ? 70 : 175
        b.fillStyle = `rgb(${v},${v},${v})`
        b.fillRect(x, y, w, h)
      }
    },
    color ^ 1223,
  )
  const mat = new THREE.MeshStandardMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.055, roughness: 0.95 })
  materialCache.set(key, mat)
  return mat
}

export function getHayMaterial(): THREE.MeshStandardMaterial {
  const key = 'hay:bale'
  const cached = materialCache.get(key)
  if (cached) return cached
  const pair = buildPair(
    'hay',
    128,
    2,
    1.5,
    (a, b, s, rand) => {
      a.fillStyle = '#c8a542'
      a.fillRect(0, 0, s, s)
      for (let i = 0; i < 950; i++) {
        const x = rand() * s, y = rand() * s, len = 10 + rand() * 24
        a.strokeStyle = rand() > 0.45 ? 'rgba(242,218,118,0.55)' : 'rgba(128,96,26,0.38)'
        a.lineWidth = 1 + rand() * 1.2
        a.beginPath(); a.moveTo(x, y); a.lineTo(x + len, y + (rand() - 0.5) * 4); a.stroke()
        const v = rand() > 0.5 ? 165 : 95
        b.strokeStyle = `rgb(${v},${v},${v})`
        b.lineWidth = 1
        b.beginPath(); b.moveTo(x, y); b.lineTo(x + len, y + (rand() - 0.5) * 4); b.stroke()
      }
    },
    1447,
  )
  const mat = new THREE.MeshStandardMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.04, roughness: 0.96 })
  materialCache.set(key, mat)
  return mat
}

export function getIronMaterial(): THREE.MeshStandardMaterial {
  const key = 'iron:dark'
  const cached = materialCache.get(key)
  if (cached) return cached
  const mat = new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.52, metalness: 0.72 })
  materialCache.set(key, mat)
  return mat
}

/** Add a framed multi-pane window centered on the local +Z plane (thickness ~0.12 m). */
export function addWindow(
  parent: THREE.Object3D,
  width: number,
  height: number,
  position: [number, number, number],
  rotationY = 0,
  frameColor = 0xf2ece0,
  shutterColor?: number,
): THREE.Group {
  const win = new THREE.Group()
  win.position.set(...position)
  win.rotation.y = rotationY
  parent.add(win)

  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.78 })
  const glassMat = getWindowGlassMaterial()
  const addBox = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const obj = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    obj.position.set(x, y, z)
    obj.castShadow = true
    obj.receiveShadow = true
    win.add(obj)
  }

  // Recessed glass plane
  addBox(width - 0.1, height - 0.1, 0.04, glassMat, 0, 0, 0.02)
  // Outer frame
  const t = 0.08
  addBox(width + 0.04, t, 0.10, frameMat, 0, height / 2, 0.04)
  addBox(width + 0.08, t * 1.15, 0.16, frameMat, 0, -height / 2, 0.06) // projecting sill
  addBox(t, height, 0.10, frameMat, -width / 2, 0, 0.04)
  addBox(t, height, 0.10, frameMat, width / 2, 0, 0.04)
  // Mullions
  addBox(width - 0.08, 0.04, 0.07, frameMat, 0, 0, 0.045)
  addBox(0.04, height - 0.08, 0.07, frameMat, 0, 0, 0.045)

  if (shutterColor !== undefined) {
    const shutterMat = getWoodSidingMaterial(shutterColor, 1, 1, true)
    const sw = Math.min(0.32, width * 0.36)
    for (const side of [-1, 1]) {
      addBox(sw, height + 0.02, 0.05, shutterMat, side * (width / 2 + sw / 2 + 0.04), 0, 0.05)
    }
  }

  return win
}
