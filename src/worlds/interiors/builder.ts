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
import type { ActorBody, WorldObstacles } from '../../engine/systems/CollisionSystem'
import { createRosterCharacter } from '../characters/roster'
import type { BuildingInteriorDef, InteriorPropDef } from './catalog'

export interface BuiltInterior {
  def: BuildingInteriorDef
  group: THREE.Group
  obstacles: WorldObstacles
  actors: ActorBody[]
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
      addCartoonBox(g, 0.08, 0.75, 0.08, 1, 0.02, darkWood, 0, 3.3, 0, false, false)
      addCartoonBox(g, 0.42, 0.34, 0.42, 2, 0.14, glow, 0, 2.88, 0, false, false)
      break
    }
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

  // Decorative bright window on the back wall
  const glass = new THREE.MeshStandardMaterial({ color: '#b8e8ff', emissive: '#85d3ff', emissiveIntensity: 0.32, roughness: 0.18 })
  addCartoonBox(group, 1.9, 1.25, 0.1, 1, 0.02, trimMat, 0, def.height * 0.58, -hd + 0.16, false, false)
  addCartoonBox(group, 1.62, 0.98, 0.08, 1, 0.02, glass, 0, def.height * 0.58, -hd + 0.2, false, false)

  // Subtle floor mat marking the exit doorway at front (+Z)
  addCartoonBox(group, 1.8, 0.05, 0.95, 1, 0.02, solidMat(def.accentColor, 0.8), 0, 0.025, hd - 0.55, false, true)

  // Warm cozy interior light
  const light = new THREE.PointLight('#ffe8be', 12, Math.max(def.width, def.depth) * 2.2)
  light.position.set(0, def.height - 0.65, 0.2)
  group.add(light)

  for (const prop of def.props) {
    addProp(group, prop, def.accentColor)
  }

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
    animEntries.push({ obj, grazing: a.grazing })
    actors.push({
      object: obj,
      kind: a.kind,
      radius: a.kind === 'npc' ? 0.45 : a.id === 'cow' ? 0.85 : 0.36,
      mass: a.kind === 'npc' ? 1.2 : a.id === 'cow' ? 3.2 : 0.6,
      canHop: a.id !== 'cow',
      baseY: 0,
    })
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

  return {
    def,
    group,
    obstacles,
    actors,
    spawnPos: [0, hd - 1.15],
    update: (delta: number) => {
      for (const entry of animEntries) {
        const anim = entry.obj.userData.animation as { update?: (d: number, m?: boolean, g?: boolean) => void } | undefined
        anim?.update?.(delta, false, entry.grazing)
      }
    },
  }
}
