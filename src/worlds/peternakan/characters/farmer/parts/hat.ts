import * as THREE from 'three'
import * as geometry from '../utils/geometry'
import { makeMaterial } from '../materials'
import type { FarmerMaterials } from '../types'

/** Build a snugly seated straw sun hat with gently arched brim and tapered crown. */
export function buildHat(head: THREE.Group, mats: FarmerMaterials): void {
  const { straw, hatBand } = mats
  const hat = new THREE.Group()
  hat.name = 'StrawHat'
  // Seated directly over the upper cranium and hairline with natural slight backward tilt.
  hat.position.set(0, 0.060, -0.006)
  hat.rotation.x = -0.08
  head.add(hat)

  // Shared organic saddle curve so brim, outer rim, and weave rings align perfectly.
  const innerR = 0.084
  const outerR = 0.225
  const brimY = (x: number, z: number): number => {
    const r = Math.hypot(x, z)
    const t = Math.max(0, (r - innerR) / (outerR - innerR))
    return -0.014 * t * t + 0.009 * t * ((x * x - z * z) / Math.max(0.001, r * r))
  }

  // Gently curved sun-hat brim (slight dip front/back, gentle lift at sides).
  const brimGeo = new THREE.RingGeometry(innerR, outerR, 56, 8)
  brimGeo.rotateX(-Math.PI / 2)
  const bPos = brimGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i)
    const z = bPos.getZ(i)
    bPos.setY(i, brimY(x, z))
  }
  brimGeo.computeVertexNormals()
  const brimMat = straw.clone()
  brimMat.side = THREE.DoubleSide
  geometry.addMesh(hat, brimGeo, brimMat, new THREE.Vector3())

  // Solid outer brim lip following the exact same saddle curve.
  const rimPts: Array<[number, number, number]> = []
  const rimSegs = 48
  for (let i = 0; i <= rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2
    const x = Math.cos(a) * outerR
    const z = Math.sin(a) * outerR
    rimPts.push([x, brimY(x, z), z])
  }
  geometry.addTube(hat, rimPts, 0.0055, straw, rimSegs)

  // Tapered oval crown sitting snugly over the hair cap.
  const crownRings: geometry.LoftRing[] = [
    { y: -0.004, rx: 0.095, rzFront: 0.106, rzBack: 0.109 },
    { y: 0.025, rx: 0.099, rzFront: 0.109, rzBack: 0.111 },
    { y: 0.085, rx: 0.093, rzFront: 0.102, rzBack: 0.105 },
    { y: 0.112, rx: 0.078, rzFront: 0.087, rzBack: 0.089 },
    { y: 0.120, rx: 0.042, rzFront: 0.048, rzBack: 0.048 },
    { y: 0.114, rx: 0.012, rzFront: 0.016, rzBack: 0.016 }, // subtle pinched crown top
  ]
  geometry.addMesh(hat, geometry.createLoftGeometry(crownRings, 36, false, true, 1), straw, new THREE.Vector3())

  // Flush elliptical hat ribbon band hugging the lower crown.
  const bandRings: geometry.LoftRing[] = [
    { y: 0.000, rx: 0.097, rzFront: 0.108, rzBack: 0.111 },
    { y: 0.028, rx: 0.100, rzFront: 0.110, rzBack: 0.112 },
  ]
  geometry.addMesh(hat, geometry.createLoftGeometry(bandRings, 36, false, false, 1), hatBand, new THREE.Vector3())

  // Subtle woven concentric rings matching the brim curvature.
  const weaveMat = makeMaterial(0xa98b4e, 0.96)
  for (const r of [0.125, 0.160, 0.195]) {
    const pts: Array<[number, number, number]> = []
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      pts.push([x, brimY(x, z) + 0.001, z])
    }
    geometry.addTube(hat, pts, 0.0012, weaveMat, 40)
  }
}
