import * as THREE from 'three'
import { buildTexturePair } from '../core/canvas'

type BuildingMaterial = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
const materialCache = new Map<string, BuildingMaterial>()

export function getWoodSidingMaterial(color: number, repeatX = 2, repeatY = 1, vertical = true): BuildingMaterial {
  const key = `wood:${color}:${repeatX}:${repeatY}:${vertical}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildTexturePair(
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
          a.fillStyle = 'rgba(0,0,0,0.28)'; a.fillRect(i * step, 0, 2, s)
          a.fillStyle = 'rgba(255,255,255,0.08)'; a.fillRect(i * step + 2, 0, 2, s)
          b.fillStyle = '#383838'; b.fillRect(i * step, 0, 2, s)
          b.fillStyle = '#a4a4a4'; b.fillRect(i * step + 2, 0, 3, s)
        } else {
          a.fillRect(0, i * step, s, step)
          a.fillStyle = 'rgba(0,0,0,0.24)'; a.fillRect(0, i * step, s, 2)
          a.fillStyle = 'rgba(255,255,255,0.09)'; a.fillRect(0, i * step + 2, s, 2)
          b.fillStyle = '#404040'; b.fillRect(0, i * step, s, 3)
          b.fillStyle = '#a8a8a8'; b.fillRect(0, i * step + step - 4, s, 4)
        }
      }
      for (let i = 0; i < 650; i++) {
        const alpha = 0.03 + rand() * 0.06
        a.fillStyle = rand() > 0.5 ? `rgba(255,240,220,${alpha})` : `rgba(0,0,0,${alpha})`
        const v = Math.round(115 + (rand() - 0.5) * 40)
        b.fillStyle = `rgb(${v},${v},${v})`
        if (vertical) {
          const x = rand() * s, y = rand() * s, h = 10 + rand() * 34
          a.fillRect(x, y, 1, h); b.fillRect(x, y, 1, h)
        } else {
          const x = rand() * s, y = rand() * s, w = 10 + rand() * 34
          a.fillRect(x, y, w, 1); b.fillRect(x, y, w, 1)
        }
      }
    },
    color ^ (vertical ? 101 : 211),
  )

  const m = new THREE.MeshLambertMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.018 })
  materialCache.set(key, m)
  return m
}

export function getRoofMaterial(kind: 'metal' | 'shingle' | 'slate', color: number, repeatX = 3, repeatY = 2): BuildingMaterial {
  const key = `roof:${kind}:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildTexturePair(
    `roof-${kind}-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex
      a.fillRect(0, 0, s, s)
      if (kind === 'metal') {
        const ribs = 16, step = s / ribs
        for (let i = 0; i < ribs; i++) {
          const x = i * step
          a.fillStyle = 'rgba(0,0,0,0.22)'; a.fillRect(x, 0, step * 0.25, s)
          a.fillStyle = 'rgba(255,255,255,0.12)'; a.fillRect(x + step * 0.25, 0, step * 0.2, s)
          b.fillStyle = '#505050'; b.fillRect(x, 0, step * 0.25, s)
          b.fillStyle = '#c8c8c8'; b.fillRect(x + step * 0.25, 0, step * 0.25, s)
        }
      } else {
        const rows = 10, cols = 8, rh = s / rows, cw = s / cols
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (cw * 0.5)
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + offset, y = r * rh
            const shade = (rand() - 0.5) * 0.16
            a.fillStyle = shade >= 0 ? `rgba(255,245,235,${shade})` : `rgba(0,0,0,${-shade})`
            a.fillRect(x, y, cw - 1, rh - 1)
            a.fillStyle = 'rgba(0,0,0,0.34)'; a.fillRect(x, y + rh - 2.5, cw, 2.5); a.fillRect(x, y, 1.5, rh)
            b.fillStyle = '#404040'; b.fillRect(x, y + rh - 3, cw, 3)
            b.fillStyle = '#b4b4b4'; b.fillRect(x + 2, y + 2, cw - 4, rh - 6)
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

  const m = kind === 'metal'
    ? new THREE.MeshStandardMaterial({
      map: pair.map,
      bumpMap: pair.bumpMap,
      bumpScale: 0.022,
      roughness: 0.36,
      metalness: 0.28,
    })
    : new THREE.MeshLambertMaterial({
      map: pair.map,
      bumpMap: pair.bumpMap,
      bumpScale: 0.025,
    })
  materialCache.set(key, m)
  return m
}

export function getStoneMaterial(color = 0x8b8a83, repeatX = 3, repeatY = 1): BuildingMaterial {
  const key = `stone:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const pair = buildTexturePair(
    `stone-${color}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = '#5a5953'; a.fillRect(0, 0, s, s)
      b.fillStyle = '#383838'; b.fillRect(0, 0, s, s)
      const rows = 6, rh = s / rows
      for (let r = 0; r < rows; r++) {
        let x = r % 2 === 0 ? 0 : -24
        while (x < s) {
          const w = 38 + rand() * 34, shade = Math.round((rand() - 0.5) * 42)
          const cr = THREE.MathUtils.clamp(((color >> 16) & 255) + shade, 60, 220)
          const cg = THREE.MathUtils.clamp(((color >> 8) & 255) + shade - 2, 58, 215)
          const cb = THREE.MathUtils.clamp((color & 255) + shade - 4, 55, 210)
          a.fillStyle = `rgb(${cr},${cg},${cb})`; a.fillRect(x + 2, r * rh + 2, w - 4, rh - 4)
          const bv = Math.round(145 + (rand() - 0.5) * 50)
          b.fillStyle = `rgb(${bv},${bv},${bv})`; b.fillRect(x + 2, r * rh + 2, w - 4, rh - 4)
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

  const m = new THREE.MeshLambertMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.024 })
  materialCache.set(key, m)
  return m
}

export function getStuccoMaterial(color = 0xf0e6d0, repeatX = 2, repeatY = 2): BuildingMaterial {
  const key = `stucco:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildTexturePair(
    `stucco-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex; a.fillRect(0, 0, s, s)
      for (let i = 0; i < 3200; i++) {
        const x = rand() * s, y = rand() * s, r = 1 + rand() * 3.5
        a.fillStyle = rand() > 0.5 ? 'rgba(255,255,250,0.08)' : 'rgba(110,95,70,0.055)'
        a.fillRect(x, y, r, r)
        const v = Math.round(128 + (rand() - 0.5) * 44)
        b.fillStyle = `rgb(${v},${v},${v})`; b.fillRect(x, y, r, r)
      }
    },
    color ^ 733,
  )

  const m = new THREE.MeshLambertMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.014 })
  materialCache.set(key, m)
  return m
}

export function getCorrugatedMetalMaterial(color = 0xbac5cd, repeatX = 4, repeatY = 2): THREE.MeshStandardMaterial {
  const key = `galv:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached as THREE.MeshStandardMaterial

  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildTexturePair(
    `galv-${baseHex}`,
    256,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex; a.fillRect(0, 0, s, s)
      const courses = 8, ch = s / courses
      for (let r = 0; r < courses; r++) {
        const shade = (rand() - 0.5) * 0.08
        a.fillStyle = shade >= 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`
        a.fillRect(0, r * ch, s, ch)
        a.fillStyle = 'rgba(0,0,0,0.18)'; a.fillRect(0, r * ch, s, 2)
        b.fillStyle = '#555555'; b.fillRect(0, r * ch, s, 2)
        for (let x = 0; x < s; x += 8) {
          a.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'
          a.fillRect(x, r * ch + 2, 4, ch - 2)
          b.fillStyle = x % 16 === 0 ? '#a8a8a8' : '#707070'
          b.fillRect(x, r * ch + 2, 4, ch - 2)
        }
        for (let x = 16; x < s; x += 64) {
          a.fillStyle = 'rgba(40,48,54,0.35)'
          a.fillRect(x, r * ch + 6, 3, 3)
          a.fillRect(x, r * ch + ch - 9, 3, 3)
        }
      }
    },
    color ^ 887,
  )

  const m = new THREE.MeshStandardMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.016, roughness: 0.32, metalness: 0.42 })
  materialCache.set(key, m)
  return m
}

export function getWindowGlassMaterial(): THREE.MeshStandardMaterial {
  const key = 'window:glass'
  const cached = materialCache.get(key)
  if (cached) return cached as THREE.MeshStandardMaterial
  const m = new THREE.MeshStandardMaterial({ color: 0x6ec5f5, emissive: 0x1e4e70, emissiveIntensity: 0.28, roughness: 0.14, metalness: 0.22 })
  materialCache.set(key, m)
  return m
}

export function getBrickMaterial(color = 0x8e4232, repeatX = 1.5, repeatY = 2.5): BuildingMaterial {
  const key = `brick:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached
  const pair = buildTexturePair(
    `brick-${color}`,
    128,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = '#c5bdb0'; a.fillRect(0, 0, s, s)
      b.fillStyle = '#404040'; b.fillRect(0, 0, s, s)
      const rows = 8, cols = 4, rh = s / rows, cw = s / cols
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5)
        for (let c = -1; c <= cols; c++) {
          const shade = Math.round((rand() - 0.5) * 34)
          const cr = THREE.MathUtils.clamp(((color >> 16) & 255) + shade, 60, 200)
          const cg = THREE.MathUtils.clamp(((color >> 8) & 255) + Math.round(shade * 0.6), 30, 140)
          const cb = THREE.MathUtils.clamp((color & 255) + Math.round(shade * 0.5), 25, 130)
          a.fillStyle = `rgb(${cr},${cg},${cb})`; a.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3)
          b.fillStyle = '#b4b4b4'; b.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3)
        }
      }
    },
    color ^ 941,
  )
  const m = new THREE.MeshLambertMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.02 })
  materialCache.set(key, m)
  return m
}

export function getBarkMaterial(color = 0x563c27, repeatX = 1.5, repeatY = 2.2): BuildingMaterial {
  const key = `bark:${color}:${repeatX}:${repeatY}`
  const cached = materialCache.get(key)
  if (cached) return cached
  const baseHex = `#${color.toString(16).padStart(6, '0')}`
  const pair = buildTexturePair(
    `bark-${baseHex}`,
    128,
    repeatX,
    repeatY,
    (a, b, s, rand) => {
      a.fillStyle = baseHex; a.fillRect(0, 0, s, s)
      for (let i = 0; i < 420; i++) {
        const x = rand() * s, y = rand() * s, w = 1 + rand() * 3, h = 10 + rand() * 28
        a.fillStyle = rand() > 0.45 ? 'rgba(20,12,6,0.32)' : 'rgba(135,105,78,0.22)'
        a.fillRect(x, y, w, h)
        const v = rand() > 0.45 ? 70 : 175
        b.fillStyle = `rgb(${v},${v},${v})`; b.fillRect(x, y, w, h)
      }
    },
    color ^ 1223,
  )
  const m = new THREE.MeshLambertMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.026 })
  materialCache.set(key, m)
  return m
}

export function getHayMaterial(): BuildingMaterial {
  const key = 'hay:bale'
  const cached = materialCache.get(key)
  if (cached) return cached
  const pair = buildTexturePair(
    'hay',
    128,
    2,
    1.5,
    (a, b, s, rand) => {
      a.fillStyle = '#e6b822'; a.fillRect(0, 0, s, s)
      for (let i = 0; i < 950; i++) {
        const x = rand() * s, y = rand() * s, len = 10 + rand() * 24
        a.strokeStyle = rand() > 0.42 ? 'rgba(252,232,108,0.65)' : 'rgba(186,132,24,0.36)'
        a.lineWidth = 1 + rand() * 1.2
        a.beginPath(); a.moveTo(x, y); a.lineTo(x + len, y + (rand() - 0.5) * 4); a.stroke()
        const v = rand() > 0.5 ? 165 : 95
        b.strokeStyle = `rgb(${v},${v},${v})`; b.lineWidth = 1
        b.beginPath(); b.moveTo(x, y); b.lineTo(x + len, y + (rand() - 0.5) * 4); b.stroke()
      }
    },
    1447,
  )
  const m = new THREE.MeshLambertMaterial({ map: pair.map, bumpMap: pair.bumpMap, bumpScale: 0.022 })
  materialCache.set(key, m)
  return m
}

export function getIronMaterial(): THREE.MeshStandardMaterial {
  const key = 'iron:dark'
  const cached = materialCache.get(key)
  if (cached) return cached as THREE.MeshStandardMaterial
  const m = new THREE.MeshStandardMaterial({ color: 0x3b444d, roughness: 0.42, metalness: 0.58 })
  materialCache.set(key, m)
  return m
}
