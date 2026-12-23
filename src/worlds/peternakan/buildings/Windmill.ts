import * as THREE from 'three'
import { box, cylinder, mat, mesh } from '../../../assets/core'
import {
  getIronMaterial,
  getRoofMaterial,
  getStoneMaterial,
  getStuccoMaterial,
  getWoodSidingMaterial,
} from '../../../assets/buildings'

/** Classic European tower windmill with stone base, stucco shaft, shingled cap, and latticed canvas sails. */
export function createWindmill(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'Windmill'

  const stone = getStoneMaterial(0xaab0b5, 4, 1.2)
  const stucco = getStuccoMaterial(0xfff8ea, 3, 2.5)
  const capMat = getRoofMaterial('shingle', 0xd35400, 3, 1.5)
  const timber = getWoodSidingMaterial(0x8c5a32, 1, 1, true)
  const canvasMat = mat(0xfffdf7, 0.58)
  const darkRecess = mat(0x2e231c, 0.72)
  const iron = getIronMaterial()

  // Grounded stacked-stone base plinth (y = 0..1.5).
  cylinder(g, 1.50, 1.62, 1.5, stone, [0, 0.75, 0], 24)
  cylinder(g, 1.56, 1.56, 0.16, stone, [0, 1.52, 0], 24) // belt molding

  // Tapered plastered masonry tower body (y = 1.55..9.0).
  cylinder(g, 0.96, 1.48, 7.45, stucco, [0, 5.275, 0], 24)

  // Arched recessed ground doorway (+Z) with heavy timber lintel.
  box(g, [1.06, 1.75, 0.24], timber, [0, 0.88, 1.48])
  box(g, [0.84, 1.58, 0.18], darkRecess, [0, 0.80, 1.54])
  box(g, [0.78, 1.52, 0.10], timber, [0, 0.78, 1.58])
  box(g, [0.06, 0.20, 0.08], iron, [0.24, 0.84, 1.64])

  // Narrow vertical slit windows with stone sills spiralling gently around tower.
  const winLevels: Array<[number, number]> = [
    [3.6, 0],
    [5.3, Math.PI * 0.55],
    [6.8, -Math.PI * 0.45],
    [3.6, Math.PI],
  ]
  for (const [wy, angle] of winLevels) {
    const r = THREE.MathUtils.lerp(1.48, 0.96, (wy - 1.55) / 7.45)
    const win = new THREE.Group()
    win.position.set(Math.sin(angle) * (r - 0.02), wy, Math.cos(angle) * (r - 0.02))
    win.rotation.y = angle
    g.add(win)
    box(win, [0.46, 0.78, 0.14], timber, [0, 0, 0])
    box(win, [0.30, 0.62, 0.12], darkRecess, [0, 0, 0.02])
    box(win, [0.54, 0.10, 0.20], stone, [0, -0.42, 0.04])
  }

  // Timber gallery collar / cornice supporting the rotating cap.
  cylinder(g, 1.18, 1.02, 0.26, timber, [0, 8.95, 0], 24)
  cylinder(g, 1.24, 1.24, 0.10, iron, [0, 9.08, 0], 24)

  // Shingled conical dome cap with decorative finial.
  const cap = mesh(g, new THREE.ConeGeometry(1.32, 1.85, 24), capMat, [0, 10.02, 0])
  cap.castShadow = true
  cylinder(g, 0.04, 0.09, 0.65, iron, [0, 11.12, 0], 8)
  mesh(g, new THREE.SphereGeometry(0.11, 10, 8), iron, [0, 11.46, 0])

  // Rotating rear tail-pole brace accent on -Z.
  const tailPole = box(g, [0.12, 0.12, 1.4], timber, [0, 9.18, -1.25])
  tailPole.rotation.x = 0.28

  // Hub housing projecting cleanly out the +Z front.
  const hubBox = cylinder(g, 0.34, 0.38, 0.85, timber, [0, 9.05, 1.05], 16)
  hubBox.rotation.x = Math.PI / 2

  // Rotating 4-sail lattice windmill blades (`userData.animation.blades` preserved).
  const blades = new THREE.Group()
  blades.name = 'WindmillBlades'
  blades.position.set(0, 9.05, 1.42)
  g.add(blades)

  // Central cast-iron axle cap.
  const axle = cylinder(blades, 0.24, 0.28, 0.36, iron, [0, 0, 0.04], 16)
  axle.rotation.x = Math.PI / 2

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group()
    arm.rotation.z = (i * Math.PI) / 2
    blades.add(arm)

    // Tapered wooden main spar stock.
    box(arm, [0.14, 3.85, 0.12], timber, [0, 2.02, 0])

    // Angled sail lattice frame + canvas cloth panels catching the wind.
    const sailFrame = new THREE.Group()
    sailFrame.position.set(0.08, 2.28, 0.02)
    sailFrame.rotation.y = 0.22 // natural aerodynamic pitch
    arm.add(sailFrame)

    // Outer longitudinal rails
    box(sailFrame, [0.04, 2.96, 0.04], timber, [0.34, 0, 0])
    box(sailFrame, [0.04, 2.96, 0.04], timber, [0.68, 0, 0])

    // Cross rungs (sail whips)
    for (let r = 0; r < 9; r++) {
      const y = -1.42 + r * 0.355
      box(sailFrame, [0.72, 0.045, 0.04], timber, [0.35, y, 0])
    }

    // Stretched cream canvas sail panel on outer half of lattice.
    const sailGeo = new THREE.PlaneGeometry(0.66, 2.86)
    const sailMat = canvasMat.clone()
    sailMat.side = THREE.DoubleSide
    mesh(sailFrame, sailGeo, sailMat, [0.36, 0, 0.025])
  }

  g.userData.animation = { blades }
  return g
}
