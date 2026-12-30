import * as THREE from 'three'

let glowTexture: THREE.CanvasTexture | null = null
let poolGeometry: THREE.PlaneGeometry | null = null
let poolMaterial: THREE.MeshBasicMaterial | null = null
let haloMaterial: THREE.SpriteMaterial | null = null

function getLampGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size * 0.5
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0.0, 'rgba(255, 240, 190, 1.0)')
  grad.addColorStop(0.32, 'rgba(255, 210, 120, 0.58)')
  grad.addColorStop(0.68, 'rgba(255, 180, 72, 0.18)')
  grad.addColorStop(1.0, 'rgba(255, 170, 60, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  glowTexture = new THREE.CanvasTexture(canvas)
  glowTexture.colorSpace = THREE.SRGBColorSpace
  return glowTexture
}

export function getLampPoolGeometry(): THREE.PlaneGeometry {
  if (poolGeometry) return poolGeometry
  const geo = new THREE.PlaneGeometry(1, 1)
  geo.rotateX(-Math.PI / 2)
  poolGeometry = geo
  return geo
}

export function getLampPoolMaterial(): THREE.MeshBasicMaterial {
  if (poolMaterial) return poolMaterial
  poolMaterial = new THREE.MeshBasicMaterial({
    map: getLampGlowTexture(),
    color: 0xffd27a,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
  return poolMaterial
}

export function getLampHaloMaterial(): THREE.SpriteMaterial {
  if (haloMaterial) return haloMaterial
  haloMaterial = new THREE.SpriteMaterial({
    map: getLampGlowTexture(),
    color: 0xffe4a0,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
  return haloMaterial
}

export interface FakeLampGlowOptions {
  groundY?: number
  poolRadius?: number
  haloScale?: number
  visible?: boolean
}

/**
 * Adds a zero-lighting-cost fake glow (bulb halo sprite + warm additive ground light pool)
 * using shared textures, geometry, and materials so lamps stay warm at night without PointLights.
 */
export function addFakeLampGlow(
  parent: THREE.Object3D,
  x: number,
  bulbY: number,
  z: number,
  opts: FakeLampGlowOptions = {},
): { halo: THREE.Sprite; pool: THREE.Mesh } {
  const groundY = opts.groundY ?? 0.04
  const poolRadius = opts.poolRadius ?? 4.6
  const haloScale = opts.haloScale ?? 1.85
  const visible = opts.visible ?? false

  const halo = new THREE.Sprite(getLampHaloMaterial())
  halo.position.set(x, bulbY, z)
  halo.scale.set(haloScale, haloScale, 1)
  halo.userData.nightGlow = true
  halo.visible = visible
  parent.add(halo)

  const pool = new THREE.Mesh(getLampPoolGeometry(), getLampPoolMaterial())
  pool.position.set(x, groundY, z)
  pool.scale.set(poolRadius * 2, 1, poolRadius * 2)
  pool.castShadow = false
  pool.receiveShadow = false
  pool.userData.nightGlow = true
  pool.visible = visible
  parent.add(pool)

  return { halo, pool }
}

/** Disposes shared fake-lamp-glow GPU resources and resets caches so remounts recreate them cleanly. */
export function disposeLampGlowAssets(): void {
  poolGeometry?.dispose()
  poolGeometry = null
  poolMaterial?.dispose()
  poolMaterial = null
  haloMaterial?.dispose()
  haloMaterial = null
  glowTexture?.dispose()
  glowTexture = null
}
