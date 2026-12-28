import type { WorldZoneId } from '../zones/types'
import { CITY_BUILDINGS } from '../zones/city'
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

  // --- SAWAH TERASERING (terraces: center [-72, -52]) ---
  {
    id: 'gubuk',
    label: 'Saung Sawah',
    zoneId: 'terraces',
    doorPos: [-82.0, -56.2],
    exitPos: [-82.0, -54.5],
    doorRadius: 3.8,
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

  // --- KEBUN SAYUR & BUAH (orchard: center [72, 0]) ---
  {
    id: 'greenhouse',
    label: 'Rumah Kaca',
    zoneId: 'orchard',
    doorPos: [78.0, -1.6],
    exitPos: [78.0, 0.2],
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
    doorPos: [63.5, -4.2],
    exitPos: [63.5, -2.6],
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

  // --- GUDANG & PENGGILINGAN (mill: center [0, -76]) ---
  {
    id: 'mill_barn',
    label: 'Gudang Penggilingan',
    zoneId: 'mill',
    doorPos: [-5.5, -76.2],
    exitPos: [-5.5, -74.4],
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

  // --- PASAR TANI (market: center [72, 62]) ---
  {
    id: 'market_hall',
    label: 'Kios Utama Pasar',
    zoneId: 'market',
    doorPos: [72.5, 56.0],
    exitPos: [72.5, 58.2],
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

  // --- AREA IRIGASI & SUNGAI (irrigation: center [-72, 48]) ---
  {
    id: 'pump_house',
    label: 'Rumah Pompa',
    zoneId: 'irrigation',
    doorPos: [-66.5, 43.5],
    exitPos: [-66.5, 45.2],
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

// Automatically generate all 14 enterable City interiors anchored to CITY_BUILDINGS so door coords always match
const CITY_CENTER: [number, number] = [180, 0]
const CITY_INTERIOR_TEMPLATES: Record<string, Omit<BuildingInteriorDef, 'id' | 'label' | 'zoneId' | 'doorPos' | 'exitPos' | 'doorRadius'>> = {
  space_center: {
    width: 11.4, depth: 8.6, height: 4.4, wallColor: '#e2eaf2', floorColor: '#334155', trimColor: '#1e293b', accentColor: '#e74c3c',
    props: [
      { kind: 'pump_panel', x: -3.2, z: -2.6 }, { kind: 'pump_panel', x: 0, z: -2.6 }, { kind: 'desk', x: 3.4, z: -2.2, rotY: -Math.PI / 2 },
      { kind: 'desk', x: -2.8, z: 1.2 }, { kind: 'desk', x: 2.8, z: 1.2 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'engineer', x: -0.6, z: -0.6, rotY: 0.2, pose: 'explain' }, { kind: 'npc', id: 'buyer', x: 1.8, z: 0.4, rotY: -0.8, pose: 'greet' }],
  },
  lab: {
    width: 10.2, depth: 8.0, height: 4.0, wallColor: '#eaf6fb', floorColor: '#cbd5e1', trimColor: '#3b6e8c', accentColor: '#1abc9c',
    props: [
      { kind: 'workbench', x: -2.8, z: -2.2 }, { kind: 'workbench', x: 2.8, z: -2.2 }, { kind: 'pump_panel', x: 0, z: -2.6 },
      { kind: 'bookshelf', x: -4.2, z: 0.8, rotY: Math.PI / 2 }, { kind: 'desk', x: 2.6, z: 1.4, rotY: -Math.PI / 2 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'engineer', x: -0.4, z: -0.4, rotY: 0.4, pose: 'working' }],
  },
  hospital: {
    width: 10.8, depth: 8.2, height: 4.1, wallColor: '#f8fbfd', floorColor: '#d9e6ee', trimColor: '#64748b', accentColor: '#e53935',
    props: [
      { kind: 'bed', x: -3.2, z: -2.1, rotY: 0, color: '#63b3ed' }, { kind: 'bed', x: 3.2, z: -2.1, rotY: 0, color: '#63b3ed' },
      { kind: 'desk', x: 0, z: -2.2 }, { kind: 'sofa', x: -2.8, z: 1.6, rotY: Math.PI / 2, color: '#2ecc71' }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'villager', x: 0.2, z: -0.4, rotY: 0.1, pose: 'greet' }],
  },
  office: {
    width: 10.4, depth: 8.0, height: 4.2, wallColor: '#e2e8f0', floorColor: '#94a3b8', trimColor: '#334155', accentColor: '#2563eb',
    props: [
      { kind: 'desk', x: -2.8, z: -1.8 }, { kind: 'desk', x: 2.8, z: -1.8 }, { kind: 'table', x: 0, z: 0.6, color: '#475569' },
      { kind: 'bookshelf', x: -4.2, z: -0.6, rotY: Math.PI / 2 }, { kind: 'sofa', x: 3.2, z: 1.6, rotY: -Math.PI / 2, color: '#2563eb' }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'buyer', x: -0.6, z: -0.2, rotY: 0.4, pose: 'explain' }],
  },
  museum: {
    width: 11.0, depth: 8.4, height: 4.4, wallColor: '#f5efe2', floorColor: '#d6cbb5', trimColor: '#8d6e3f', accentColor: '#d4af37',
    props: [
      { kind: 'rug', x: 0, z: 0.2, color: '#8e2424', scale: 1.25 }, { kind: 'bookshelf', x: -4.2, z: -1.8, rotY: Math.PI / 2 },
      { kind: 'bookshelf', x: 4.2, z: -1.8, rotY: -Math.PI / 2 }, { kind: 'market_counter', x: 0, z: -2.2, color: '#d4af37' }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'vendor', x: 0.4, z: -0.6, rotY: -0.3, pose: 'explain' }],
  },
  school: {
    width: 10.8, depth: 8.0, height: 4.0, wallColor: '#fef3d8', floorColor: '#b89468', trimColor: '#7a4b26', accentColor: '#2980b9',
    props: [
      { kind: 'desk', x: 0, z: -2.3 }, { kind: 'desk', x: -2.6, z: 0.2 }, { kind: 'desk', x: 2.6, z: 0.2 },
      { kind: 'desk', x: -2.6, z: 2.0 }, { kind: 'desk', x: 2.6, z: 2.0 }, { kind: 'bookshelf', x: -4.4, z: -1.6, rotY: Math.PI / 2 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'villager', x: 0, z: -1.1, rotY: 0.1, pose: 'explain' }],
  },
  souvenir: {
    width: 8.4, depth: 6.8, height: 3.6, wallColor: '#fce4ec', floorColor: '#c9a67d', trimColor: '#ad1457', accentColor: '#f1c40f',
    props: [
      { kind: 'market_counter', x: 0, z: -1.5, color: '#e91e63' }, { kind: 'bookshelf', x: -3.1, z: -0.6, rotY: Math.PI / 2 },
      { kind: 'crate', x: 2.8, z: -1.2 }, { kind: 'rug', x: 0, z: 0.8, color: '#f1c40f', scale: 0.9 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'vendor', x: -0.2, z: -2.2, rotY: 0.2, pose: 'greet' }],
  },
  artisan: {
    width: 8.8, depth: 7.0, height: 3.6, wallColor: '#f7e5c6', floorColor: '#a67a50', trimColor: '#6f4321', accentColor: '#e67e22',
    props: [
      { kind: 'workbench', x: -2.2, z: -1.8 }, { kind: 'bookshelf', x: 3.2, z: -1.2, rotY: -Math.PI / 2 },
      { kind: 'crate', x: 2.6, z: 1.0 }, { kind: 'sacks', x: -2.8, z: 1.0 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'gardener', x: -0.4, z: -0.4, rotY: 0.4, pose: 'working' }],
  },
  cafe: {
    width: 8.8, depth: 7.0, height: 3.6, wallColor: '#f5e6d3', floorColor: '#8d623b', trimColor: '#4e342e', accentColor: '#27ae60',
    props: [
      { kind: 'market_counter', x: 0, z: -1.8, color: '#6d4c41' }, { kind: 'table', x: -2.4, z: 0.9, color: '#a97343', scale: 0.85 },
      { kind: 'table', x: 2.4, z: 0.9, color: '#a97343', scale: 0.85 }, { kind: 'sofa', x: 2.8, z: 2.1, rotY: Math.PI, color: '#27ae60' }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'vendor', x: -0.2, z: -2.4, rotY: 0.1, pose: 'greet' }, { kind: 'animal', id: 'cat', x: -2.8, z: 2.0, rotY: 0.6 }],
  },
  carpentry: {
    width: 9.2, depth: 7.2, height: 3.8, wallColor: '#d9a773', floorColor: '#9c7246', trimColor: '#5d3a1f', accentColor: '#f39c12',
    props: [
      { kind: 'workbench', x: -2.2, z: -1.8 }, { kind: 'workbench', x: 2.2, z: -1.8 }, { kind: 'crate', x: -3.4, z: 1.2 },
      { kind: 'sacks', x: 3.0, z: 1.1 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'miller', x: 0, z: -0.2, rotY: 0.4, pose: 'working' }],
  },
  factory: {
    width: 11.4, depth: 8.6, height: 4.5, wallColor: '#94a3b8', floorColor: '#64748b', trimColor: '#334155', accentColor: '#f97316',
    props: [
      { kind: 'mill_machine', x: -3.2, z: -2.0 }, { kind: 'mill_machine', x: 0.8, z: -2.0 }, { kind: 'pump_panel', x: 4.2, z: -1.8 },
      { kind: 'crate', x: -3.8, z: 1.6 }, { kind: 'sacks', x: 3.2, z: 1.5 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'driver', x: -0.4, z: 0.2, rotY: -0.3, pose: 'working' }],
  },
  warehouse: {
    width: 10.8, depth: 8.2, height: 4.3, wallColor: '#cbd5e1', floorColor: '#8d99a6', trimColor: '#475569', accentColor: '#3498db',
    props: [
      { kind: 'sacks', x: -3.2, z: -2.0 }, { kind: 'sacks', x: 0, z: -2.2 }, { kind: 'sacks', x: 3.2, z: -2.0 },
      { kind: 'crate', x: -3.6, z: 1.2 }, { kind: 'crate', x: 3.4, z: 1.2 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'miller', x: 0.2, z: 0.2, rotY: 0.3, pose: 'working' }, { kind: 'animal', id: 'cat', x: -2.0, z: 1.4, rotY: 0.9 }],
  },
  garage: {
    width: 9.8, depth: 7.6, height: 4.0, wallColor: '#dbe4ea', floorColor: '#64748b', trimColor: '#1e293b', accentColor: '#e74c3c',
    props: [
      { kind: 'workbench', x: -2.8, z: -2.2 }, { kind: 'pipe', x: 3.2, z: -1.8 }, { kind: 'crate', x: -3.2, z: 1.4 },
      { kind: 'pump_panel', x: 0.4, z: -2.4 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'driver', x: -0.4, z: -0.2, rotY: 0.3, pose: 'working' }],
  },
  construction: {
    width: 10.0, depth: 7.8, height: 4.0, wallColor: '#e0b88a', floorColor: '#9ca3af', trimColor: '#d97706', accentColor: '#f97316',
    props: [
      { kind: 'crate', x: -3.0, z: -1.8 }, { kind: 'sacks', x: 2.8, z: -1.8 }, { kind: 'workbench', x: 0, z: -2.2 },
      { kind: 'crate', x: -3.0, z: 1.4 }, { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [{ kind: 'npc', id: 'farmer', x: 0, z: -0.2, rotY: 0.2, pose: 'working' }],
  },
  restaurant: {
    width: 10.0, depth: 7.8, height: 3.9, wallColor: '#fff1e0', floorColor: '#a67449', trimColor: '#8d2f23', accentColor: '#e67e22',
    props: [
      { kind: 'market_counter', x: 0, z: -2.4, color: '#c0392b' },
      { kind: 'table', x: -2.8, z: 0.4, color: '#8f5d32', scale: 0.9 },
      { kind: 'table', x: 2.8, z: 0.4, color: '#8f5d32', scale: 0.9 },
      { kind: 'table', x: 0, z: 1.6, color: '#8f5d32', scale: 0.9 },
      { kind: 'rug', x: 0, z: 0.6, color: '#c0392b', scale: 1.15 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: 0, z: -3.1, rotY: 0.05, pose: 'greet' },
      { kind: 'npc', id: 'buyer', x: -2.0, z: 1.1, rotY: -0.7, pose: 'laugh' },
    ],
  },
  traditional_shop: {
    width: 9.2, depth: 7.2, height: 3.7, wallColor: '#f2dcb8', floorColor: '#9e7246', trimColor: '#6f4321', accentColor: '#d35400',
    props: [
      { kind: 'bamboo_mat', x: 0, z: 0.6, scale: 1.05 },
      { kind: 'market_counter', x: 0, z: -1.8, color: '#8d4925' },
      { kind: 'sacks', x: -3.0, z: -1.4 },
      { kind: 'sacks', x: 3.0, z: -1.4 },
      { kind: 'crate', x: -3.0, z: 1.4 },
      { kind: 'crate', x: 3.0, z: 1.4 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'villager', x: 0, z: -2.5, rotY: 0.1, pose: 'explain' },
    ],
  },
  modern_store: {
    width: 10.2, depth: 8.0, height: 4.0, wallColor: '#f1f5f9', floorColor: '#dbe4ec', trimColor: '#1e3a5f', accentColor: '#0ea5e9',
    props: [
      { kind: 'market_counter', x: -2.6, z: -2.2, color: '#0ea5e9' },
      { kind: 'bookshelf', x: 2.8, z: -2.2 },
      { kind: 'bookshelf', x: 3.8, z: 0.6, rotY: -Math.PI / 2 },
      { kind: 'crate', x: -3.2, z: 1.2 },
      { kind: 'desk', x: -0.4, z: 1.4, rotY: 0 },
      { kind: 'lamp', x: 0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'buyer', x: -2.6, z: -2.9, rotY: 0.1, pose: 'greet' },
      { kind: 'npc', id: 'engineer', x: 1.6, z: 0.4, rotY: -0.6, pose: 'explain' },
    ],
  },
}

for (const spec of CITY_BUILDINGS) {
  const tpl = CITY_INTERIOR_TEMPLATES[spec.kind]
  if (!tpl) continue
  const wx = CITY_CENTER[0] + spec.x
  const wz = CITY_CENTER[1] + spec.z + spec.d * 0.5 + 0.6
  BUILDING_INTERIORS.push({
    id: spec.id,
    label: spec.label,
    zoneId: 'city',
    doorPos: [wx, wz],
    exitPos: [wx, wz + 2.2],
    doorRadius: 4.2,
    ...tpl,
  })
}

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
