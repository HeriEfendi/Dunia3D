import * as THREE from 'three'
import { box, mat, mesh } from '../shared'
export function createBarn(): THREE.Group {
  const g = new THREE.Group()
  box(g, [10, 5, 8], mat(0xa8322a, 0.8), [0, 2.5, 0])
  const roofShape = new THREE.Shape(); roofShape.moveTo(-5, 0); roofShape.lineTo(5, 0); roofShape.lineTo(0, 3); roofShape.closePath()
  const roofGeometry = new THREE.ExtrudeGeometry(roofShape, { depth: 7.98, bevelEnabled: false }); roofGeometry.translate(0, 0, -3.99)
  mesh(g, roofGeometry, mat(0xa8322a, 0.8), [0, 5, 0])
  const roofLength = Math.hypot(5, 3), roofAngle = Math.atan2(3, 5)
  for (const side of [-1, 1]) { const sheet = box(g, [roofLength, 0.2, 8.8], mat(0x3d3430, 0.7), [side * 2.5, 6.62, 0]); sheet.rotation.z = -side * roofAngle }
  box(g, [3, 3.6, 0.12], mat(0x5a3a22), [0, 1.8, 4.03])
  for (const side of [-1, 1]) { const brace = box(g, [0.2, 4.2, 0.1], mat(0xf3ede0, 0.8), [0, 1.8, 4.1]); brace.rotation.z = side * 0.75 }
  box(g, [3.4, 0.2, 0.14], mat(0xf3ede0), [0, 3.7, 4.1])
  box(g, [1, 1.2, 0.1], mat(0xf3ede0), [0, 6, 4.02])
  return g
}
