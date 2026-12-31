import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Shared performance primitives for Dunia3D.
 * Goal: minimize draw calls and fragment-shader cost on mobile GPUs
 * without reducing visual quality.
 */

export interface SurfaceMaterialOptions {
  color: THREE.ColorRepresentation
  roughness?: number
  metalness?: number
  map?: THREE.Texture | null
  bumpMap?: THREE.Texture | null
  bumpScale?: number
  emissive?: THREE.ColorRepresentation
  emissiveIntensity?: number
  transparent?: boolean
  opacity?: number
  alphaTest?: number
  depthWrite?: boolean
  side?: THREE.Side
  polygonOffset?: boolean
  polygonOffsetFactor?: number
  polygonOffsetUnits?: number
}

/**
 * Create a lighting-aware material without over-paying for PBR on matte surfaces.
 * Because Dunia3D does not bind a scene.environment IBL map, matte surfaces
 * (metalness === 0 and roughness >= 0.65) render virtually identically with
 * MeshLambertMaterial while costing far less per fragment on mobile GPUs.
 * Glossy/metallic/glass surfaces automatically stay MeshStandardMaterial.
 */
export function makeSurfaceMaterial(
  options: SurfaceMaterialOptions,
): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const roughness = options.roughness ?? 0.85
  const metalness = options.metalness ?? 0
  const needsPbr = metalness > 0.02 || roughness < 0.65

  if (!needsPbr) {
    return new THREE.MeshLambertMaterial({
      color: options.color,
      map: options.map ?? undefined,
      bumpMap: options.bumpMap ?? undefined,
      bumpScale: options.bumpScale ?? 1,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 1,
      transparent: options.transparent ?? false,
      opacity: options.opacity ?? 1,
      alphaTest: options.alphaTest ?? 0,
      depthWrite: options.depthWrite ?? true,
      side: options.side ?? THREE.FrontSide,
      polygonOffset: options.polygonOffset ?? false,
      polygonOffsetFactor: options.polygonOffsetFactor ?? 0,
      polygonOffsetUnits: options.polygonOffsetUnits ?? 0,
    })
  }

  return new THREE.MeshStandardMaterial({
    color: options.color,
    roughness,
    metalness,
    map: options.map ?? undefined,
    bumpMap: options.bumpMap ?? undefined,
    bumpScale: options.bumpScale ?? 1,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 1,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    alphaTest: options.alphaTest ?? 0,
    depthWrite: options.depthWrite ?? true,
    side: options.side ?? THREE.FrontSide,
    polygonOffset: options.polygonOffset ?? false,
    polygonOffsetFactor: options.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: options.polygonOffsetUnits ?? 0,
  })
}

// ---------------------------------------------------------------------------
// Blob Shadow (zero real-time shadow-map cost on Low quality / mobile)
// ---------------------------------------------------------------------------

let sharedBlobShadowGeo: THREE.CircleGeometry | null = null
let sharedBlobShadowMat: THREE.MeshBasicMaterial | null = null
let sharedBlobShadowTex: THREE.CanvasTexture | null = null

function getBlobShadowAssets(): { geo: THREE.CircleGeometry; mat: THREE.MeshBasicMaterial } {
  if (!sharedBlobShadowGeo) {
    sharedBlobShadowGeo = new THREE.CircleGeometry(1, 16)
    sharedBlobShadowGeo.rotateX(-Math.PI / 2)
  }
  if (!sharedBlobShadowMat) {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')!
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2)
    grad.addColorStop(0, 'rgba(18, 22, 28, 0.42)')
    grad.addColorStop(0.55, 'rgba(18, 22, 28, 0.22)')
    grad.addColorStop(1, 'rgba(18, 22, 28, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
    sharedBlobShadowTex = new THREE.CanvasTexture(canvas)
    sharedBlobShadowTex.colorSpace = THREE.SRGBColorSpace
    sharedBlobShadowMat = new THREE.MeshBasicMaterial({
      map: sharedBlobShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  }
  return { geo: sharedBlobShadowGeo, mat: sharedBlobShadowMat }
}

/**
 * Attach a lightweight shared blob shadow under a character or animal.
 * Marked with `userData.isBlobShadow = true` so WorldRuntime shows it only
 * when real-time shadows are disabled (e.g. Low quality preset on mobile).
 */
export function attachBlobShadow(
  parent: THREE.Object3D,
  radiusX: number,
  radiusZ = radiusX,
  yOffset = 0.02,
): THREE.Mesh {
  const { geo, mat } = getBlobShadowAssets()
  const shadow = new THREE.Mesh(geo, mat)
  shadow.name = 'BlobShadow'
  shadow.position.set(0, yOffset, 0)
  shadow.scale.set(radiusX, 1, radiusZ)
  shadow.renderOrder = -1
  shadow.castShadow = false
  shadow.receiveShadow = false
  shadow.visible = false
  shadow.userData.isBlobShadow = true
  shadow.userData.noMerge = true
  parent.add(shadow)
  return shadow
}

export function disposeBlobShadowAssets(): void {
  sharedBlobShadowGeo?.dispose()
  sharedBlobShadowMat?.dispose()
  sharedBlobShadowTex?.dispose()
  sharedBlobShadowGeo = null
  sharedBlobShadowMat = null
  sharedBlobShadowTex = null
}

// ---------------------------------------------------------------------------
// Merge Static Meshes Per Material (keeps 100% textures, UVs & bump maps)
// ---------------------------------------------------------------------------

function shouldSkipMerge(obj: THREE.Object3D): boolean {
  if (obj.userData?.noMerge || obj.userData?.isBlobShadow || obj.userData?.dynamic || obj.userData?.animation) {
    return true
  }
  return false
}

/**
 * Merge static child Mesh objects inside `root` grouped by material + shadow flags.
 * Visual output is identical (textures, UVs, bump maps, colors, and shadows are
 * preserved), while draw calls drop sharply for multi-part buildings and props.
 */
export function mergeStaticByMaterial(root: THREE.Object3D): number {
  root.updateMatrixWorld(true)
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert()

  interface Bucket {
    material: THREE.Material
    castShadow: boolean
    receiveShadow: boolean
    geometries: THREE.BufferGeometry[]
    sourceMeshes: THREE.Mesh[]
  }

  const buckets = new Map<string, Bucket>()

  const collect = (node: THREE.Object3D): void => {
    if (shouldSkipMerge(node)) return
    if (node instanceof THREE.Mesh) {
      if (node instanceof THREE.InstancedMesh || node instanceof THREE.SkinnedMesh) return
      if (Array.isArray(node.material)) return
      const geo = node.geometry
      if (!geo.attributes.position) return

      const mat = node.material
      const hasUv = Boolean(geo.attributes.uv)
      const hasColor = Boolean(geo.attributes.color)
      const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}|${hasUv ? 1 : 0}|${hasColor ? 1 : 0}`

      let bucket = buckets.get(key)
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: node.castShadow,
          receiveShadow: node.receiveShadow,
          geometries: [],
          sourceMeshes: [],
        }
        buckets.set(key, bucket)
      }

      const cloned = geo.index ? geo.toNonIndexed() : geo.clone()
      const relMatrix = new THREE.Matrix4().multiplyMatrices(rootInverse, node.matrixWorld)
      cloned.applyMatrix4(relMatrix)
      if (!cloned.attributes.normal) {
        cloned.computeVertexNormals()
      }
      // Keep only compatible attributes so mergeGeometries never fails silently.
      const keep = new Set(['position', 'normal'])
      if (hasUv) keep.add('uv')
      if (hasColor) keep.add('color')
      for (const attrName of Object.keys(cloned.attributes)) {
        if (!keep.has(attrName)) cloned.deleteAttribute(attrName)
      }

      bucket.geometries.push(cloned)
      bucket.sourceMeshes.push(node)
      return
    }
    for (const child of node.children) collect(child)
  }

  for (const child of [...root.children]) collect(child)

  let savedCalls = 0
  for (const bucket of buckets.values()) {
    if (bucket.geometries.length < 2) {
      for (const g of bucket.geometries) g.dispose()
      continue
    }
    const merged = mergeGeometries(bucket.geometries, false)
    for (const g of bucket.geometries) g.dispose()
    if (!merged) continue

    const mesh = new THREE.Mesh(merged, bucket.material)
    mesh.castShadow = bucket.castShadow
    mesh.receiveShadow = bucket.receiveShadow
    mesh.userData.mergedStatic = true
    root.add(mesh)

    for (const src of bucket.sourceMeshes) {
      src.removeFromParent()
    }
    savedCalls += bucket.sourceMeshes.length - 1
  }

  return savedCalls
}

// ---------------------------------------------------------------------------
// InstancedMesh Helper
// ---------------------------------------------------------------------------

export interface InstancedGroupOptions {
  castShadow?: boolean
  receiveShadow?: boolean
  colors?: THREE.ColorRepresentation[]
  name?: string
}

/**
 * Create a properly configured THREE.InstancedMesh for repeated static objects
 * (trees, rocks, fence posts, mushrooms, street lamps).
 */
export function createInstancedGroup(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: THREE.Matrix4[],
  options: InstancedGroupOptions = {},
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geometry, material, matrices.length)
  inst.castShadow = options.castShadow ?? true
  inst.receiveShadow = options.receiveShadow ?? true
  if (options.name) inst.name = options.name
  const color = options.colors ? new THREE.Color() : null
  for (let i = 0; i < matrices.length; i++) {
    inst.setMatrixAt(i, matrices[i]!)
    if (color && options.colors?.[i] !== undefined) {
      color.set(options.colors[i]!)
      inst.setColorAt(i, color)
    }
  }
  inst.instanceMatrix.needsUpdate = true
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true
  inst.computeBoundingSphere()
  return inst
}
