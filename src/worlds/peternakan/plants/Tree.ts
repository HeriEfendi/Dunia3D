import * as THREE from 'three'
import { cylinder, mat, mesh } from '../shared'
export function createTree(scale = 1): THREE.Group {
  const g = new THREE.Group(); g.scale.setScalar(scale)
  cylinder(g, 0.25, 0.35, 2.2, mat(0x5a3d24), [0, 1.1, 0], 8)
  const crowns: Array<[number, number, number, number]> = [[2.8, 2, 2.3, 0x2f6b2f], [3.9, 1.6, 2, 0x3a7d37], [4.8, 1.1, 1.7, 0x468f40]]
  for (const [y, radius, height, color] of crowns) mesh(g, new THREE.CylinderGeometry(0, radius, height, 9), mat(color, 0.9), [0, y, 0])
  return g
}
