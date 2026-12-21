import { mat } from '../../core/materials'
import type * as THREE from 'three'

export function makeMaterial(color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
  return mat(color, roughness, metalness)
}
