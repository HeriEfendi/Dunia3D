import * as THREE from 'three'
import type { WorldZoneDef, WorldZoneId } from './types'

export interface SilhouetteBlock {
  kind?: 'box' | 'cyl' | 'cone'
  size: [number, number, number]
  pos: [number, number, number]
  rotY?: number
}

const SATELLITE_SILHOUETTE_BLOCKS: Partial<Record<WorldZoneId, SilhouetteBlock[]>> = {
  terraces: [
    { size: [18, 2.0, 6], pos: [0, 1.0, -6.5] },
    { size: [16, 1.3, 6], pos: [0, 0.65, 0] },
    { size: [5, 3.6, 5], pos: [-10, 1.8, -6.5] },
    { kind: 'cone', size: [6.4, 2.2, 6.4], pos: [-10, 4.4, -6.5] },
    { kind: 'cyl', size: [1.1, 5.6, 1.1], pos: [11, 2.8, -7] },
  ],
  orchard: [
    { size: [8.4, 4.2, 6.4], pos: [6, 2.1, -5] },
    { size: [5, 3.4, 4.2], pos: [-8.5, 1.7, -6.5] },
    { kind: 'cone', size: [4.2, 3.8, 4.2], pos: [10, 4.2, 0] },
    { kind: 'cone', size: [4.2, 3.8, 4.2], pos: [-10.5, 4.2, 1.5] },
  ],
  mill: [
    { size: [9.5, 5.6, 7.6], pos: [-5.5, 2.8, -4.5] },
    { kind: 'cyl', size: [4.2, 9.2, 4.2], pos: [2.5, 4.6, -5.5] },
    { kind: 'cyl', size: [4.2, 9.2, 4.2], pos: [7.2, 4.6, -5.5] },
    { size: [2.2, 2.0, 4.4], pos: [8, 1.0, 5.5] },
  ],
  market: [
    { size: [5.4, 3.4, 3.2], pos: [-6.5, 1.7, -6.5] },
    { size: [5.4, 3.4, 3.2], pos: [0.5, 1.7, -7.8] },
    { size: [5.4, 3.4, 3.2], pos: [7.5, 1.7, -6.0] },
    { size: [2.2, 2.0, 4.4], pos: [-5.5, 1.0, 7.2] },
    { size: [2.2, 2.0, 4.4], pos: [4.5, 1.0, 7.5] },
  ],
  irrigation: [
    { size: [4.8, 3.8, 4.2], pos: [5.5, 1.9, -7.2] },
    { kind: 'cyl', size: [2.4, 3.6, 2.4], pos: [9.7, 1.8, -7.2] },
    { kind: 'cyl', size: [3.8, 1.2, 3.8], pos: [-7.5, 1.9, 1.8] },
    { size: [3.6, 1.6, 7.8], pos: [0, 0.8, 2.0] },
  ],
  city: [
    { size: [18, 10, 14], pos: [-46, 5, -38] },
    { size: [18, 10, 13], pos: [8, 5, -37] },
    { size: [15, 14, 13], pos: [36, 7, -36] },
    { size: [20, 9, 14], pos: [-42, 4.5, 40] },
    { size: [18, 8, 13], pos: [-12, 4, 40] },
  ],
  forest: [
    { kind: 'box', size: [7.2, 4.2, 5.4], pos: [-4, 2.1, -9] },
    { kind: 'cone', size: [5.5, 9.5, 5.5], pos: [-16, 4.7, -14] },
    { kind: 'cone', size: [6.2, 11.0, 6.2], pos: [-22, 5.5, 8] },
    { kind: 'cone', size: [5.8, 10.2, 5.8], pos: [10, 5.1, -18] },
    { kind: 'cone', size: [6.0, 10.5, 6.0], pos: [12, 5.2, 18] },
    { kind: 'cone', size: [5.4, 9.2, 5.4], pos: [-12, 4.6, 20] },
    { kind: 'cone', size: [6.4, 11.4, 6.4], pos: [-28, 5.7, -2] },
  ],
}

export function createSatelliteZoneSilhouette(def: WorldZoneDef): THREE.Group {
  const blocks = SATELLITE_SILHOUETTE_BLOCKS[def.id] ?? [{ size: [12, 6, 12], pos: [0, 3, 0] }]
  const sil = createZoneSilhouette(def.id, def.silhouetteColor, blocks)
  sil.position.set(def.center[0], 0, def.center[1])
  return sil
}

const silMatCache = new Map<number, THREE.MeshBasicMaterial>()

function getSilhouetteMaterial(color: number): THREE.MeshBasicMaterial {
  let mat = silMatCache.get(color)
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.62,
      fog: true,
      depthWrite: true,
    })
    silMatCache.set(color, mat)
  }
  return mat
}

/**
 * Ultra-lightweight distant silhouette for inactive zones:
 * zero shadows, zero lights, zero animations, single flat material.
 */
export function createZoneSilhouette(
  name: string,
  color: number,
  blocks: SilhouetteBlock[],
): THREE.Group {
  const group = new THREE.Group()
  group.name = `Silhouette_${name}`
  const mat = getSilhouetteMaterial(color)

  // Subtle base pad silhouette so the zone footprint reads cleanly from afar
  const pad = new THREE.Mesh(new THREE.BoxGeometry(28, 0.18, 28), mat)
  pad.position.set(0, 0.09, 0)
  group.add(pad)

  for (const b of blocks) {
    const [w, h, d] = b.size
    const geo =
      b.kind === 'cyl'
        ? new THREE.CylinderGeometry(w * 0.5, d * 0.5, h, 8)
        : b.kind === 'cone'
          ? new THREE.ConeGeometry(w * 0.5, h, 7)
          : new THREE.BoxGeometry(w, h, d)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(...b.pos)
    if (b.rotY) mesh.rotation.y = b.rotY
    mesh.castShadow = false
    mesh.receiveShadow = false
    group.add(mesh)
  }

  return group
}
