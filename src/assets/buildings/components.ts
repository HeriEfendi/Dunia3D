import * as THREE from 'three'
import { box, mat, mesh, type Vec3 } from '../core'
import { getWindowGlassMaterial, getWoodSidingMaterial } from './materials'

/** Reusable extruded triangular or polygonal gable wall centered on Z. */
export function addGableWall(
  parent: THREE.Object3D,
  profile: Array<[number, number]>,
  depth: number,
  yBase: number,
  material: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape()
  shape.moveTo(profile[0]![0], profile[0]![1])
  for (let i = 1; i < profile.length; i++) shape.lineTo(profile[i]![0], profile[i]![1])
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  geo.translate(0, 0, -depth / 2)
  return mesh(parent, geo, material, [0, yBase, 0])
}

export interface PitchedRoofOptions {
  halfSpan: number
  rise: number
  depth: number
  yBase: number
  overhangX?: number
  overhangZ?: number
  thickness?: number
  roofMat: THREE.Material
  fasciaMat?: THREE.Material
  ridgeMat?: THREE.Material
}

/** Reusable two-slope gable roof with overhang, fascia trim, and ridge cap. */
export function addPitchedRoof(parent: THREE.Object3D, opts: PitchedRoofOptions): void {
  const ohX = opts.overhangX ?? 0.35
  const ohZ = opts.overhangZ ?? 0.45
  const thickness = opts.thickness ?? 0.16
  const slope = Math.hypot(opts.halfSpan, opts.rise) + ohX
  const angle = Math.atan2(opts.rise, opts.halfSpan)
  const roofDepth = opts.depth + ohZ * 2
  const mx = opts.halfSpan * 0.5 + ohX * 0.25
  const my = opts.yBase + opts.rise * 0.5 - ohX * 0.08

  for (const side of [-1, 1]) {
    const sheet = box(parent, [slope, thickness, roofDepth], opts.roofMat, [side * mx, my, 0])
    sheet.rotation.z = -side * angle
    if (opts.fasciaMat) {
      for (const fz of [-roofDepth / 2 + 0.04, roofDepth / 2 - 0.04]) {
        const fascia = box(parent, [slope + 0.04, thickness + 0.04, 0.09], opts.fasciaMat, [side * mx, my - 0.02, fz])
        fascia.rotation.z = -side * angle
      }
    }
  }
  if (opts.ridgeMat) {
    box(parent, [0.24, thickness, roofDepth + 0.04], opts.ridgeMat, [0, opts.yBase + opts.rise + thickness * 0.35, 0])
  }
}

/** Reusable framed multi-pane window with optional shutters centered on local +Z. */
export function addWindow(
  parent: THREE.Object3D,
  width: number,
  height: number,
  position: Vec3,
  rotationY = 0,
  frameColor = 0xf2ece0,
  shutterColor?: number,
): THREE.Group {
  const win = new THREE.Group()
  win.position.set(...position)
  win.rotation.y = rotationY
  parent.add(win)

  const frameMat = mat(frameColor, 0.78)
  const glassMat = getWindowGlassMaterial()
  const addPart = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
    box(win, [w, h, d], m, [x, y, z])

  addPart(width - 0.1, height - 0.1, 0.04, glassMat, 0, 0, 0.02)
  const t = 0.08
  addPart(width + 0.04, t, 0.10, frameMat, 0, height / 2, 0.04)
  addPart(width + 0.08, t * 1.15, 0.16, frameMat, 0, -height / 2, 0.06)
  addPart(t, height, 0.10, frameMat, -width / 2, 0, 0.04)
  addPart(t, height, 0.10, frameMat, width / 2, 0, 0.04)
  addPart(width - 0.08, 0.04, 0.07, frameMat, 0, 0, 0.045)
  addPart(0.04, height - 0.08, 0.07, frameMat, 0, 0, 0.045)

  if (shutterColor !== undefined) {
    const shutterMat = getWoodSidingMaterial(shutterColor, 1, 1, true)
    const sw = Math.min(0.32, width * 0.36)
    for (const side of [-1, 1]) {
      addPart(sw, height + 0.02, 0.05, shutterMat, side * (width / 2 + sw / 2 + 0.04), 0, 0.05)
    }
  }
  return win
}
