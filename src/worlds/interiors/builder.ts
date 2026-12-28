import * as THREE from 'three'
import {
  addCartoonBox,
  createCartoonCat,
  createCartoonChick,
  createCartoonChicken,
  createCartoonCow,
  createCartoonRabbit,
  createCartoonRooster,
  solidMat,
} from '../../assets/animals/cartoon'
import { resolveWorldCollision, type ActorBody, type WorldObstacles } from '../../engine/systems/CollisionSystem'
import { createRosterCharacter } from '../characters/roster'
import type { BuildingInteriorDef, InteriorPropDef } from './catalog'

export interface InteriorInteractable {
  id: string
  kind: 'seat' | 'bed'
  label: string
  x: number
  z: number
  y: number
  rotY: number
  radius: number
}

export interface BuiltInterior {
  def: BuildingInteriorDef
  group: THREE.Group
  obstacles: WorldObstacles
  actors: ActorBody[]
  interactables: InteriorInteractable[]
  update: (delta: number) => void
  spawnPos: [number, number]
}

function buildAnimal(id: string): THREE.Object3D {
  switch (id) {
    case 'cow': return createCartoonCow(2)
    case 'rooster': return createCartoonRooster(1)
    case 'chicken': return createCartoonChicken(3)
    case 'chick': return createCartoonChick(1)
    case 'rabbit': return createCartoonRabbit(2)
    case 'cat':
    default: return createCartoonCat(1)
  }
}

function addProp(parent: THREE.Object3D, prop: InteriorPropDef, accentColor: string): void {
  const g = new THREE.Group()
  g.position.set(prop.x, 0, prop.z)
  g.rotation.y = prop.rotY ?? 0
  if (prop.scale) g.scale.setScalar(prop.scale)
  parent.add(g)

  const wood = solidMat(prop.color ?? '#8d5e31', 0.68)
  const darkWood = solidMat('#5d3a1f', 0.72)
  const hayMat = solidMat('#e6be4c', 0.85)
  const metal = solidMat('#6c7a89', 0.36, 0.5)
  const cloth = solidMat(prop.color ?? accentColor, 0.84)

  switch (prop.kind) {
    case 'rug':
      addCartoonBox(g, 3.8, 0.05, 2.6, 1, 0.02, cloth, 0, 0.03, 0, false, true)
      addCartoonBox(g, 3.2, 0.06, 2.0, 1, 0.02, solidMat('#f5e6c8', 0.88), 0, 0.032, 0, false, true)
      break
    case 'bamboo_mat':
      addCartoonBox(g, 3.8, 0.05, 2.8, 1, 0.02, solidMat('#d4b46a', 0.86), 0, 0.03, 0, false, true)
      break
    case 'table':
      addCartoonBox(g, 1.8, 0.14, 1.15, 1, 0.04, wood, 0, 0.78, 0)
      for (const [lx, lz] of [[-0.75, -0.45], [0.75, -0.45], [-0.75, 0.45], [0.75, 0.45]] as const) {
        addCartoonBox(g, 0.12, 0.76, 0.12, 1, 0.02, darkWood, lx, 0.38, lz)
      }
      // Teapot & cup accent
      addCartoonBox(g, 0.24, 0.22, 0.24, 2, 0.08, solidMat('#ecf0f1', 0.32), -0.25, 0.96, 0)
      addCartoonBox(g, 0.14, 0.14, 0.14, 1, 0.04, solidMat('#e74c3c', 0.35), 0.22, 0.92, 0.15)
      break
    case 'sofa':
      addCartoonBox(g, 2.4, 0.46, 0.95, 1, 0.08, cloth, 0, 0.28, 0)
      addCartoonBox(g, 2.4, 0.56, 0.26, 1, 0.08, cloth, 0, 0.68, -0.36)
      addCartoonBox(g, 0.24, 0.5, 0.92, 1, 0.06, cloth, -1.12, 0.5, 0)
      addCartoonBox(g, 0.24, 0.5, 0.92, 1, 0.06, cloth, 1.12, 0.5, 0)
      break
    case 'bed':
      addCartoonBox(g, 2.2, 0.34, 1.5, 1, 0.05, wood, 0, 0.2, 0)
      addCartoonBox(g, 2.05, 0.28, 1.38, 1, 0.08, solidMat('#fcfaf6', 0.85), 0, 0.46, 0)
      addCartoonBox(g, 1.45, 0.3, 1.42, 1, 0.08, cloth, 0.28, 0.48, 0)
      addCartoonBox(g, 0.46, 0.18, 0.88, 2, 0.07, solidMat('#ffffff', 0.9), -0.7, 0.66, 0)
      addCartoonBox(g, 0.14, 0.95, 1.54, 1, 0.04, darkWood, -1.1, 0.48, 0)
      break
    case 'bookshelf':
      addCartoonBox(g, 1.7, 2.2, 0.45, 1, 0.04, darkWood, 0, 1.1, 0)
      for (const sy of [0.55, 1.05, 1.55]) {
        addCartoonBox(g, 1.45, 0.06, 0.42, 1, 0.02, wood, 0, sy, 0.04)
        for (const [bx, col] of [[-0.5, '#c0392b'], [-0.2, '#2e86c1'], [0.15, '#27ae60'], [0.45, '#f1c40f']] as const) {
          addCartoonBox(g, 0.22, 0.34, 0.26, 1, 0.03, solidMat(col, 0.65), bx, sy + 0.2, 0.08)
        }
      }
      break
    case 'desk':
    case 'workbench':
      addCartoonBox(g, 2.0, 0.14, 0.95, 1, 0.04, wood, 0, 0.84, 0)
      addCartoonBox(g, 0.14, 0.82, 0.85, 1, 0.03, darkWood, -0.88, 0.41, 0)
      addCartoonBox(g, 0.14, 0.82, 0.85, 1, 0.03, darkWood, 0.88, 0.41, 0)
      addCartoonBox(g, 0.55, 0.1, 0.4, 1, 0.03, solidMat('#f5efe6', 0.72), -0.35, 0.96, 0)
      addCartoonBox(g, 0.25, 0.28, 0.25, 1, 0.04, metal, 0.45, 1.05, 0)
      break
    case 'crate':
      addCartoonBox(g, 1.0, 0.85, 0.9, 1, 0.06, wood, 0, 0.42, 0)
      addCartoonBox(g, 0.72, 0.58, 0.72, 1, 0.05, solidMat('#c99559', 0.72), 0.1, 1.12, -0.05)
      break
    case 'sacks':
      for (const [sx, sy, sz] of [[-0.38, 0.34, 0], [0.38, 0.34, 0.08], [0, 0.82, -0.04]] as const) {
        addCartoonBox(g, 0.88, 0.56, 0.68, 2, 0.18, solidMat('#d7be8f', 0.82), sx, sy, sz)
      }
      break
    case 'hay_pile':
      addCartoonBox(g, 1.45, 0.75, 0.92, 1, 0.12, hayMat, 0, 0.38, 0)
      addCartoonBox(g, 1.35, 0.7, 0.85, 1, 0.12, hayMat, 0.12, 1.06, -0.06)
      break
    case 'trough':
      addCartoonBox(g, 2.4, 0.56, 0.82, 1, 0.06, wood, 0, 0.28, 0)
      addCartoonBox(g, 2.2, 0.12, 0.62, 1, 0.03, hayMat, 0, 0.52, 0)
      break
    case 'nest':
      addCartoonBox(g, 1.15, 0.26, 0.95, 2, 0.12, hayMat, 0, 0.16, 0)
      addCartoonBox(g, 0.2, 0.24, 0.18, 2, 0.08, solidMat('#fffdf6', 0.3), -0.15, 0.32, 0)
      addCartoonBox(g, 0.2, 0.24, 0.18, 2, 0.08, solidMat('#f7e8d0', 0.3), 0.18, 0.32, 0.08)
      break
    case 'perch':
      for (const px of [-0.9, 0.9]) {
        addCartoonBox(g, 0.12, 1.05, 0.12, 1, 0.02, darkWood, px, 0.52, 0)
      }
      addCartoonBox(g, 2.1, 0.1, 0.1, 1, 0.03, wood, 0, 0.95, 0)
      addCartoonBox(g, 2.1, 0.1, 0.1, 1, 0.03, wood, 0, 0.55, 0.18)
      break
    case 'planter_rack':
      addCartoonBox(g, 2.1, 0.72, 1.05, 1, 0.06, wood, 0, 0.36, 0)
      addCartoonBox(g, 1.9, 0.16, 0.85, 1, 0.03, solidMat('#6d4c34', 0.85), 0, 0.72, 0)
      for (const [px, col] of [[-0.6, '#2ecc71'], [0, '#e67e22'], [0.6, '#27ae60']] as const) {
        addCartoonBox(g, 0.42, 0.46, 0.42, 2, 0.12, solidMat(col, 0.62), px, 0.98, 0)
      }
      break
    case 'mill_machine':
      addCartoonBox(g, 2.2, 2.1, 1.6, 1, 0.1, metal, 0, 1.05, 0)
      addCartoonBox(g, 1.2, 0.9, 1.2, 1, 0.08, solidMat('#2e86c1', 0.4, 0.35), 0, 2.45, 0)
      addCartoonBox(g, 0.85, 0.6, 0.65, 1, 0.05, solidMat('#d7be8f', 0.82), 1.4, 0.34, 0.25)
      break
    case 'market_counter':
      addCartoonBox(g, 3.6, 1.05, 1.1, 1, 0.06, wood, 0, 0.52, 0)
      for (const [cx, col] of [[-1.1, '#e74c3c'], [0, '#f1c40f'], [1.1, '#2ecc71']] as const) {
        addCartoonBox(g, 0.82, 0.38, 0.72, 1, 0.06, solidMat(col, 0.56), cx, 1.22, 0)
      }
      break
    case 'pump_panel':
      addCartoonBox(g, 2.0, 2.1, 0.75, 1, 0.08, solidMat('#34495e', 0.42, 0.45), 0, 1.05, 0)
      for (const [lx, col] of [[-0.55, '#2ecc71'], [0, '#f1c40f'], [0.55, '#e74c3c']] as const) {
        addCartoonBox(g, 0.24, 0.24, 0.08, 1, 0.04, solidMat(col, 0.3), lx, 1.55, 0.38, false, false)
      }
      addCartoonBox(g, 0.85, 0.5, 0.08, 1, 0.03, solidMat('#7fdbff', 0.25), 0, 1.12, 0.38, false, false)
      break
    case 'pipe': {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.1, 14), solidMat('#2e86c1', 0.36, 0.32))
      tank.position.set(0, 1.05, 0)
      tank.castShadow = true
      g.add(tank)
      addCartoonBox(g, 1.8, 0.24, 0.24, 1, 0.06, metal, -1.1, 1.65, 0)
      break
    }
    case 'lamp': {
      const glow = new THREE.MeshStandardMaterial({
        color: '#fff1b5',
        emissive: '#f5b041',
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
      addCartoonBox(g, 0.08, 0.75, 0.08, 1, 0.02, darkWood, 0, 3.65, 0, false, false)
      addCartoonBox(g, 0.42, 0.34, 0.42, 2, 0.14, glow, 0, 3.22, 0, false, false)
      break
    }
    case 'chair':
      addCartoonBox(g, 0.56, 0.09, 0.56, 1, 0.02, wood, 0, 0.48, 0)
      addCartoonBox(g, 0.56, 0.52, 0.08, 1, 0.02, wood, 0, 0.76, -0.24)
      for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]] as const) {
        addCartoonBox(g, 0.08, 0.46, 0.08, 1, 0.015, darkWood, lx, 0.23, lz)
      }
      break
    case 'stove':
      addCartoonBox(g, 2.2, 0.92, 1.0, 1, 0.05, solidMat('#f1f5f9', 0.45), 0, 0.46, 0)
      addCartoonBox(g, 2.2, 0.1, 1.04, 1, 0.02, metal, 0, 0.95, 0)
      for (const [bx, bz] of [[-0.55, -0.15], [0.55, -0.15]] as const) {
        const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 12), solidMat('#1e293b', 0.5))
        burner.position.set(bx, 1.01, bz)
        g.add(burner)
      }
      // Cooking pot on left burner
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.28, 12), solidMat('#c0392b', 0.35, 0.25))
      pot.position.set(-0.55, 1.16, -0.15)
      pot.castShadow = true
      g.add(pot)
      break
    case 'wardrobe':
      addCartoonBox(g, 1.9, 2.35, 0.75, 1, 0.05, darkWood, 0, 1.18, 0)
      addCartoonBox(g, 0.04, 2.1, 0.05, 1, 0.01, solidMat('#2b1a0e', 0.8), 0, 1.18, 0.38, false, false)
      addCartoonBox(g, 0.08, 0.22, 0.08, 1, 0.02, solidMat('#d4af37', 0.3, 0.7), -0.14, 1.16, 0.4)
      addCartoonBox(g, 0.08, 0.22, 0.08, 1, 0.02, solidMat('#d4af37', 0.3, 0.7), 0.14, 1.16, 0.4)
      break
    case 'plant_pot': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.52, 10), solidMat('#b9673c', 0.72))
      pot.position.set(0, 0.26, 0)
      pot.castShadow = true
      g.add(pot)
      const leaf = solidMat('#2ecc71', 0.65)
      addCartoonBox(g, 0.58, 0.58, 0.58, 2, 0.22, leaf, 0, 0.82, 0)
      addCartoonBox(g, 0.4, 0.42, 0.4, 2, 0.16, solidMat('#27ae60', 0.68), 0.18, 1.12, -0.08)
      break
    }
    case 'stall_rail':
      for (const px of [-1.7, 1.7]) {
        addCartoonBox(g, 0.16, 1.35, 0.16, 1, 0.03, darkWood, px, 0.68, 0)
      }
      addCartoonBox(g, 3.6, 0.14, 0.1, 1, 0.02, wood, 0, 1.08, 0)
      addCartoonBox(g, 3.6, 0.14, 0.1, 1, 0.02, wood, 0, 0.58, 0)
      break
    case 'egg_basket': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.34, 12), solidMat('#c99559', 0.8))
      basket.position.set(0, 0.17, 0)
      basket.castShadow = true
      g.add(basket)
      for (const [ex, ez] of [[-0.12, -0.08], [0.12, -0.06], [0, 0.1], [-0.02, -0.02]] as const) {
        addCartoonBox(g, 0.14, 0.18, 0.14, 2, 0.065, solidMat('#fffdf6', 0.3), ex, 0.38, ez, false, false)
      }
      break
    }
    case 'waterer': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.16, 14), solidMat('#e74c3c', 0.5))
      base.position.set(0, 0.08, 0)
      g.add(base)
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14), solidMat('#38bdf8', 0.15, 0.2))
      water.position.set(0, 0.16, 0)
      g.add(water)
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.52, 12), solidMat('#f8fafc', 0.42))
      tank.position.set(0, 0.4, 0)
      tank.castShadow = true
      g.add(tank)
      break
    }
    case 'low_table': {
      // Meja lesehan bambu/kayu rendah dengan teko, cangkir & bantal duduk
      addCartoonBox(g, 2.2, 0.12, 1.3, 1, 0.04, wood, 0, 0.44, 0)
      for (const [lx, lz] of [[-0.92, -0.5], [0.92, -0.5], [-0.92, 0.5], [0.92, 0.5]] as const) {
        addCartoonBox(g, 0.14, 0.4, 0.14, 1, 0.02, darkWood, lx, 0.2, lz)
      }
      // Teko & cangkir teh
      addCartoonBox(g, 0.24, 0.22, 0.24, 2, 0.08, solidMat('#b9673c', 0.55), -0.35, 0.6, 0)
      addCartoonBox(g, 0.13, 0.12, 0.13, 1, 0.04, solidMat('#ecf0f1', 0.3), 0.18, 0.56, 0.16)
      addCartoonBox(g, 0.13, 0.12, 0.13, 1, 0.04, solidMat('#ecf0f1', 0.3), 0.42, 0.56, -0.14)
      // Bantal duduk lesehan
      const cushionMat = solidMat(prop.color ?? accentColor, 0.85)
      for (const [cx, cz] of [[-0.65, 1.0], [0.65, 1.0], [-0.65, -1.0], [0.65, -1.0]] as const) {
        addCartoonBox(g, 0.62, 0.14, 0.62, 2, 0.06, cushionMat, cx, 0.07, cz)
      }
      break
    }
    case 'hive_rack': {
      // Rak kotak lebah & toples madu untuk gudang kebun
      addCartoonBox(g, 2.2, 0.14, 0.86, 1, 0.03, darkWood, 0, 0.62, 0)
      addCartoonBox(g, 0.14, 0.62, 0.78, 1, 0.02, darkWood, -0.96, 0.31, 0)
      addCartoonBox(g, 0.14, 0.62, 0.78, 1, 0.02, darkWood, 0.96, 0.31, 0)
      for (const [hx, col] of [[-0.62, '#e6b84c'], [0.62, '#d9a43c']] as const) {
        addCartoonBox(g, 0.92, 0.68, 0.72, 1, 0.04, solidMat(col, 0.75), hx, 1.04, 0)
        addCartoonBox(g, 1.0, 0.12, 0.8, 1, 0.03, solidMat('#7a5228', 0.7), hx, 1.44, 0)
        addCartoonBox(g, 0.28, 0.08, 0.06, 1, 0.01, solidMat('#2c1e12', 0.8), hx, 0.88, 0.37, false, false)
      }
      // Toples madu di tengah
      for (const [jx, jz] of [[0, -0.15], [-0.14, 0.16], [0.14, 0.14]] as const) {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10), solidMat('#f39c12', 0.22, 0.1))
        jar.position.set(jx, 0.81, jz)
        jar.castShadow = true
        g.add(jar)
      }
      break
    }
    case 'tool_rack': {
      // Rak alat kebun/sawah (sekop, garpu tanah, cangkul & penyiram)
      addCartoonBox(g, 1.9, 1.8, 0.14, 1, 0.03, darkWood, 0, 0.9, -0.16)
      addCartoonBox(g, 1.9, 0.14, 0.56, 1, 0.03, wood, 0, 0.08, 0.06)
      for (const [tx, headCol] of [[-0.6, '#7f8c8d'], [-0.15, '#95a5a6'], [0.3, '#6c7a89']] as const) {
        addCartoonBox(g, 0.09, 1.45, 0.09, 1, 0.02, solidMat('#b5854b', 0.72), tx, 0.84, 0.04)
        addCartoonBox(g, 0.28, 0.26, 0.07, 1, 0.02, solidMat(headCol, 0.35, 0.6), tx, 1.56, 0.06)
      }
      // Gembor/penyiram air di sisi kanan rak
      addCartoonBox(g, 0.34, 0.34, 0.28, 1, 0.06, solidMat('#2ecc71', 0.48), 0.7, 0.32, 0.12)
      addCartoonBox(g, 0.22, 0.07, 0.07, 1, 0.02, solidMat('#27ae60', 0.48), 0.94, 0.4, 0.12)
      break
    }
    case 'barrel': {
      // Sepasang tong kayu berpelat besi (penggilingan, pasar, gudang, restoran)
      const bandMat = solidMat('#4b5563', 0.4, 0.6)
      for (const [bx, bz, s] of [[-0.4, 0.1, 1], [0.46, -0.14, 0.92]] as const) {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36 * s, 0.34 * s, 0.96 * s, 12), wood)
        body.position.set(bx, 0.48 * s, bz)
        body.castShadow = true
        g.add(body)
        for (const hy of [0.22 * s, 0.74 * s]) {
          const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.375 * s, 0.375 * s, 0.07, 12), bandMat)
          hoop.position.set(bx, hy, bz)
          g.add(hoop)
        }
      }
      break
    }
    case 'shelf_rack': {
      // Rak penyimpanan 3 tingkat serbaguna (pasar, gudang, lab, toko)
      const rackMat = solidMat(prop.color ?? '#5d3a1f', 0.62, 0.15)
      for (const [px, pz] of [[-1.1, -0.34], [1.1, -0.34], [-1.1, 0.34], [1.1, 0.34]] as const) {
        addCartoonBox(g, 0.1, 2.3, 0.1, 1, 0.02, metal, px, 1.15, pz)
      }
      const boxCols = ['#e67e22', '#2ecc71', '#3498db', '#f1c40f', '#c0392b', '#d7be8f']
      let ci = 0
      for (const sy of [0.5, 1.2, 1.9]) {
        addCartoonBox(g, 2.35, 0.09, 0.78, 1, 0.02, rackMat, 0, sy, 0)
        for (const bx of [-0.72, 0, 0.72]) {
          addCartoonBox(g, 0.56, 0.42, 0.52, 1, 0.04, solidMat(boxCols[ci % boxCols.length]!, 0.65), bx, sy + 0.26, 0)
          ci++
        }
      }
      break
    }
    case 'holo_console': {
      // Meja konsol holografik/mini-roket untuk pusat antariksa & museum
      addCartoonBox(g, 2.6, 0.85, 1.6, 1, 0.08, solidMat('#1e293b', 0.4, 0.5), 0, 0.42, 0)
      addCartoonBox(g, 2.3, 0.1, 1.3, 1, 0.03, solidMat('#38bdf8', 0.2, 0.2), 0, 0.88, 0, false, false)
      const holoGlow = new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.7,
        roughness: 0.2,
        transparent: true,
        opacity: 0.88,
      })
      const rocket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.1, 12), solidMat('#f8fafc', 0.35, 0.2))
      rocket.position.set(0, 1.5, 0)
      rocket.castShadow = true
      g.add(rocket)
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 12), solidMat('#e74c3c', 0.4))
      nose.position.set(0, 2.26, 0)
      g.add(nose)
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.04, 8, 28), holoGlow)
      orbit.rotation.x = Math.PI * 0.42
      orbit.position.set(0, 1.45, 0)
      g.add(orbit)
      break
    }
    case 'lab_bench': {
      // Meja laboratorium bersih dengan tabung reaksi & mikroskop
      addCartoonBox(g, 2.4, 0.14, 1.05, 1, 0.03, solidMat('#f1f5f9', 0.32), 0, 0.86, 0)
      addCartoonBox(g, 0.16, 0.82, 0.9, 1, 0.03, solidMat('#475569', 0.5, 0.4), -1.04, 0.41, 0)
      addCartoonBox(g, 0.16, 0.82, 0.9, 1, 0.03, solidMat('#475569', 0.5, 0.4), 1.04, 0.41, 0)
      // Labu Erlenmeyer / botol reagen berwarna
      for (const [fx, col] of [[-0.65, '#1abc9c'], [-0.35, '#3498db'], [-0.08, '#f1c40f']] as const) {
        const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.34, 10), solidMat(col, 0.2, 0.1))
        flask.position.set(fx, 1.1, 0)
        flask.castShadow = true
        g.add(flask)
      }
      // Mikroskop sederhana di sisi kanan
      addCartoonBox(g, 0.36, 0.08, 0.36, 1, 0.02, solidMat('#1e293b', 0.4, 0.5), 0.65, 0.97, 0)
      addCartoonBox(g, 0.1, 0.44, 0.1, 1, 0.02, solidMat('#cbd5e1', 0.35, 0.5), 0.72, 1.2, -0.06)
      addCartoonBox(g, 0.12, 0.28, 0.12, 1, 0.02, solidMat('#334155', 0.35, 0.5), 0.62, 1.36, 0.04)
      break
    }
    case 'privacy_screen': {
      // Sekat lipat rumah sakit / klinik
      const frame = solidMat('#94a3b8', 0.4, 0.5)
      const panel = solidMat(prop.color ?? '#e0f2fe', 0.82)
      for (const px of [-0.72, 0, 0.72]) {
        addCartoonBox(g, 0.66, 1.72, 0.08, 1, 0.02, panel, px, 0.94, 0)
        addCartoonBox(g, 0.08, 1.84, 0.1, 1, 0.02, frame, px - 0.34, 0.92, 0)
      }
      addCartoonBox(g, 0.08, 1.84, 0.1, 1, 0.02, frame, 1.06, 0.92, 0)
      break
    }
    case 'display_pedestal': {
      // Etalase pedestal kaca dengan artefak emas (museum, galeri, toko suvenir)
      addCartoonBox(g, 1.25, 0.95, 1.25, 1, 0.05, solidMat('#f5efe2', 0.55), 0, 0.48, 0)
      addCartoonBox(g, 1.32, 0.1, 1.32, 1, 0.02, solidMat('#8d6e3f', 0.62), 0, 0.98, 0)
      const artifact = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        solidMat(prop.color ?? '#d4af37', 0.22, 0.82),
      )
      artifact.position.set(0, 1.48, 0)
      artifact.castShadow = true
      g.add(artifact)
      const glassCase = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.95, 1.05),
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.26,
          roughness: 0.1,
          metalness: 0.1,
        }),
      )
      glassCase.position.set(0, 1.5, 0)
      g.add(glassCase)
      break
    }
    case 'chalkboard': {
      // Papan tulis kelas / ruang rapat
      addCartoonBox(g, 4.6, 1.85, 0.14, 1, 0.03, darkWood, 0, 2.25, 0)
      addCartoonBox(g, 4.3, 1.55, 0.08, 1, 0.02, solidMat(prop.color ?? '#1e463a', 0.85), 0, 2.25, 0.07, false, false)
      addCartoonBox(g, 4.3, 0.1, 0.26, 1, 0.02, wood, 0, 1.38, 0.14)
      // Garis tulisan kapur sederhana
      for (const [cy, cw] of [[2.65, 2.6], [2.32, 3.2], [1.98, 1.8]] as const) {
        addCartoonBox(g, cw, 0.06, 0.03, 1, 0.01, solidMat('#f1f5f9', 0.9), -0.3, cy, 0.12, false, false)
      }
      break
    }
    case 'lumber_stack': {
      // Tumpukan papan kayu untuk bengkel kayu, gudang & proyek konstruksi
      const plankA = solidMat(prop.color ?? '#c58f52', 0.78)
      const plankB = solidMat('#a9743c', 0.8)
      addCartoonBox(g, 0.22, 0.18, 1.1, 1, 0.02, darkWood, -0.95, 0.09, 0)
      addCartoonBox(g, 0.22, 0.18, 1.1, 1, 0.02, darkWood, 0.95, 0.09, 0)
      for (let row = 0; row < 4; row++) {
        const y = 0.26 + row * 0.19
        const offsetX = row % 2 === 0 ? 0 : 0.08
        for (const pz of [-0.34, 0, 0.34]) {
          addCartoonBox(g, 2.6, 0.14, 0.28, 1, 0.02, row % 2 === 0 ? plankA : plankB, offsetX, y, pz)
        }
      }
      break
    }
  }
}

/**
 * Register a world-space AABB/circle collider matching a prop's visual footprint
 * (accounting for scale and quarter-turn rotation). Flat floor decals & ceiling
 * lamps are intentionally non-solid so characters can walk across them.
 */
function addPropCollider(obstacles: WorldObstacles, prop: InteriorPropDef): void {
  const s = prop.scale ?? 1
  const rotY = prop.rotY ?? 0
  const cos = Math.abs(Math.cos(rotY))
  const sin = Math.abs(Math.sin(rotY))

  const pushBox = (w: number, d: number, cx = 0, cz = 0) => {
    const sw = w * s
    const sd = d * s
    // Axis-aligned bounding extent for arbitrary Y rotation
    const hw = (sw * cos + sd * sin) * 0.5
    const hd = (sw * sin + sd * cos) * 0.5
    const rx = (cx * Math.cos(rotY) + cz * Math.sin(rotY)) * s
    const rz = (-cx * Math.sin(rotY) + cz * Math.cos(rotY)) * s
    obstacles.boxes.push([
      prop.x + rx - hw,
      prop.z + rz - hd,
      prop.x + rx + hw,
      prop.z + rz + hd,
    ])
  }

  switch (prop.kind) {
    // Non-solid floor/ceiling accents
    case 'rug':
    case 'bamboo_mat':
    case 'lamp':
      return
    // Circular props
    case 'plant_pot':
      obstacles.circles.push([prop.x, prop.z, 0.38 * s])
      return
    case 'egg_basket':
      obstacles.circles.push([prop.x, prop.z, 0.38 * s])
      return
    case 'waterer':
      obstacles.circles.push([prop.x, prop.z, 0.48 * s])
      return
    case 'barrel':
      pushBox(1.55, 0.85)
      return
    // Rectangular furniture & equipment
    case 'table':
      pushBox(1.82, 1.16)
      return
    case 'low_table':
      // Only the table core is solid; seat cushions stay walkable around it
      pushBox(2.2, 1.3)
      return
    case 'sofa':
      pushBox(2.44, 0.96)
      return
    case 'bed':
      pushBox(2.22, 1.54)
      return
    case 'bookshelf':
      pushBox(1.72, 0.52)
      return
    case 'desk':
    case 'workbench':
      pushBox(2.02, 0.96)
      return
    case 'crate':
      pushBox(1.04, 0.92)
      return
    case 'sacks':
      pushBox(1.64, 0.78)
      return
    case 'hay_pile':
      pushBox(1.48, 0.94)
      return
    case 'trough':
      pushBox(2.4, 0.84)
      return
    case 'nest':
      pushBox(1.16, 0.96)
      return
    case 'perch':
      pushBox(2.12, 0.42)
      return
    case 'planter_rack':
      pushBox(2.12, 1.06)
      return
    case 'mill_machine':
      pushBox(2.35, 1.65)
      return
    case 'market_counter':
      pushBox(3.62, 1.12)
      return
    case 'pump_panel':
      pushBox(2.02, 0.8)
      return
    case 'pipe':
      obstacles.circles.push([prop.x, prop.z, 0.82 * s])
      return
    case 'chair':
      pushBox(0.58, 0.58)
      return
    case 'stove':
      pushBox(2.22, 1.04)
      return
    case 'wardrobe':
      pushBox(1.92, 0.78)
      return
    case 'stall_rail':
      pushBox(3.62, 0.24)
      return
    case 'hive_rack':
      pushBox(2.22, 0.88)
      return
    case 'tool_rack':
      pushBox(1.92, 0.58)
      return
    case 'shelf_rack':
      pushBox(2.36, 0.8)
      return
    case 'holo_console':
      pushBox(2.62, 1.62)
      return
    case 'lab_bench':
      pushBox(2.42, 1.06)
      return
    case 'privacy_screen':
      pushBox(2.2, 0.2)
      return
    case 'display_pedestal':
      pushBox(1.32, 1.32)
      return
    case 'chalkboard':
      pushBox(4.62, 0.28)
      return
    case 'lumber_stack':
      pushBox(2.62, 1.12)
      return
  }
}

export function buildInteriorRoom(def: BuildingInteriorDef): BuiltInterior {
  const group = new THREE.Group()
  group.name = `Interior_${def.id}`

  const hw = def.width * 0.5
  const hd = def.depth * 0.5
  const wallThick = 0.28
  const wallMat = solidMat(def.wallColor, 0.8)
  const floorMat = solidMat(def.floorColor, 0.76)
  const trimMat = solidMat(def.trimColor, 0.68)

  // Warm grounded floor
  addCartoonBox(group, def.width, 0.22, def.depth, 1, 0.04, floorMat, 0, -0.11, 0, false, true)
  // Back wall (-Z) and side walls (-X, +X) — front (+Z) stays cutaway-open for clear camera view!
  addCartoonBox(group, def.width + wallThick, def.height, wallThick, 1, 0.04, wallMat, 0, def.height * 0.5, -hd)
  addCartoonBox(group, wallThick, def.height, def.depth, 1, 0.04, wallMat, -hw, def.height * 0.5, 0)
  addCartoonBox(group, wallThick, def.height, def.depth, 1, 0.04, wallMat, hw, def.height * 0.5, 0)

  // Baseboard & crown trim
  addCartoonBox(group, def.width + 0.1, 0.2, wallThick + 0.08, 1, 0.02, trimMat, 0, 0.1, -hd)
  addCartoonBox(group, wallThick + 0.08, 0.2, def.depth, 1, 0.02, trimMat, -hw, 0.1, 0)
  addCartoonBox(group, wallThick + 0.08, 0.2, def.depth, 1, 0.02, trimMat, hw, 0.1, 0)

  // Decorative bright window(s) on the back wall (2 windows for spacious rooms)
  const glass = new THREE.MeshStandardMaterial({ color: '#b8e8ff', emissive: '#85d3ff', emissiveIntensity: 0.32, roughness: 0.18 })
  const winXs = def.width >= 12 ? [-def.width * 0.26, def.width * 0.26] : [0]
  for (const wx of winXs) {
    addCartoonBox(group, 2.1, 1.35, 0.1, 1, 0.02, trimMat, wx, def.height * 0.58, -hd + 0.16, false, false)
    addCartoonBox(group, 1.82, 1.08, 0.08, 1, 0.02, glass, wx, def.height * 0.58, -hd + 0.2, false, false)
  }

  // Subtle floor mat marking the exit doorway at front (+Z)
  addCartoonBox(group, 2.2, 0.05, 1.05, 1, 0.02, solidMat(def.accentColor, 0.8), 0, 0.025, hd - 0.6, false, true)

  // Warm cozy interior light (scaled to room size)
  const lightRange = Math.max(def.width, def.depth) * 2.4
  if (def.width >= 12) {
    for (const lx of [-def.width * 0.24, def.width * 0.24]) {
      const light = new THREE.PointLight('#ffe8be', 14, lightRange)
      light.position.set(lx, def.height - 0.75, 0.4)
      group.add(light)
    }
  } else {
    const light = new THREE.PointLight('#ffe8be', 12, lightRange)
    light.position.set(0, def.height - 0.65, 0.2)
    group.add(light)
  }

  const obstacles: WorldObstacles = {
    boxes: [
      [-hw - 0.5, -hd - 0.5, hw + 0.5, -hd + 0.45], // back wall
      [-hw - 0.5, -hd, -hw + 0.45, hd + 0.5],       // left wall
      [hw - 0.45, -hd, hw + 0.5, hd + 0.5],         // right wall
      [-hw - 0.5, hd + 0.15, hw + 0.5, hd + 0.7],   // front invisible safety rail
    ],
    circles: [],
  }

  const interactables: InteriorInteractable[] = []
  def.props.forEach((prop, idx) => {
    addProp(group, prop, def.accentColor)
    addPropCollider(obstacles, prop)
    const s = prop.scale ?? 1
    if (prop.kind === 'chair') {
      interactables.push({
        id: `${def.id}_chair_${idx}`,
        kind: 'seat',
        label: 'Kursi',
        x: prop.x,
        z: prop.z,
        y: 0.44 * s,
        rotY: prop.rotY ?? 0,
        radius: 1.9,
      })
    } else if (prop.kind === 'sofa') {
      interactables.push({
        id: `${def.id}_sofa_${idx}`,
        kind: 'seat',
        label: 'Sofa',
        x: prop.x,
        z: prop.z,
        y: 0.4 * s,
        rotY: prop.rotY ?? 0,
        radius: 2.4,
      })
    } else if (prop.kind === 'bed') {
      interactables.push({
        id: `${def.id}_bed_${idx}`,
        kind: 'bed',
        label: 'Tempat Tidur',
        x: prop.x,
        z: prop.z,
        y: 0.72 * s,
        rotY: prop.rotY ?? 0,
        radius: 2.5,
      })
    }
  })

  // Interior NPCs & animals
  const actors: ActorBody[] = []
  const animEntries: Array<{ obj: THREE.Object3D; grazing?: boolean }> = []
  for (const a of def.actors) {
    const obj = a.kind === 'npc' ? createRosterCharacter(a.id) : buildAnimal(a.id)
    obj.position.set(a.x, 0, a.z)
    obj.rotation.y = a.rotY
    if (a.kind === 'npc' && a.pose) {
      (obj.userData.playAction as ((p: string) => boolean) | undefined)?.(a.pose)
    }
    group.add(obj)
    const radius = a.kind === 'npc' ? 0.45 : a.id === 'cow' ? 0.85 : 0.36
    // Ensure spawn position is never overlapping a prop collider
    resolveWorldCollision(obj.position, radius, obstacles)
    animEntries.push({ obj, grazing: a.grazing })
    actors.push({
      object: obj,
      kind: a.kind,
      radius,
      mass: a.kind === 'npc' ? 1.2 : a.id === 'cow' ? 3.2 : 0.6,
      canHop: a.id !== 'cow',
      baseY: 0,
    })
  }

  return {
    def,
    group,
    obstacles,
    actors,
    interactables,
    spawnPos: [0, hd - 1.15],
    update: (delta: number) => {
      for (const entry of animEntries) {
        const anim = entry.obj.userData.animation as { update?: (d: number, m?: boolean, g?: boolean) => void } | undefined
        anim?.update?.(delta, false, entry.grazing)
      }
    },
  }
}
