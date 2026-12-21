import * as THREE from 'three'
import { cylinder, mat } from '../shared'
export function createWindmill(): THREE.Group {
  const g = new THREE.Group()
  cylinder(g, 0.9, 1.5, 9, mat(0xf3ede0), [0, 4.5, 0]); cylinder(g, 0, 1.3, 1.6, mat(0x7a4a36), [0, 9.8, 0])
  const blades = new THREE.Group(); blades.position.set(0, 9, 1.2); g.add(blades)
  for (let i = 0; i < 4; i++) {
    const geometry = new THREE.BoxGeometry(0.6, 3.6, 0.08); geometry.translate(0, 1.9, 0)
    const blade = new THREE.Mesh(geometry, mat(0xe8e0cf)); blade.castShadow = true; blade.rotation.z = i * Math.PI / 2; blades.add(blade)
  }
  g.userData.animation = { blades }
  return g
}
