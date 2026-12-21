import * as THREE from 'three'
import { box, cylinder, mat, mesh } from '../shared'

function ell(parent: THREE.Object3D, material: THREE.Material, size: [number, number, number], position: [number, number, number]): THREE.Mesh {
  const item = mesh(parent, new THREE.SphereGeometry(1, 16, 12), material, position); item.scale.set(...size); return item
}

/** Chicken with the source model's three feather palettes, comb, tail and toes. */
export function createChicken(variant = 0): THREE.Group {
  const g = new THREE.Group(), palette = [
    [0xf4f0e8, 0xd9d3c4], [0xa9561d, 0x7d3a10], [0x4a4a4a, 0xe8e8e8],
  ][variant % 3]!
  const feather = mat(palette[0]!, 0.9), orange = mat(0xe8a01c, 0.6), red = mat(0xc8262a, 0.6), black = mat(0x111111, 0.4), darkGreen = mat(0x1f2a1c, 0.7)
  ell(g, feather, [0.19, 0.2, 0.3], [0, 0.42, 0]).rotation.x = -0.2
  ell(g, feather, [0.17, 0.2, 0.17], [0, 0.45, 0.2]); ell(g, feather, [0.07, 0.13, 0.07], [0, 0.6, 0.22])
  const head = new THREE.Group(); head.position.set(0, 0.66, 0.24); g.add(head)
  ell(head, feather, [0.06, 0.065, 0.07], [0, 0.07, 0.04])
  const beak = cylinder(head, 0, 0.02, 0.06, orange, [0, 0.07, 0.12], 6); beak.rotation.x = Math.PI / 2
  ell(head, red, [0.012, 0.035, 0.05], [0, 0.14, 0.04]); ell(head, red, [0.012, 0.03, 0.012], [0, 0.01, 0.1])
  for (const side of [-1, 1]) {
    ell(head, black, [0.012, 0.012, 0.012], [side * 0.055, 0.09, 0.06])
    const wing = ell(g, feather, [0.035, 0.13, 0.2], [side * 0.19, 0.43, -0.02]); wing.rotation.z = side * 0.1
  }
  for (const x of [-0.1, 0, 0.1]) { const tail = ell(g, darkGreen, [0.025, 0.15, 0.05], [x * 0.6, 0.58, -0.3]); tail.rotation.x = 0.5; tail.rotation.z = -x * 2 }
  const legs: Array<{ pivot: THREE.Group; side: number; knee: THREE.Group; ankle: THREE.Group }> = []
  for (const side of [1, -1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.07, 0.3, 0); g.add(pivot)
    cylinder(pivot, 0.014, 0.012, 0.15, orange, [0, -0.075, 0], 6)
    const knee = new THREE.Group(); knee.name = 'ChickenKnee'; knee.position.y = -0.15; pivot.add(knee)
    ell(knee, orange, [0.018, 0.02, 0.018], [0, 0, 0])
    cylinder(knee, 0.012, 0.01, 0.13, orange, [0, -0.065, 0], 6)
    const ankle = new THREE.Group(); ankle.name = 'ChickenAnkle'; ankle.position.set(0, -0.13, 0); knee.add(ankle)
    for (const x of [-0.02, 0, 0.02]) box(ankle, [0.012, 0.012, 0.06], orange, [x, -0.005, 0.03])
    legs.push({ pivot, knee, ankle, side })
  }
  g.userData.animation = { legs, head }
  g.userData.assetId = `animal.chicken.v${variant + 1}`
  return g
}
