import * as THREE from 'three'
import { makeCanvasTexture, makeLinearCanvasTexture } from '../core/canvas'
import { seededNoise } from '../core/noise'
import type { SpineRing, Vec3 } from '../core/geometry'

export type WoolTextures = {
  color: THREE.CanvasTexture
  bump: THREE.CanvasTexture
}

/** Deterministic procedural wool albedo & bump textures (reusable for sheep, alpaca, llama). */
export function makeWoolTextures(seed = 20261219): WoolTextures | null {
  if (typeof document === 'undefined') return null
  const size = 256
  const colorCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  colorCanvas.width = colorCanvas.height = size
  bumpCanvas.width = bumpCanvas.height = size
  const colorContext = colorCanvas.getContext('2d')
  const bumpContext = bumpCanvas.getContext('2d')
  if (!colorContext || !bumpContext) return null

  const random = seededNoise(seed)
  colorContext.fillStyle = '#efeae0'
  colorContext.fillRect(0, 0, size, size)
  for (let i = 0; i < 2200; i++) {
    const x = random() * size, y = random() * size, length = 1.5 + random() * 5.5
    colorContext.strokeStyle = random() > 0.5 ? 'rgba(255,253,246,0.28)' : 'rgba(130,118,98,0.07)'
    colorContext.lineWidth = 0.6 + random() * 0.9
    colorContext.beginPath()
    colorContext.moveTo(x, y)
    colorContext.quadraticCurveTo(x + length * 0.5, y - 1.5, x + length, y + random() * 2)
    colorContext.stroke()
  }

  bumpContext.fillStyle = '#808080'
  bumpContext.fillRect(0, 0, size, size)
  for (let i = 0; i < 420; i++) {
    const x = random() * size, y = random() * size
    bumpContext.strokeStyle = random() > 0.5 ? '#666666' : '#9c9c9c'
    bumpContext.lineWidth = 0.8 + random() * 1.1
    bumpContext.beginPath()
    bumpContext.ellipse(x, y, 2 + random() * 4.5, 1.5 + random() * 3, random() * Math.PI, 0, Math.PI * 1.7)
    bumpContext.stroke()
  }
  for (let i = 0; i < 1600; i++) {
    const value = random() > 0.5 ? 105 : 150
    bumpContext.fillStyle = `rgba(${value},${value},${value},0.28)`
    bumpContext.fillRect(random() * size, random() * size, 1, 1)
  }

  return {
    color: makeCanvasTexture(colorCanvas, 2.5, 2),
    bump: makeLinearCanvasTexture(bumpCanvas, 2.5, 2),
  }
}

/** Instanced wool tufts hugging a horizontal/angled SpineRing body (uses instanceColor, NOT vertexColors). */
export function addSpineFleece(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  rings: SpineRing[],
  count: number,
  baseSize: number,
  seedOffset = 0,
): THREE.InstancedMesh {
  const fleece = new THREE.InstancedMesh(geometry, material, count)
  const dummy = new THREE.Object3D()
  const up = new THREE.Vector3(0, 1, 0)
  const normal = new THREE.Vector3()
  const align = new THREE.Quaternion()
  const twist = new THREE.Quaternion()
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const tint = new THREE.Color()

  for (let i = 0; i < count; i++) {
    const t = THREE.MathUtils.clamp((i + 0.5) / count, 0.04, 0.96)
    const rIdx = t * (rings.length - 1)
    const idxA = Math.floor(rIdx), idxB = Math.min(rings.length - 1, idxA + 1)
    const f = rIdx - idxA
    const a = rings[idxA]!, b = rings[idxB]!

    const ry = THREE.MathUtils.lerp(a.y, b.y, f)
    const rz = THREE.MathUtils.lerp(a.z, b.z, f)
    const rx = THREE.MathUtils.lerp(a.rx, b.rx, f)
    const ryTop = THREE.MathUtils.lerp(a.ryTop, b.ryTop, f)
    const ryBot = THREE.MathUtils.lerp(a.ryBot, b.ryBot, f)
    const pitch = THREE.MathUtils.lerp(a.pitch ?? 0, b.pitch ?? 0, f)
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch)

    const angle = i * goldenAngle + seedOffset
    const sx = Math.sin(angle), cy = Math.cos(angle)
    const lx = sx * rx * 0.95
    const ly = cy * (cy >= 0 ? ryTop : ryBot) * 0.95

    dummy.position.set(lx, ry + ly * cosP, rz + ly * sinP)
    normal.set(sx / Math.max(0.05, rx), (cy * cosP) / Math.max(0.05, ryTop), (cy * sinP) / Math.max(0.05, ryTop)).normalize()
    align.setFromUnitVectors(up, normal)
    twist.setFromAxisAngle(up, angle * 0.73)
    dummy.quaternion.copy(align).multiply(twist)

    const size = baseSize * (0.78 + ((i * 37) % 27) / 100) * THREE.MathUtils.clamp(Math.sin(t * Math.PI) * 1.35, 0.45, 1.0)
    dummy.scale.set(size * 1.15, size * 0.68, size * 1.05)
    dummy.updateMatrix()
    fleece.setMatrixAt(i, dummy.matrix)

    const shade = 0.90 + ((i * 19) % 11) / 100
    tint.setRGB(shade, shade * 0.99, shade * 0.96)
    fleece.setColorAt(i, tint)
  }

  fleece.instanceMatrix.needsUpdate = true
  if (fleece.instanceColor) fleece.instanceColor.needsUpdate = true
  fleece.castShadow = true
  fleece.receiveShadow = true
  parent.add(fleece)
  return fleece
}

/** Instanced wool tufts around an ellipsoid (topknot, tail tuft, collar). */
export function addEllipsoidFleece(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  center: Vec3,
  radii: Vec3,
  count: number,
  baseSize: number,
  seedOffset = 0,
): THREE.InstancedMesh {
  const fleece = new THREE.InstancedMesh(geometry, material, count)
  const dummy = new THREE.Object3D()
  const up = new THREE.Vector3(0, 1, 0)
  const normal = new THREE.Vector3()
  const align = new THREE.Quaternion()
  const twist = new THREE.Quaternion()
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const tint = new THREE.Color()

  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * ((i + 0.5) / count)
    const ring = Math.sqrt(Math.max(0, 1 - y * y))
    const angle = i * goldenAngle + seedOffset
    const x = Math.cos(angle) * ring, z = Math.sin(angle) * ring

    dummy.position.set(
      center[0] + x * radii[0] * 0.92,
      center[1] + y * radii[1] * 0.92,
      center[2] + z * radii[2] * 0.92,
    )
    normal.set(x / radii[0], y / radii[1], z / radii[2]).normalize()
    align.setFromUnitVectors(up, normal)
    twist.setFromAxisAngle(up, angle * 0.65)
    dummy.quaternion.copy(align).multiply(twist)

    const size = baseSize * (0.82 + ((i * 29) % 21) / 100)
    dummy.scale.set(size * 1.12, size * 0.68, size)
    dummy.updateMatrix()
    fleece.setMatrixAt(i, dummy.matrix)

    const shade = 0.90 + ((i * 17) % 11) / 100
    tint.setRGB(shade, shade * 0.99, shade * 0.96)
    fleece.setColorAt(i, tint)
  }

  fleece.instanceMatrix.needsUpdate = true
  if (fleece.instanceColor) fleece.instanceColor.needsUpdate = true
  fleece.castShadow = true
  fleece.receiveShadow = true
  parent.add(fleece)
  return fleece
}
