import * as THREE from 'three'
import { box, mat, mesh } from '../shared'
export function createChickenCoop(): THREE.Group {
  const g = new THREE.Group()
  box(g, [2.4, 1.3, 1.8], mat(0x8a5a35), [0, 0.65, 0]); box(g, [0.5, 0.7, 0.05], mat(0x2e2118), [0, 0.55, 0.93])
  const shape = new THREE.Shape(); shape.moveTo(-1.2, 0); shape.lineTo(1.2, 0); shape.lineTo(0, 0.8); shape.closePath()
  const roofGeometry = new THREE.ExtrudeGeometry(shape, { depth: 1.78, bevelEnabled: false }); roofGeometry.translate(0, 0, -0.89)
  mesh(g, roofGeometry, mat(0x8a5a35), [0, 1.3, 0])
  const slope = Math.hypot(1.2, 0.8), angle = Math.atan2(0.8, 1.2)
  for (const side of [-1, 1]) { const sheet = box(g, [slope + 0.2, 0.12, 2.3], mat(0x4a3a33), [side * 0.6, 1.72, 0]); sheet.rotation.z = -side * angle }
  for (const [x, z] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) box(g, [0.1, 0.4, 0.1], mat(0x8a5a35), [x, 0.2, z])
  return g
}
