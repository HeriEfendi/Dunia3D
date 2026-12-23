import * as THREE from 'three'

export interface SilhouetteBlock {
  kind?: 'box' | 'cyl' | 'cone'
  size: [number, number, number]
  pos: [number, number, number]
  rotY?: number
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
