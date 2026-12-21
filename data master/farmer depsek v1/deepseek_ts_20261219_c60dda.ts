import * as THREE from 'three'
import type { FarmerMaterials } from '../types'
import { addLathe, addMesh, addPanel, addSphere, addTube, makeRoundedPanel } from '../utils/geometry'

export interface TorsoResult {
  torso: THREE.Group
  chest: THREE.Group
}

export function buildTorso(parent: THREE.Object3D, mats: FarmerMaterials): TorsoResult {
  const torso = new THREE.Group()
  torso.position.set(0, 1.285, 0)
  parent.add(torso)

  // Shirt torso — lathe silhouette (unchanged shape, just parented under torso group).
  addLathe(
    torso,
    [
      [0.105, -0.295], [0.16, -0.28], [0.195, -0.22],
      [0.205, -0.10], [0.215, 0.035], [0.205, 0.17],
      [0.176, 0.255], [0.135, 0.29], [0.08, 0.30],
    ],
    mats.shirt,
    [0, 0, 0],
    40,
  )

  // Chest is the group that breathing animates (small Y translation).
  const chest = new THREE.Group()
  chest.position.set(0, 0.05, 0)
  torso.add(chest)
  chest.add(new THREE.Object3D()) // marker; visual mesh stays in torso for now

  // Collar + neckerchief.
  const collar = addMesh(torso, new THREE.TorusGeometry(0.081, 0.017, 10, 32), mats.shirt, new THREE.Vector3(0, 0.28, 0))
  collar.rotation.x = Math.PI / 2
  const scarf = addMesh(torso, new THREE.TorusGeometry(0.078, 0.012, 8, 32), mats.hatBand, new THREE.Vector3(0, 0.265, 0))
  scarf.rotation.x = Math.PI / 2

  // Overalls bib (child of torso so breathing moves it with the chest).
  const bib = addPanel(torso, makeRoundedPanel(0.255, 0.285, 0.025), mats.denim, [0, -0.02, 0.207], 0.022, 0.006)
  bib.rotation.x = -0.025

  addPanel(torso, makeRoundedPanel(0.145, 0.115, 0.014), mats.denim, [0, -0.04, 0.232], 0.008, 0.003)
  addTube(
    torso,
    [[-0.068, 0.009, 0.245], [-0.068, -0.08, 0.245], [0.068, -0.08, 0.245], [0.068, 0.009, 0.245]],
    0.0018, mats.stitch, 28,
  )
  addTube(torso, [[-0.055, 0.002, 0.248], [0, -0.004, 0.248], [0.055, 0.002, 0.248]], 0.0015, mats.stitch, 12)

  // Shoulder straps.
  for (const side of [-1, 1]) {
    const strap = addPanel(
      torso,
      makeRoundedPanel(0.047, 0.315, 0.018),
      mats.denim,
      [side * 0.119, 0.195, 0.192],
      0.018,
      0.004,
    )
    strap.rotation.z = -side * 0.035

    addSphere(torso, mats.metal, [side * 0.113, 0.129, 0.235], [0.012, 0.012, 0.006], 12, 8)
    addSphere(torso, mats.metal, [side * 0.113, 0.129, 0.244], [0.0045, 0.0045, 0.0025], 8, 6)

    addTube(
      torso,
      [
        [side * 0.139, -0.125, 0.23],
        [side * 0.139, 0.005, 0.23],
        [side * 0.139, 0.095, 0.215],
        [side * 0.139, 0.265, 0.2],
      ],
      0.0016, mats.stitch, 24,
    )
  }

  // Waist seam.
  addTube(
    torso,
    [[-0.155, -0.27, 0.105], [-0.08, -0.28, 0.17], [0, -0.285, 0.185], [0.08, -0.28, 0.17], [0.155, -0.27, 0.105]],
    0.002, mats.stitch, 24,
  )

  return { torso, chest }
}

/** Hip/seat lathe is a separate root child (kept out of torso so breathing doesn't lift it). */
export function buildHips(parent: THREE.Object3D, mats: FarmerMaterials): void {
  addLathe(
    parent,
    [[0.105, -0.13], [0.15, -0.11], [0.18, -0.045], [0.19, 0.035], [0.17, 0.11], [0.13, 0.14]],
    mats.denim,
    [0, 0.94, 0],
    32,
  )
}