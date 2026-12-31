import * as THREE from 'three'
import type { Vec3 } from './geometry'
import { makeSurfaceMaterial } from './performance'

const surfaceCache = new Map<string, THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>()

export function mat(color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const key = `${color}:${roughness}:${metalness}`
  if (!surfaceCache.has(key)) {
    surfaceCache.set(key, makeSurfaceMaterial({ color, roughness, metalness }))
  }
  return surfaceCache.get(key)!
}

export function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: Vec3,
): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material)
  result.position.set(...position)
  result.castShadow = true
  result.receiveShadow = true
  parent.add(result)
  return result
}

export function box(
  parent: THREE.Object3D,
  size: Vec3,
  material: THREE.Material,
  position: Vec3,
): THREE.Mesh {
  return mesh(parent, new THREE.BoxGeometry(...size), material, position)
}

export function cylinder(
  parent: THREE.Object3D,
  top: number,
  bottom: number,
  height: number,
  material: THREE.Material,
  position: Vec3,
  sides = 12,
): THREE.Mesh {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), material, position)
}
