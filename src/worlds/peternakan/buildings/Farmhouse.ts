import * as THREE from 'three'
import { box, mat, mesh } from '../shared'
export function createFarmhouse(): THREE.Group {
  const g = new THREE.Group()
  box(g, [7, 3.2, 6], mat(0xf1e7d0), [0, 1.6, 0])
  const shape = new THREE.Shape(); shape.moveTo(-3.5, 0); shape.lineTo(3.5, 0); shape.lineTo(0, 2.2); shape.closePath()
  const roofGeometry = new THREE.ExtrudeGeometry(shape, { depth: 5.98, bevelEnabled: false }); roofGeometry.translate(0, 0, -2.99)
  mesh(g, roofGeometry, mat(0xf1e7d0), [0, 3.2, 0])
  const slope = Math.hypot(3.5, 2.2), angle = Math.atan2(2.2, 3.5)
  for (const side of [-1, 1]) { const sheet = box(g, [slope + 0.4, 0.2, 6.8], mat(0x7a4a36), [side * 1.75, 4.4, 0]); sheet.rotation.z = -side * angle }
  box(g, [1, 2, 0.1], mat(0x8a5a35), [0, 1, 3.03])
  for (const x of [-2, 2]) box(g, [1, 1, 0.1], new THREE.MeshStandardMaterial({ color: 0x9fd0ee, roughness: 0.2 }), [x, 1.8, 3.03])
  return g
}
