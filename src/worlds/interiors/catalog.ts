import type { WorldZoneId } from '../zones/types'
import type { CartoonPose } from '../../assets/humanoid'

export type InteriorPropKind =
  | 'rug'
  | 'table'
  | 'bed'
  | 'sofa'
  | 'bookshelf'
  | 'desk'
  | 'crate'
  | 'sacks'
  | 'hay_pile'
  | 'trough'
  | 'nest'
  | 'perch'
  | 'planter_rack'
  | 'mill_machine'
  | 'market_counter'
  | 'pump_panel'
  | 'pipe'
  | 'bamboo_mat'
  | 'workbench'
  | 'lamp'

export interface InteriorPropDef {
  kind: InteriorPropKind
  x: number
  z: number
  rotY?: number
  color?: string
  scale?: number
}

export interface InteriorActorDef {
  kind: 'npc' | 'animal'
  id: string
  x: number
  z: number
  rotY: number
  pose?: CartoonPose
  grazing?: boolean
}

export interface BuildingInteriorDef {
  id: string
  label: string
  zoneId: WorldZoneId
  /** World-space doorway position [x, z] where the player can enter */
  doorPos: [number, number]
  /** World-space position [x, z] where the player returns when exiting */
  exitPos: [number, number]
  /** Trigger distance from doorPos */
  doorRadius: number
  /** Room dimensions */
  width: number
  depth: number
  height: number
  wallColor: string
  floorColor: string
  trimColor: string
  accentColor: string
  props: InteriorPropDef[]
  actors: InteriorActorDef[]
}

/**
 * 9 enterable buildings spanning all 6 maps (Peternakan Utama + 5 satellite zones).
 * Each has tailored decor props, lighting palette, NPCs, and animals.
 */
export const BUILDING_INTERIORS: BuildingInteriorDef[] = [
  // --- PETERNAKAN UTAMA (farmstead) ---
  {
    id: 'farmhouse',
    label: 'Rumah Petani',
    zoneId: 'farmstead',
    doorPos: [-19.2, 6.0],
    exitPos: [-17.4, 6.0],
    doorRadius: 3.4,
    width: 9.0,
    depth: 7.4,
    height: 3.8,
    wallColor: '#f5ebd6',
    floorColor: '#a67449',
    trimColor: '#6f4828',
    accentColor: '#c0392b',
    props: [
      { kind: 'rug', x: 0, z: 0.4, color: '#c0392b', scale: 1.2 },
      { kind: 'sofa', x: -1.6, z: -2.0, rotY: 0, color: '#3b6e8c' },
      { kind: 'table', x: 0.2, z: -0.2, color: '#8f5d32' },
      { kind: 'bed', x: 2.8, z: -2.1, rotY: -Math.PI / 2, color: '#2e86c1' },
      { kind: 'bookshelf', x: -3.7, z: -1.8, rotY: Math.PI / 2 },
      { kind: 'desk', x: 3.1, z: 1.3, rotY: -Math.PI / 2 },
      { kind: 'lamp', x: 0, z: -0.4 },
    ],
    actors: [
      { kind: 'npc', id: 'villager', x: -1.2, z: -0.2, rotY: 1.1, pose: 'greet' },
      { kind: 'animal', id: 'cat', x: 2.0, z: 0.8, rotY: -0.6 },
    ],
  },
  {
    id: 'barn',
    label: 'Lumbung Utama',
    zoneId: 'farmstead',
    doorPos: [-8.0, -9.0],
    exitPos: [-6.4, -9.0],
    doorRadius: 3.6,
    width: 10.6,
    depth: 8.6,
    height: 4.5,
    wallColor: '#a9382b',
    floorColor: '#9c7848',
    trimColor: '#f2ece0',
    accentColor: '#e6b84c',
    props: [
      { kind: 'hay_pile', x: -3.4, z: -2.6, scale: 1.1 },
      { kind: 'hay_pile', x: -2.2, z: -2.9, scale: 0.9 },
      { kind: 'trough', x: 2.2, z: -2.8 },
      { kind: 'crate', x: -3.9, z: 1.4 },
      { kind: 'sacks', x: -2.9, z: 1.8 },
      { kind: 'workbench', x: 3.8, z: 1.6, rotY: -Math.PI / 2 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'farmer', x: -0.8, z: 0.4, rotY: 0.5, pose: 'working' },
      { kind: 'animal', id: 'cow', x: 2.4, z: -1.2, rotY: -0.4, grazing: true },
      { kind: 'animal', id: 'cow', x: 0.4, z: -2.0, rotY: 0.3, grazing: true },
      { kind: 'animal', id: 'chick', x: -1.8, z: 0.9, rotY: 1.2 },
    ],
  },
  {
    id: 'coop',
    label: 'Kandang Ayam',
    zoneId: 'farmstead',
    doorPos: [-11.8, 10.0],
    exitPos: [-10.2, 10.0],
    doorRadius: 3.0,
    width: 6.8,
    depth: 5.8,
    height: 3.2,
    wallColor: '#d9a466',
    floorColor: '#b58d52',
    trimColor: '#7a4b26',
    accentColor: '#f1c40f',
    props: [
      { kind: 'nest', x: -2.2, z: -1.8 },
      { kind: 'nest', x: -0.6, z: -1.8 },
      { kind: 'nest', x: 1.0, z: -1.8 },
      { kind: 'perch', x: 2.3, z: -0.6, rotY: Math.PI / 2 },
      { kind: 'trough', x: -1.6, z: 1.2, scale: 0.72 },
      { kind: 'hay_pile', x: 2.0, z: 1.5, scale: 0.65 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'animal', id: 'rooster', x: 1.2, z: -0.4, rotY: -0.8 },
      { kind: 'animal', id: 'chicken', x: -1.4, z: -0.5, rotY: 0.6, grazing: true },
      { kind: 'animal', id: 'chicken', x: 0.1, z: -0.6, rotY: -0.2, grazing: true },
      { kind: 'animal', id: 'chick', x: -0.4, z: 0.8, rotY: 1.4 },
      { kind: 'animal', id: 'chick', x: 0.6, z: 0.9, rotY: -1.1 },
    ],
  },

  // --- SAWAH TERASERING (terraces: center [0, -78]) ---
  {
    id: 'gubuk',
    label: 'Saung Sawah',
    zoneId: 'terraces',
    doorPos: [-10.0, -82.0],
    exitPos: [-8.2, -80.2],
    doorRadius: 3.6,
    width: 7.2,
    depth: 6.2,
    height: 3.5,
    wallColor: '#e2c58a',
    floorColor: '#c9a459',
    trimColor: '#7a5228',
    accentColor: '#27ae60',
    props: [
      { kind: 'bamboo_mat', x: 0, z: -0.2, scale: 1.15 },
      { kind: 'table', x: 0, z: -0.4, color: '#9c6b3d', scale: 0.82 },
      { kind: 'sacks', x: -2.4, z: -1.9 },
      { kind: 'crate', x: 2.3, z: -1.7 },
      { kind: 'lamp', x: 0, z: -0.3 },
    ],
    actors: [
      { kind: 'npc', id: 'rice_farmer', x: -1.0, z: -0.2, rotY: 0.9, pose: 'laugh' },
      { kind: 'animal', id: 'cat', x: 1.8, z: 0.4, rotY: -0.9 },
    ],
  },

  // --- KEBUN SAYUR & BUAH (orchard: center [72, -32]) ---
  {
    id: 'greenhouse',
    label: 'Rumah Kaca',
    zoneId: 'orchard',
    doorPos: [78.0, -33.6],
    exitPos: [78.0, -31.8],
    doorRadius: 3.8,
    width: 9.4,
    depth: 7.2,
    height: 3.9,
    wallColor: '#d9f2fc',
    floorColor: '#98a898',
    trimColor: '#eef4f7',
    accentColor: '#2ecc71',
    props: [
      { kind: 'planter_rack', x: -2.8, z: -1.8 },
      { kind: 'planter_rack', x: 0, z: -1.8 },
      { kind: 'planter_rack', x: 2.8, z: -1.8 },
      { kind: 'workbench', x: -3.2, z: 1.4, rotY: Math.PI / 2 },
      { kind: 'crate', x: 2.8, z: 1.6 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'gardener', x: 0.2, z: -0.2, rotY: 0.2, pose: 'working' },
      { kind: 'animal', id: 'rabbit', x: 1.8, z: 0.8, rotY: -1.1 },
    ],
  },
  {
    id: 'garden_shed',
    label: 'Gudang Kebun',
    zoneId: 'orchard',
    doorPos: [63.5, -36.2],
    exitPos: [63.5, -34.6],
    doorRadius: 3.4,
    width: 6.8,
    depth: 5.8,
    height: 3.3,
    wallColor: '#d7a872',
    floorColor: '#8d643e',
    trimColor: '#f2ece0',
    accentColor: '#f39c12',
    props: [
      { kind: 'workbench', x: -1.6, z: -1.9 },
      { kind: 'crate', x: 2.1, z: -1.6 },
      { kind: 'sacks', x: 1.8, z: 0.6 },
      { kind: 'bookshelf', x: -2.7, z: 0.6, rotY: Math.PI / 2 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'beekeeper', x: 0.2, z: -0.4, rotY: 0.4, pose: 'explain' },
    ],
  },

  // --- GUDANG & PENGGILINGAN (mill: center [-72, -32]) ---
  {
    id: 'mill_barn',
    label: 'Gudang Penggilingan',
    zoneId: 'mill',
    doorPos: [-77.5, -32.2],
    exitPos: [-77.5, -30.4],
    doorRadius: 3.8,
    width: 9.8,
    depth: 7.8,
    height: 4.3,
    wallColor: '#c4493b',
    floorColor: '#9e825a',
    trimColor: '#f5efe6',
    accentColor: '#3498db',
    props: [
      { kind: 'mill_machine', x: -1.8, z: -1.8 },
      { kind: 'sacks', x: 2.6, z: -2.0 },
      { kind: 'sacks', x: 2.8, z: -0.5 },
      { kind: 'crate', x: -3.6, z: 1.4 },
      { kind: 'workbench', x: 3.2, z: 1.4, rotY: -Math.PI / 2 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'miller', x: -0.2, z: -0.2, rotY: -0.4, pose: 'working' },
      { kind: 'animal', id: 'cat', x: 1.8, z: 1.0, rotY: 0.8 },
    ],
  },

  // --- PASAR TANI (market: center [72, 34]) ---
  {
    id: 'market_hall',
    label: 'Kios Utama Pasar',
    zoneId: 'market',
    doorPos: [72.5, 28.0],
    exitPos: [72.5, 30.2],
    doorRadius: 3.8,
    width: 9.2,
    depth: 6.8,
    height: 3.8,
    wallColor: '#f0e2c8',
    floorColor: '#b9a68b',
    trimColor: '#8d5e31',
    accentColor: '#e74c3c',
    props: [
      { kind: 'market_counter', x: 0, z: -1.4, color: '#e74c3c' },
      { kind: 'market_counter', x: -3.1, z: -0.6, rotY: Math.PI / 2, color: '#2ecc71' },
      { kind: 'crate', x: 3.2, z: -1.4 },
      { kind: 'sacks', x: 3.0, z: 0.8 },
      { kind: 'rug', x: 0, z: 0.9, color: '#27ae60', scale: 0.95 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: -0.4, z: -2.2, rotY: 0.1, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: 0.6, z: 0.2, rotY: -2.6, pose: 'greet' },
    ],
  },

  // --- AREA IRIGASI & SUNGAI (irrigation: center [-72, 34]) ---
  {
    id: 'pump_house',
    label: 'Rumah Pompa',
    zoneId: 'irrigation',
    doorPos: [-66.5, 29.5],
    exitPos: [-66.5, 31.2],
    doorRadius: 3.5,
    width: 7.4,
    depth: 6.2,
    height: 3.6,
    wallColor: '#f2e8d2',
    floorColor: '#8e98a2',
    trimColor: '#3498db',
    accentColor: '#d35400',
    props: [
      { kind: 'pump_panel', x: -1.8, z: -2.0 },
      { kind: 'pipe', x: 1.8, z: -1.8 },
      { kind: 'desk', x: 2.2, z: 0.8, rotY: -Math.PI / 2 },
      { kind: 'crate', x: -2.8, z: 1.2 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'engineer', x: 0.0, z: -0.4, rotY: -0.6, pose: 'explain' },
    ],
  },
]

const INTERIOR_MAP = new Map(BUILDING_INTERIORS.map((item) => [item.id, item]))

export function getInteriorDef(id: string): BuildingInteriorDef | undefined {
  return INTERIOR_MAP.get(id)
}

export function findNearestDoor(
  zoneId: WorldZoneId,
  playerX: number,
  playerZ: number,
): BuildingInteriorDef | null {
  let best: BuildingInteriorDef | null = null
  let bestDist = Infinity
  for (const def of BUILDING_INTERIORS) {
    if (def.zoneId !== zoneId) continue
    const dist = Math.hypot(playerX - def.doorPos[0], playerZ - def.doorPos[1])
    if (dist <= def.doorRadius && dist < bestDist) {
      best = def
      bestDist = dist
    }
  }
  return best
}
