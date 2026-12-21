import * as THREE from 'three'
import { cylinder, mat, mesh } from '../shared'
export function createSilo(): THREE.Group {
  const g = new THREE.Group()
  cylinder(g, 1.8, 1.8, 9, mat(0xb9c4cc, 0.5), [0, 4.5, 0], 24)
  const cap = mesh(g, new THREE.SphereGeometry(1.8, 24, 12), mat(0x8d9aa3, 0.5), [0, 9, 0]); cap.scale.y = 0.7
  for (const y of [2, 4, 6, 8]) cylinder(g, 1.84, 1.84, 0.12, mat(0x7e8a93), [0, y, 0], 24)
  return g
}
