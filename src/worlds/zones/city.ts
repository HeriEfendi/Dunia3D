import * as THREE from 'three'
import {
  addCartoonBox,
  createCartoonCat,
  createCartoonDog,
  solidMat,
} from '../../assets/animals/cartoon'
import { addGableWall, addPitchedRoof, addWindow, getRoofMaterial, getWoodSidingMaterial } from '../../assets/buildings'
import { createGrassTextures } from '../../assets/environment'
import { addCanopyClusters, createBushCluster, createFlaredTrunk } from '../../assets/plants'
import type { ActorBody } from '../../engine/systems/CollisionSystem'
import { createRosterCharacter } from '../characters/roster'
import { createZoneSilhouette } from './silhouette'
import type { WorldZoneDef, ZoneRuntimeEntry } from './types'

export interface CityBuildingSpec {
  id: string
  label: string
  /** Local [x, z] center inside the City zone */
  x: number
  z: number
  w: number
  d: number
  h: number
  wallColor: string
  roofColor: string
  accentColor: string
  kind:
    | 'lab'
    | 'construction'
    | 'carpentry'
    | 'garage'
    | 'artisan'
    | 'souvenir'
    | 'hospital'
    | 'space_center'
    | 'factory'
    | 'museum'
    | 'warehouse'
    | 'office'
    | 'school'
    | 'cafe'
}

/**
 * Single source of truth for all 14 enterable buildings in Kota Dunia3D.
 * Zone center is [180, 0]. Footprint spans roughly 148×118 m (~3.5× main farmstead).
 */
export const CITY_BUILDINGS: CityBuildingSpec[] = [
  // North Civic & Science Boulevard (z = -38..-34)
  { id: 'city_space_center', label: 'Pusat Antariksa', x: -46, z: -38, w: 18, d: 14, h: 9.5, wallColor: '#ecf2f8', roofColor: '#2c3e50', accentColor: '#e74c3c', kind: 'space_center' },
  { id: 'city_lab', label: 'Laboratorium', x: -20, z: -36, w: 15, d: 12, h: 7.2, wallColor: '#e8f4fa', roofColor: '#3b6e8c', accentColor: '#1abc9c', kind: 'lab' },
  { id: 'city_hospital', label: 'Rumah Sakit', x: 8, z: -37, w: 18, d: 13, h: 9.2, wallColor: '#f8fbfd', roofColor: '#cbd5e1', accentColor: '#e53935', kind: 'hospital' },
  { id: 'city_office', label: 'Perkantoran', x: 36, z: -36, w: 15, d: 13, h: 13.5, wallColor: '#d0dce8', roofColor: '#334155', accentColor: '#2563eb', kind: 'office' },

  // Mid-North Culture & Education Row (z = -12)
  { id: 'city_museum', label: 'Museum Kota', x: -44, z: -10, w: 16, d: 12, h: 6.8, wallColor: '#f3ead8', roofColor: '#9c7d56', accentColor: '#d4af37', kind: 'museum' },
  { id: 'city_school', label: 'Sekolah', x: 38, z: -10, w: 18, d: 12, h: 6.4, wallColor: '#fde8c8', roofColor: '#c0392b', accentColor: '#2980b9', kind: 'school' },

  // Central Plaza Shops (flanking the fountain square at z = +16)
  { id: 'city_souvenir', label: 'Toko Suvenir', x: -22, z: 14, w: 11, d: 9.5, h: 5.2, wallColor: '#fce4ec', roofColor: '#d81b60', accentColor: '#f1c40f', kind: 'souvenir' },
  { id: 'city_artisan', label: 'Galeri Pengrajin', x: -44, z: 16, w: 12, d: 10, h: 5.4, wallColor: '#f5e1c0', roofColor: '#8d5524', accentColor: '#e67e22', kind: 'artisan' },
  { id: 'city_cafe', label: 'Kafe Kota', x: 22, z: 14, w: 11, d: 9.5, h: 5.0, wallColor: '#f5e6d3', roofColor: '#6d4c41', accentColor: '#27ae60', kind: 'cafe' },
  { id: 'city_carpentry', label: 'Bengkel Tukang Kayu', x: 44, z: 16, w: 13, d: 10, h: 5.5, wallColor: '#c68b52', roofColor: '#7a4b26', accentColor: '#f39c12', kind: 'carpentry' },

  // South Industrial & Logistics District (z = +38..+40)
  { id: 'city_factory', label: 'Pabrik Kota', x: -42, z: 40, w: 20, d: 14, h: 8.6, wallColor: '#94a3b8', roofColor: '#475569', accentColor: '#f97316', kind: 'factory' },
  { id: 'city_warehouse', label: 'Pergudangan', x: -12, z: 40, w: 18, d: 13, h: 7.4, wallColor: '#b8c4ce', roofColor: '#3f5364', accentColor: '#3498db', kind: 'warehouse' },
  { id: 'city_garage', label: 'Bengkel Otomotif', x: 16, z: 39, w: 14, d: 11, h: 5.8, wallColor: '#dbe4ea', roofColor: '#2c3e50', accentColor: '#e74c3c', kind: 'garage' },
  { id: 'city_construction', label: 'Proyek Bangun Rumah', x: 44, z: 39, w: 15, d: 12, h: 6.2, wallColor: '#d9a473', roofColor: '#eab308', accentColor: '#f97316', kind: 'construction' },
]

function makeOrganicCityGround(): THREE.Mesh {
  const shape = new THREE.Shape()
  const points = 28
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2
    const wobble = 1 + 0.08 * Math.sin(a * 2 + 0.5) + 0.06 * Math.cos(a * 3 - 0.8) + 0.03 * Math.sin(a * 5)
    const x = Math.cos(a) * 76 * wobble
    const y = Math.sin(a) * 62 * wobble
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.07, pos.getZ(i) * 0.07)
  uv.needsUpdate = true

  const pair = createGrassTextures(2, 2)
  const mat = new THREE.MeshStandardMaterial({
    color: '#91d698',
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: 0.02,
    roughness: 0.9,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

function addRoadStrip(parent: THREE.Object3D, x: number, z: number, w: number, d: number): void {
  const asphalt = solidMat('#4b5563', 0.88)
  const lane = solidMat('#facc15', 0.72)
  const walk = solidMat('#cbd5e1', 0.84)
  addCartoonBox(parent, w + 1.4, 0.1, d + 1.4, 1, 0.02, walk, x, 0.05, z, false, true)
  addCartoonBox(parent, w, 0.12, d, 1, 0.02, asphalt, x, 0.06, z, false, true)
  if (w > d) {
    for (let sx = x - w * 0.42; sx <= x + w * 0.42; sx += 5.5) {
      addCartoonBox(parent, 2.6, 0.03, 0.22, 1, 0.01, lane, sx, 0.13, z, false, false)
    }
  } else {
    for (let sz = z - d * 0.42; sz <= z + d * 0.42; sz += 5.5) {
      addCartoonBox(parent, 0.22, 0.03, 2.6, 1, 0.01, lane, x, 0.13, sz, false, false)
    }
  }
}

function addCityCar(parent: THREE.Object3D, x: number, z: number, rotY: number, color: string): void {
  const g = new THREE.Group()
  g.position.set(x, 0.12, z)
  g.rotation.y = rotY
  parent.add(g)
  const body = solidMat(color, 0.36, 0.2)
  const glass = solidMat('#9ad8f5', 0.18, 0.2)
  const wheel = solidMat('#1f2937', 0.7)
  addCartoonBox(g, 1.9, 0.65, 3.8, 1, 0.12, body, 0, 0.56, 0)
  addCartoonBox(g, 1.68, 0.55, 2.0, 1, 0.1, body, 0, 1.08, -0.15)
  addCartoonBox(g, 1.56, 0.42, 1.82, 1, 0.06, glass, 0, 1.08, -0.15, false, false)
  for (const [wx, wz] of [[-0.95, 1.1], [0.95, 1.1], [-0.95, -1.1], [0.95, -1.1]] as const) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10), wheel)
    w.rotation.z = Math.PI / 2
    w.position.set(wx, 0.36, wz)
    w.castShadow = true
    g.add(w)
  }
}

function addStreetLamp(parent: THREE.Object3D, x: number, z: number): void {
  const pole = solidMat('#334155', 0.5, 0.4)
  const bulb = new THREE.MeshStandardMaterial({
    color: '#fff4c2',
    emissive: '#f5b041',
    emissiveIntensity: 0.6,
    roughness: 0.25,
  })
  addCartoonBox(parent, 0.18, 3.8, 0.18, 1, 0.03, pole, x, 1.9, z)
  addCartoonBox(parent, 0.85, 0.12, 0.16, 1, 0.02, pole, x + 0.32, 3.72, z)
  addCartoonBox(parent, 0.34, 0.24, 0.34, 2, 0.08, bulb, x + 0.62, 3.55, z, false, false)
}

function addBuildingMesh(parent: THREE.Object3D, spec: CityBuildingSpec): void {
  const g = new THREE.Group()
  g.position.set(spec.x, 0, spec.z)
  g.name = `CityBld_${spec.id}`
  parent.add(g)

  const wallMat = spec.kind === 'carpentry'
    ? getWoodSidingMaterial(0xc68b52, 3, 2, true)
    : solidMat(spec.wallColor, 0.64)
  const roofMat = spec.kind === 'factory' || spec.kind === 'warehouse'
    ? getRoofMaterial('metal', parseInt(spec.roofColor.slice(1), 16), 4, 2)
    : solidMat(spec.roofColor, 0.56)
  const accentMat = solidMat(spec.accentColor, 0.45)
  const trimMat = solidMat('#f8fafc', 0.65)
  const glassMat = solidMat('#8fd3f4', 0.18, 0.25)

  // Concrete foundation plinth
  addCartoonBox(g, spec.w + 0.8, 0.32, spec.d + 0.8, 1, 0.04, solidMat('#94a3b8', 0.78), 0, 0.16, 0, false, true)

  if (spec.kind === 'construction') {
    // Open steel/concrete house skeleton with crane tower
    addCartoonBox(g, spec.w, 0.3, spec.d, 1, 0.04, solidMat('#9ca3af', 0.82), 0, 0.45, 0)
    const beamMat = solidMat('#f59e0b', 0.55)
    for (const [px, pz] of [[-spec.w * 0.45, -spec.d * 0.45], [spec.w * 0.45, -spec.d * 0.45], [-spec.w * 0.45, spec.d * 0.45], [spec.w * 0.45, spec.d * 0.45]] as const) {
      addCartoonBox(g, 0.48, spec.h, 0.48, 1, 0.04, wallMat, px, spec.h * 0.5, pz)
    }
    addCartoonBox(g, spec.w * 0.6, spec.h * 0.6, 0.45, 1, 0.04, wallMat, 0, spec.h * 0.32, -spec.d * 0.44)
    addCartoonBox(g, spec.w, 0.38, spec.d, 1, 0.04, solidMat('#b45309', 0.74), 0, spec.h * 0.58, 0)
    // Yellow crane beside the building
    addCartoonBox(g, 0.75, 13.5, 0.75, 1, 0.06, beamMat, -spec.w * 0.46, 6.75, spec.d * 0.36)
    addCartoonBox(g, 11.5, 0.62, 0.62, 1, 0.05, beamMat, -spec.w * 0.46 + 4.4, 13.4, spec.d * 0.36)
    addCartoonBox(g, 2.2, 1.3, 1.3, 1, 0.05, solidMat('#475569', 0.7), -spec.w * 0.46 - 1.6, 13.4, spec.d * 0.36)
  } else {
    // Main solid building volume
    addCartoonBox(g, spec.w, spec.h, spec.d, 1, 0.08, wallMat, 0, spec.h * 0.5 + 0.16, 0)
    // Front awning/signage fascia
    addCartoonBox(g, Math.min(spec.w - 1.2, 7.6), 0.75, 0.55, 1, 0.05, accentMat, 0, 3.65, spec.d * 0.5 + 0.24)
    // Front doorway frame
    addCartoonBox(g, 2.7, 2.95, 0.24, 1, 0.04, trimMat, 0, 1.62, spec.d * 0.5 + 0.1)
    addCartoonBox(g, 2.25, 2.65, 0.16, 1, 0.03, solidMat('#334155', 0.45), 0, 1.5, spec.d * 0.5 + 0.18)

    // Front windows
    const cols = Math.max(2, Math.floor((spec.w - 4) / 3.4))
    const rows = Math.max(1, Math.floor((spec.h - 2.6) / 3.1))
    for (let r = 0; r < rows; r++) {
      const wy = 4.9 + r * 2.9
      if (wy + 1.0 > spec.h) continue
      for (let c = 0; c < cols; c++) {
        const wx = (c - (cols - 1) * 0.5) * 3.4
        addWindow(g, 1.5, 1.35, [wx, wy, spec.d * 0.5 + 0.06], 0, 0xf8fafc)
      }
    }

    // Distinct architectural roofs & landmark silhouettes
    if (spec.kind === 'school' || spec.kind === 'carpentry' || spec.kind === 'souvenir') {
      addGableWall(g, [[-spec.w / 2, 0], [spec.w / 2, 0], [0, 2.3]], spec.d, spec.h + 0.16, wallMat)
      addPitchedRoof(g, {
        halfSpan: spec.w / 2,
        rise: 2.3,
        depth: spec.d,
        yBase: spec.h + 0.16,
        overhangX: 0.45,
        overhangZ: 0.5,
        roofMat,
        fasciaMat: trimMat,
        ridgeMat: accentMat,
      })
    } else if (spec.kind === 'space_center') {
      // Rooftop white observatory dome + vertical rocket outside pad
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        solidMat('#f1f5f9', 0.35, 0.25),
      )
      dome.position.set(-2.6, spec.h + 0.16, 0)
      dome.castShadow = true
      g.add(dome)
      // Launch rocket on east pad of space center
      const rocket = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 11.5, 14), solidMat('#ffffff', 0.32, 0.2))
      rocket.position.set(5.4, spec.h + 5.8, -1.2)
      rocket.castShadow = true
      g.add(rocket)
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.12, 3.2, 14), accentMat)
      nose.position.set(5.4, spec.h + 13.0, -1.2)
      nose.castShadow = true
      g.add(nose)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2
        const fin = addCartoonBox(g, 0.28, 2.8, 1.6, 1, 0.04, accentMat, 5.4 + Math.cos(a) * 1.4, spec.h + 1.5, -1.2 + Math.sin(a) * 1.4)
        fin.rotation.y = -a
      }
    } else if (spec.kind === 'hospital') {
      addCartoonBox(g, spec.w + 0.6, 0.55, spec.d + 0.6, 1, 0.06, roofMat, 0, spec.h + 0.4, 0)
      // Bold red medical cross
      addCartoonBox(g, 2.6, 0.72, 0.25, 1, 0.04, accentMat, 0, spec.h - 1.3, spec.d * 0.5 + 0.22, false, false)
      addCartoonBox(g, 0.72, 2.6, 0.25, 1, 0.04, accentMat, 0, spec.h - 1.3, spec.d * 0.5 + 0.22, false, false)
      addCartoonBox(g, 3.4, 1.4, 3.4, 1, 0.06, trimMat, 0, spec.h + 1.3, 0)
    } else if (spec.kind === 'lab') {
      addCartoonBox(g, spec.w + 0.5, 0.45, spec.d + 0.5, 1, 0.06, roofMat, 0, spec.h + 0.35, 0)
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(2.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        glassMat,
      )
      skyDome.position.set(0, spec.h + 0.55, 0)
      g.add(skyDome)
      addCartoonBox(g, 1.8, 2.2, 1.8, 1, 0.06, accentMat, 4.4, spec.h + 1.4, -2.5)
    } else if (spec.kind === 'factory') {
      addCartoonBox(g, spec.w + 0.5, 0.48, spec.d + 0.5, 1, 0.06, roofMat, 0, spec.h + 0.38, 0)
      for (const sx of [-5.5, -1.8]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 8.2, 12), solidMat('#64748b', 0.62))
        stack.position.set(sx, spec.h + 4.1, -3.5)
        stack.castShadow = true
        g.add(stack)
        addCartoonBox(g, 2.15, 0.55, 2.15, 2, 0.12, accentMat, sx, spec.h + 7.5, -3.5)
      }
    } else if (spec.kind === 'museum') {
      addCartoonBox(g, spec.w + 0.8, 0.6, spec.d + 0.8, 1, 0.06, roofMat, 0, spec.h + 0.4, 0)
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(3.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        solidMat('#d4af37', 0.38, 0.45),
      )
      dome.position.set(0, spec.h + 0.65, 0)
      dome.castShadow = true
      g.add(dome)
      // Classical front columns
      for (const cx of [-5.5, -2.8, 2.8, 5.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, spec.h, 10), trimMat)
        col.position.set(cx, spec.h * 0.5 + 0.16, spec.d * 0.5 + 0.55)
        col.castShadow = true
        g.add(col)
      }
    } else if (spec.kind === 'office') {
      addCartoonBox(g, spec.w + 0.4, 0.5, spec.d + 0.4, 1, 0.05, roofMat, 0, spec.h + 0.35, 0)
      // Glass curtain strip accent
      addCartoonBox(g, spec.w - 1.6, spec.h - 3.6, 0.14, 1, 0.04, glassMat, 0, spec.h * 0.56, spec.d * 0.5 + 0.08, false, false)
      addCartoonBox(g, 3.6, 2.0, 3.6, 1, 0.06, roofMat, -2.5, spec.h + 1.5, -1.5)
    } else {
      addCartoonBox(g, spec.w + 0.5, 0.48, spec.d + 0.5, 1, 0.06, roofMat, 0, spec.h + 0.38, 0)
    }
  }
}

function addCityTree(parent: THREE.Object3D, x: number, z: number, scale = 1): void {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.scale.setScalar(scale)
  parent.add(g)
  g.add(createFlaredTrunk(2.7, 0.2, 0.35, solidMat('#6d4c34', 0.84)))
  addCanopyClusters(g, [
    { pos: [0, 3.6, 0], scale: [1.45, 1.15, 1.35], matIndex: 0 },
    { pos: [-0.95, 3.15, 0.55], scale: [0.95, 0.82, 0.92], matIndex: 1 },
    { pos: [0.95, 3.2, -0.45], scale: [1.0, 0.85, 0.95], matIndex: 1 },
  ], [solidMat('#2b8a47', 0.74), solidMat('#42b35d', 0.72)])
}

export function createCityZone(def: WorldZoneDef): ZoneRuntimeEntry {
  const detail = new THREE.Group()
  detail.name = 'Zone_City'
  detail.position.set(def.center[0], 0, def.center[1])

  detail.add(makeOrganicCityGround())

  // Main city road network (east-west avenues + north-south boulevards)
  addRoadStrip(detail, 0, -24, 128, 7.6)
  addRoadStrip(detail, 0, 2, 128, 8.2)
  addRoadStrip(detail, 0, 26, 128, 7.6)
  addRoadStrip(detail, -31, 0, 7.4, 96)
  addRoadStrip(detail, 0, 0, 8.4, 96)
  addRoadStrip(detail, 31, 0, 7.4, 96)

  // Central Town Square Park & Fountain (centered around [0, -10])
  addCartoonBox(detail, 26, 0.14, 14, 1, 0.08, solidMat('#e2e8f0', 0.82), 0, 0.07, -10, false, true)
  const fountainRim = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.75, 18), solidMat('#cbd5e1', 0.72))
  fountainRim.position.set(0, 0.42, -10)
  fountainRim.castShadow = true
  detail.add(fountainRim)
  const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.18, 16), solidMat('#38bdf8', 0.14, 0.25))
  fountainWater.position.set(0, 0.76, -10)
  detail.add(fountainWater)
  const fountainSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.2, 10), solidMat('#94a3b8', 0.65))
  fountainSpout.position.set(0, 1.5, -10)
  detail.add(fountainSpout)

  // Street lamps & parked cars
  for (const [lx, lz] of [
    [-16, -20], [16, -20], [-16, 6], [16, 6], [-16, 22], [16, 22], [-44, 6], [44, 6],
  ] as const) {
    addStreetLamp(detail, lx, lz)
  }
  addCityCar(detail, -12, 2, Math.PI / 2, '#e74c3c')
  addCityCar(detail, 14, 2, -Math.PI / 2, '#3498db')
  addCityCar(detail, -31, 18, 0, '#f1c40f')
  addCityCar(detail, 31, -28, Math.PI, '#2ecc71')
  addCityCar(detail, 8, 26, Math.PI / 2, '#9b59b6')

  // Build all 14 city buildings + colliders
  const boxes: Array<[number, number, number, number]> = []
  const circles: Array<[number, number, number]> = [[0, -10, 3.6]]
  for (const spec of CITY_BUILDINGS) {
    addBuildingMesh(detail, spec)
    boxes.push([spec.x - spec.w * 0.5 - 0.35, spec.z - spec.d * 0.5 - 0.35, spec.x + spec.w * 0.5 + 0.35, spec.z + spec.d * 0.5 + 0.35])
  }

  // Trees strictly along the outer rim of the city
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2
    const wobble = 1 + 0.08 * Math.sin(a * 2 + 0.5) + 0.06 * Math.cos(a * 3 - 0.8) + 0.03 * Math.sin(a * 5)
    const tx = Math.cos(a) * 69 * wobble
    const tz = Math.sin(a) * 56 * wobble
    addCityTree(detail, tx, tz, 1.05 + (i % 3) * 0.16)
    circles.push([tx, tz, 0.65])
    if (i % 2 === 0) {
      const bush = createBushCluster(1.0)
      bush.position.set(tx * 0.94, 0, tz * 0.94)
      detail.add(bush)
    }
  }

  // Living city cast: 10 strolling/working NPCs + city cat & dog
  interface CityActor {
    obj: THREE.Object3D
    wp: Array<[number, number]>
    idx: number
    wait: number
    speed: number
    pose: string
    phase: number
  }
  const npcDefs: Array<{ id: string; wp: Array<[number, number]>; speed: number; pose: string }> = [
    { id: 'engineer', wp: [[-20, -28], [-38, -28], [-22, -24]], speed: 1.5, pose: 'explain' },
    { id: 'buyer', wp: [[-10, -2], [10, -2], [12, 8], [-12, 8]], speed: 1.45, pose: 'greet' },
    { id: 'vendor', wp: [[-22, 20], [-14, 20], [-22, 22]], speed: 1.25, pose: 'explain' },
    { id: 'driver', wp: [[16, 31], [4, 28], [26, 28]], speed: 1.55, pose: 'working' },
    { id: 'miller', wp: [[-12, 31], [-28, 30], [-4, 30]], speed: 1.35, pose: 'working' },
    { id: 'villager', wp: [[36, -24], [24, -24], [38, -20]], speed: 1.3, pose: 'greet' },
    { id: 'gardener', wp: [[22, 20], [32, 20], [18, 22]], speed: 1.3, pose: 'laugh' },
    { id: 'beekeeper', wp: [[8, -28], [20, -28], [4, -25]], speed: 1.35, pose: 'explain' },
    { id: 'farmer', wp: [[-44, -2], [-34, -2], [-44, 4]], speed: 1.25, pose: 'greet' },
    { id: 'rice_farmer', wp: [[42, 26], [34, 28], [46, 30]], speed: 1.4, pose: 'working' },
  ]
  const cityActors: CityActor[] = []
  const actorBodies: ActorBody[] = []

  for (let i = 0; i < npcDefs.length; i++) {
    const d = npcDefs[i]!
    const npc = createRosterCharacter(d.id)
    npc.position.set(d.wp[0]![0], 0.12, d.wp[0]![1])
    detail.add(npc)
    cityActors.push({ obj: npc, wp: d.wp, idx: 0, wait: 1.2 + i * 0.4, speed: d.speed, pose: d.pose, phase: i })
    actorBodies.push({
      object: npc,
      offsetX: def.center[0],
      offsetZ: def.center[1],
      kind: 'npc',
      radius: 0.45,
      mass: 1.2,
      canHop: true,
      baseY: 0.12,
    })
  }
  const cityDog = createCartoonDog(1)
  cityDog.position.set(-4, 0.12, -16)
  detail.add(cityDog)
  actorBodies.push({ object: cityDog, offsetX: def.center[0], offsetZ: def.center[1], kind: 'animal', radius: 0.38, mass: 0.65, canHop: true, baseY: 0.12 })

  const cityCat = createCartoonCat(2)
  cityCat.position.set(14, 0.12, 10)
  detail.add(cityCat)
  actorBodies.push({ object: cityCat, offsetX: def.center[0], offsetZ: def.center[1], kind: 'animal', radius: 0.34, mass: 0.5, canHop: true, baseY: 0.12 })

  const silhouette = createZoneSilhouette(def.id, def.silhouetteColor, [
    { size: [18, 10, 14], pos: [-46, 5, -38] },
    { size: [18, 10, 13], pos: [8, 5, -37] },
    { size: [15, 14, 13], pos: [36, 7, -36] },
    { size: [20, 9, 14], pos: [-42, 4.5, 40] },
    { size: [18, 8, 13], pos: [-12, 4, 40] },
  ])
  silhouette.position.set(def.center[0], 0, def.center[1])

  return {
    id: def.id,
    detail,
    silhouette,
    obstacles: {
      boxes: boxes.map(([x0, z0, x1, z1]) => [x0 + def.center[0], z0 + def.center[1], x1 + def.center[0], z1 + def.center[1]]),
      circles: circles.map(([x, z, r]) => [x + def.center[0], z + def.center[1], r]),
    },
    actors: actorBodies,
    update: (delta: number) => {
      const dt = Math.min(delta, 0.05)
      for (const a of cityActors) {
        a.phase += dt
        const anim = a.obj.userData?.animation as { update?: (d: number, m: boolean) => void } | undefined
        const play = a.obj.userData?.playAction as ((p: string) => boolean) | undefined
        let moving = false
        if (a.wait > 0) {
          a.wait -= dt
          if (a.wait <= 0) a.idx = (a.idx + 1) % a.wp.length
        } else {
          const [tx, tz] = a.wp[a.idx]!
          const dx = tx - a.obj.position.x
          const dz = tz - a.obj.position.z
          const dist = Math.hypot(dx, dz)
          if (dist < 0.25) {
            a.wait = 2.4 + Math.abs(Math.sin(a.phase)) * 2.5
            play?.(a.pose)
          } else {
            moving = true
            const step = Math.min(dist, a.speed * dt)
            a.obj.position.x += (dx / dist) * step
            a.obj.position.z += (dz / dist) * step
            const targetYaw = Math.atan2(dx, dz)
            let diff = targetYaw - a.obj.rotation.y
            while (diff > Math.PI) diff -= Math.PI * 2
            while (diff < -Math.PI) diff += Math.PI * 2
            a.obj.rotation.y += diff * Math.min(1, dt * 6)
          }
        }
        anim?.update?.(dt, moving)
      }
      const dAnim = cityDog.userData?.animation as { update?: (d: number, m: boolean) => void } | undefined
      dAnim?.update?.(dt, false)
      const cAnim = cityCat.userData?.animation as { update?: (d: number, m: boolean) => void } | undefined
      cAnim?.update?.(dt, false)
    },
  }
}
