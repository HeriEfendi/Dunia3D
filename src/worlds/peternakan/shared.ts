import * as THREE from 'three'

const materials = new Map<string, THREE.MeshStandardMaterial>()
export function mat(color: number, roughness = 0.85): THREE.MeshStandardMaterial {
  const key = `${color}:${roughness}`
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }))
  return materials.get(key)!
}
export function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number]): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material)
  result.position.set(...position); result.castShadow = true; result.receiveShadow = true; parent.add(result)
  return result
}
export function box(parent: THREE.Object3D, size: [number, number, number], material: THREE.Material, position: [number, number, number]): THREE.Mesh {
  return mesh(parent, new THREE.BoxGeometry(...size), material, position)
}
export function cylinder(parent: THREE.Object3D, top: number, bottom: number, height: number, material: THREE.Material, position: [number, number, number], sides = 12): THREE.Mesh {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), material, position)
}
