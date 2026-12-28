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
  | 'chair'
  | 'stove'
  | 'wardrobe'
  | 'plant_pot'
  | 'stall_rail'
  | 'egg_basket'
  | 'waterer'
  | 'low_table'
  | 'hive_rack'
  | 'tool_rack'
  | 'barrel'
  | 'shelf_rack'
  | 'holo_console'
  | 'lab_bench'
  | 'privacy_screen'
  | 'display_pedestal'
  | 'chalkboard'
  | 'lumber_stack'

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
  // --- PETERNAKAN UTAMA (farmstead) — Kelompok 1 (Spacious & Detailed) ---
  {
    id: 'farmhouse',
    label: 'Rumah Petani',
    zoneId: 'farmstead',
    doorPos: [-19.2, 6.0],
    exitPos: [-17.4, 6.0],
    doorRadius: 3.4,
    width: 16.0,
    depth: 12.6,
    height: 4.6,
    wallColor: '#f5ebd6',
    floorColor: '#a67449',
    trimColor: '#6f4828',
    accentColor: '#c0392b',
    props: [
      // Ruang Tamu (kiri depan)
      { kind: 'rug', x: -4.2, z: 1.6, color: '#c0392b', scale: 1.35 },
      { kind: 'sofa', x: -4.2, z: -0.6, rotY: 0, color: '#3b6e8c' },
      { kind: 'table', x: -4.2, z: 1.5, color: '#8f5d32', scale: 0.9 },
      { kind: 'bookshelf', x: -7.1, z: -2.0, rotY: Math.PI / 2 },
      { kind: 'plant_pot', x: -6.8, z: 4.4 },
      // Dapur & Ruang Makan (tengah belakang)
      { kind: 'stove', x: -1.8, z: -5.3 },
      { kind: 'workbench', x: 0.8, z: -5.3 },
      { kind: 'table', x: -0.4, z: -1.8, color: '#9c6b3d', scale: 1.15 },
      { kind: 'chair', x: -1.6, z: -1.8, rotY: Math.PI / 2 },
      { kind: 'chair', x: 0.8, z: -1.8, rotY: -Math.PI / 2 },
      { kind: 'chair', x: -0.4, z: -0.6, rotY: Math.PI },
      // Kamar Tidur (kanan)
      { kind: 'rug', x: 4.8, z: -2.4, color: '#2e86c1', scale: 1.05 },
      { kind: 'bed', x: 5.6, z: -3.6, rotY: -Math.PI / 2, color: '#2e86c1', scale: 1.1 },
      { kind: 'wardrobe', x: 7.0, z: 1.2, rotY: -Math.PI / 2 },
      { kind: 'desk', x: 4.2, z: 2.8, rotY: 0 },
      { kind: 'plant_pot', x: 6.8, z: 4.4 },
      { kind: 'lamp', x: -4.0, z: 0.4 },
      { kind: 'lamp', x: 4.2, z: -1.2 },
    ],
    actors: [
      { kind: 'npc', id: 'villager', x: -0.6, z: -3.2, rotY: 0.2, pose: 'greet' },
      { kind: 'animal', id: 'cat', x: -2.6, z: 2.4, rotY: -0.6 },
    ],
  },
  {
    id: 'barn',
    label: 'Lumbung Utama',
    zoneId: 'farmstead',
    doorPos: [-8.0, -9.0],
    exitPos: [-6.4, -9.0],
    doorRadius: 3.6,
    width: 18.0,
    depth: 14.0,
    height: 5.4,
    wallColor: '#a9382b',
    floorColor: '#9c7848',
    trimColor: '#f2ece0',
    accentColor: '#e6b84c',
    props: [
      // Area penyimpanan jerami & pakan (kiri)
      { kind: 'hay_pile', x: -7.0, z: -4.8, scale: 1.3 },
      { kind: 'hay_pile', x: -5.0, z: -5.2, scale: 1.1 },
      { kind: 'hay_pile', x: -7.0, z: -1.6, scale: 1.05 },
      { kind: 'sacks', x: -6.8, z: 2.2, scale: 1.1 },
      { kind: 'crate', x: -5.2, z: 3.6, scale: 1.05 },
      // Sekat kandang ternak (kanan belakang)
      { kind: 'stall_rail', x: 1.6, z: -4.2, rotY: Math.PI / 2 },
      { kind: 'stall_rail', x: 5.0, z: -4.2, rotY: Math.PI / 2 },
      { kind: 'trough', x: -0.2, z: -5.8, scale: 1.05 },
      { kind: 'trough', x: 3.3, z: -5.8, scale: 1.05 },
      { kind: 'trough', x: 6.8, z: -5.8, scale: 1.0 },
      // Bengkel alat peternakan (kanan depan)
      { kind: 'workbench', x: 7.4, z: 2.0, rotY: -Math.PI / 2, scale: 1.1 },
      { kind: 'crate', x: 6.4, z: 4.2 },
      { kind: 'waterer', x: 2.8, z: 1.6 },
      { kind: 'lamp', x: -4.2, z: -0.5 },
      { kind: 'lamp', x: 4.2, z: -0.5 },
    ],
    actors: [
      { kind: 'npc', id: 'farmer', x: -1.8, z: 1.2, rotY: 0.4, pose: 'working' },
      { kind: 'animal', id: 'cow', x: 0.0, z: -3.4, rotY: 0.15, grazing: true },
      { kind: 'animal', id: 'cow', x: 3.4, z: -3.6, rotY: -0.2, grazing: true },
      { kind: 'animal', id: 'cow', x: 6.6, z: -3.4, rotY: -0.45, grazing: true },
      { kind: 'animal', id: 'chick', x: -3.2, z: 2.2, rotY: 1.2 },
      { kind: 'animal', id: 'chick', x: -2.0, z: 3.2, rotY: -0.8 },
    ],
  },
  {
    id: 'coop',
    label: 'Kandang Ayam',
    zoneId: 'farmstead',
    doorPos: [-11.8, 10.0],
    exitPos: [-10.2, 10.0],
    doorRadius: 3.0,
    width: 12.4,
    depth: 10.0,
    height: 3.9,
    wallColor: '#d9a466',
    floorColor: '#b58d52',
    trimColor: '#7a4b26',
    accentColor: '#f1c40f',
    props: [
      // Deretan kotak sarang bertelur di dinding belakang
      { kind: 'nest', x: -4.2, z: -3.8 },
      { kind: 'nest', x: -2.2, z: -3.8 },
      { kind: 'nest', x: -0.2, z: -3.8 },
      { kind: 'nest', x: 1.8, z: -3.8 },
      { kind: 'nest', x: 3.8, z: -3.8 },
      // Tenggeran ayam bertingkat di sisi kanan
      { kind: 'perch', x: 4.9, z: -0.8, rotY: Math.PI / 2, scale: 1.1 },
      { kind: 'perch', x: 4.9, z: 2.0, rotY: Math.PI / 2, scale: 1.0 },
      // Area pakan & minum di tengah
      { kind: 'trough', x: -2.4, z: 1.6, scale: 0.9 },
      { kind: 'waterer', x: 0.6, z: 1.8, scale: 1.05 },
      // Sudut jerami & keranjang telur
      { kind: 'hay_pile', x: -4.8, z: 2.4, scale: 0.95 },
      { kind: 'egg_basket', x: -4.2, z: -1.4 },
      { kind: 'crate', x: -4.8, z: 0.2, scale: 0.82 },
      { kind: 'lamp', x: -2.4, z: -0.2 },
      { kind: 'lamp', x: 2.4, z: -0.2 },
    ],
    actors: [
      { kind: 'animal', id: 'rooster', x: 2.6, z: -1.0, rotY: -0.8 },
      { kind: 'animal', id: 'chicken', x: -2.6, z: -1.4, rotY: 0.6, grazing: true },
      { kind: 'animal', id: 'chicken', x: -0.2, z: -1.2, rotY: -0.2, grazing: true },
      { kind: 'animal', id: 'chicken', x: 1.8, z: 0.6, rotY: 1.1, grazing: true },
      { kind: 'animal', id: 'chick', x: -1.4, z: 0.8, rotY: 1.4 },
      { kind: 'animal', id: 'chick', x: -0.4, z: 2.6, rotY: -1.1 },
      { kind: 'animal', id: 'chick', x: 1.6, z: 2.4, rotY: -0.4 },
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
    width: 12.6,
    depth: 10.2,
    height: 4.0,
    wallColor: '#e2c58a',
    floorColor: '#c9a459',
    trimColor: '#7a5228',
    accentColor: '#27ae60',
    props: [
      // Area lesehan tengah dengan tikar bambu & meja teh rendah
      { kind: 'bamboo_mat', x: -1.6, z: -0.2, scale: 1.15 },
      { kind: 'bamboo_mat', x: 1.6, z: -0.2, scale: 1.15 },
      { kind: 'low_table', x: 0, z: -0.2, color: '#27ae60', scale: 1.1 },
      // Sudut simpan hasil panen padi (kiri belakang)
      { kind: 'sacks', x: -4.8, z: -3.6, scale: 1.1 },
      { kind: 'sacks', x: -3.4, z: -4.0, scale: 1.0 },
      { kind: 'crate', x: -5.0, z: -1.2, scale: 1.0 },
      // Balai-balai istirahat petani (kanan belakang)
      { kind: 'bed', x: 4.4, z: -3.6, rotY: 0, color: '#27ae60', scale: 1.0 },
      { kind: 'plant_pot', x: 5.2, z: 3.2 },
      // Rak alat sawah & wadah minum (sisi depan)
      { kind: 'tool_rack', x: -5.6, z: 2.0, rotY: Math.PI / 2 },
      { kind: 'waterer', x: 3.8, z: 1.8, scale: 0.95 },
      { kind: 'lamp', x: -2.4, z: -0.3 },
      { kind: 'lamp', x: 2.4, z: -0.3 },
    ],
    actors: [
      { kind: 'npc', id: 'rice_farmer', x: -1.6, z: 1.2, rotY: 0.6, pose: 'laugh' },
      { kind: 'npc', id: 'villager', x: 1.6, z: -1.6, rotY: -0.5, pose: 'explain' },
      { kind: 'animal', id: 'cat', x: 3.6, z: -1.2, rotY: -0.9 },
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
    width: 16.4,
    depth: 12.4,
    height: 4.6,
    wallColor: '#d9f2fc',
    floorColor: '#98a898',
    trimColor: '#eef4f7',
    accentColor: '#2ecc71',
    props: [
      // Lorong kiri rak semai sayur & buah
      { kind: 'planter_rack', x: -5.4, z: -3.8, scale: 1.1 },
      { kind: 'planter_rack', x: -2.4, z: -3.8, scale: 1.1 },
      { kind: 'planter_rack', x: -5.4, z: -0.6, scale: 1.05 },
      // Lorong kanan rak semai sayur & buah
      { kind: 'planter_rack', x: 2.4, z: -3.8, scale: 1.1 },
      { kind: 'planter_rack', x: 5.4, z: -3.8, scale: 1.1 },
      { kind: 'planter_rack', x: 5.4, z: -0.6, scale: 1.05 },
      // Meja bibit & rak alat kebun
      { kind: 'workbench', x: -6.2, z: 3.0, rotY: Math.PI / 2, scale: 1.1 },
      { kind: 'tool_rack', x: -7.5, z: -2.2, rotY: Math.PI / 2 },
      // Area penyiraman & peti panen (kanan depan)
      { kind: 'waterer', x: 2.2, z: 2.4, scale: 1.15 },
      { kind: 'crate', x: 5.6, z: 2.6, scale: 1.05 },
      { kind: 'crate', x: 4.2, z: 3.8, scale: 0.95 },
      // Tanaman pot hias
      { kind: 'plant_pot', x: -2.6, z: 3.8, scale: 1.1 },
      { kind: 'plant_pot', x: 0, z: -4.2, scale: 1.2 },
      { kind: 'lamp', x: -3.6, z: -0.4 },
      { kind: 'lamp', x: 3.6, z: -0.4 },
    ],
    actors: [
      { kind: 'npc', id: 'gardener', x: 0.0, z: -0.8, rotY: 0.25, pose: 'working' },
      { kind: 'animal', id: 'rabbit', x: 2.6, z: 0.4, rotY: -1.1, grazing: true },
      { kind: 'animal', id: 'rabbit', x: -1.8, z: 1.6, rotY: 0.8 },
      { kind: 'animal', id: 'chicken', x: 3.8, z: 1.6, rotY: -0.6, grazing: true },
    ],
  },
  {
    id: 'garden_shed',
    label: 'Gudang Kebun',
    zoneId: 'orchard',
    doorPos: [63.5, -4.2],
    exitPos: [63.5, -2.6],
    doorRadius: 3.4,
    width: 13.0,
    depth: 10.4,
    height: 4.1,
    wallColor: '#d7a872',
    floorColor: '#8d643e',
    trimColor: '#f2ece0',
    accentColor: '#f39c12',
    props: [
      // Area kerja & rak buku panduan kebun (kiri)
      { kind: 'workbench', x: -3.6, z: -3.6, scale: 1.1 },
      { kind: 'bookshelf', x: -5.6, z: -0.2, rotY: Math.PI / 2, scale: 1.05 },
      { kind: 'tool_rack', x: -5.6, z: 3.0, rotY: Math.PI / 2 },
      // Sudut madu & kotak lebah (tengah belakang)
      { kind: 'hive_rack', x: 1.0, z: -3.8, scale: 1.1 },
      // Tumpukan karung pupuk & peti panen (kanan)
      { kind: 'sacks', x: 4.8, z: -3.0, scale: 1.1 },
      { kind: 'sacks', x: 4.8, z: -0.4, scale: 1.0 },
      { kind: 'crate', x: 4.6, z: 2.4, scale: 1.05 },
      { kind: 'crate', x: 2.8, z: 3.4, scale: 0.9 },
      // Meja kecil sortir hasil kebun
      { kind: 'table', x: -1.6, z: 1.8, scale: 0.92 },
      { kind: 'chair', x: -1.6, z: 3.0, rotY: Math.PI },
      { kind: 'lamp', x: -2.6, z: -0.2 },
      { kind: 'lamp', x: 2.6, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'beekeeper', x: 0.6, z: -1.4, rotY: 0.35, pose: 'explain' },
      { kind: 'animal', id: 'cat', x: 2.6, z: 1.4, rotY: -0.7 },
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
    width: 17.6,
    depth: 13.6,
    height: 5.2,
    wallColor: '#c4493b',
    floorColor: '#9e825a',
    trimColor: '#f5efe6',
    accentColor: '#3498db',
    props: [
      // Dua mesin penggilingan utama di kiri belakang
      { kind: 'mill_machine', x: -5.2, z: -4.2, scale: 1.15 },
      { kind: 'mill_machine', x: -1.0, z: -4.2, scale: 1.05 },
      // Rak penyimpanan & tumpukan karung gandum/beras (kanan belakang)
      { kind: 'shelf_rack', x: 5.4, z: -5.4, scale: 1.1 },
      { kind: 'sacks', x: 3.8, z: -2.4, scale: 1.15 },
      { kind: 'sacks', x: 6.4, z: -2.0, scale: 1.1 },
      { kind: 'sacks', x: 5.4, z: 0.4, scale: 1.05 },
      { kind: 'barrel', x: 2.2, z: -4.8 },
      // Pos catat & peti muatan (kiri depan)
      { kind: 'desk', x: -6.0, z: 2.4, rotY: Math.PI / 2 },
      { kind: 'chair', x: -4.7, z: 2.4, rotY: -Math.PI / 2 },
      { kind: 'crate', x: -5.8, z: 0.0, scale: 1.05 },
      { kind: 'crate', x: -4.2, z: 4.4, scale: 0.95 },
      // Sudut perawatan mesin (kanan depan)
      { kind: 'workbench', x: 6.4, z: 3.4, rotY: -Math.PI / 2, scale: 1.1 },
      { kind: 'tool_rack', x: 7.8, z: 0.2, rotY: -Math.PI / 2 },
      { kind: 'lamp', x: -4.2, z: -0.4 },
      { kind: 'lamp', x: 4.2, z: -0.4 },
    ],
    actors: [
      { kind: 'npc', id: 'miller', x: -1.2, z: -0.4, rotY: -0.35, pose: 'working' },
      { kind: 'npc', id: 'farmer', x: 1.8, z: 1.2, rotY: -0.9, pose: 'explain' },
      { kind: 'animal', id: 'cat', x: 3.4, z: 2.6, rotY: 0.8 },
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
    width: 16.8,
    depth: 12.8,
    height: 4.6,
    wallColor: '#f0e2c8',
    floorColor: '#b9a68b',
    trimColor: '#8d5e31',
    accentColor: '#e74c3c',
    props: [
      // Rak stok barang di dinding belakang
      { kind: 'shelf_rack', x: -4.6, z: -5.2, color: '#7a5228', scale: 1.1 },
      { kind: 'shelf_rack', x: 4.6, z: -5.2, color: '#7a5228', scale: 1.1 },
      // Deretan meja kios lapak pasar (layout U yang lapang)
      { kind: 'market_counter', x: 0, z: -3.2, color: '#e74c3c', scale: 1.1 },
      { kind: 'market_counter', x: -5.6, z: -0.6, rotY: Math.PI / 2, color: '#2ecc71', scale: 1.05 },
      { kind: 'market_counter', x: 5.6, z: -0.6, rotY: -Math.PI / 2, color: '#f39c12', scale: 1.05 },
      { kind: 'market_counter', x: -3.8, z: 3.4, color: '#3498db', scale: 0.9 },
      // Karpet lorong utama
      { kind: 'rug', x: 0, z: 0.4, color: '#27ae60', scale: 1.1 },
      { kind: 'rug', x: 0, z: 3.2, color: '#c0392b', scale: 0.95 },
      // Gudang kecil stok pasar
      { kind: 'crate', x: 5.8, z: 3.4, scale: 1.05 },
      { kind: 'sacks', x: 3.8, z: 3.8, scale: 1.05 },
      { kind: 'barrel', x: -6.2, z: 3.8 },
      { kind: 'egg_basket', x: -1.6, z: -1.8 },
      { kind: 'plant_pot', x: -7.2, z: -4.8 },
      { kind: 'plant_pot', x: 7.2, z: -4.8 },
      { kind: 'lamp', x: -4.0, z: -0.2 },
      { kind: 'lamp', x: 4.0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: 0.0, z: -4.3, rotY: 0.1, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: -1.2, z: -0.8, rotY: 2.8, pose: 'greet' },
      { kind: 'npc', id: 'villager', x: 3.2, z: 0.2, rotY: -1.4, pose: 'explain' },
      { kind: 'animal', id: 'cat', x: 2.6, z: 2.8, rotY: -0.8 },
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
    width: 14.2,
    depth: 11.2,
    height: 4.4,
    wallColor: '#f2e8d2',
    floorColor: '#8e98a2',
    trimColor: '#3498db',
    accentColor: '#d35400',
    props: [
      // Panel kendali pompa utama (kiri belakang)
      { kind: 'pump_panel', x: -4.4, z: -4.4, scale: 1.1 },
      { kind: 'pump_panel', x: -1.4, z: -4.4, scale: 1.1 },
      // Tangki & jalur pipa bertekanan (kanan belakang)
      { kind: 'pipe', x: 2.4, z: -3.6, scale: 1.15 },
      { kind: 'pipe', x: 5.0, z: -3.6, scale: 1.05 },
      { kind: 'barrel', x: 5.4, z: -0.4 },
      // Meja operator & arsip gambar irigasi (kanan depan)
      { kind: 'desk', x: 4.6, z: 2.4, rotY: -Math.PI / 2, scale: 1.05 },
      { kind: 'chair', x: 3.3, z: 2.4, rotY: Math.PI / 2 },
      { kind: 'bookshelf', x: 6.1, z: 2.4, rotY: -Math.PI / 2, scale: 0.95 },
      // Bengkel servis katup (kiri depan)
      { kind: 'workbench', x: -4.8, z: 2.2, rotY: Math.PI / 2, scale: 1.05 },
      { kind: 'tool_rack', x: -6.1, z: -1.2, rotY: Math.PI / 2 },
      { kind: 'crate', x: -2.4, z: 3.2, scale: 0.9 },
      { kind: 'lamp', x: -3.2, z: -0.2 },
      { kind: 'lamp', x: 3.2, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'engineer', x: -1.6, z: -1.4, rotY: 0.25, pose: 'explain' },
      { kind: 'npc', id: 'rice_farmer', x: 1.2, z: 0.8, rotY: -1.1, pose: 'greet' },
    ],
  },
]

// Automatically generate all 14 enterable City interiors anchored to CITY_BUILDINGS so door coords always match
const CITY_CENTER: [number, number] = [180, 0]
const CITY_INTERIOR_TEMPLATES: Record<string, Omit<BuildingInteriorDef, 'id' | 'label' | 'zoneId' | 'doorPos' | 'exitPos' | 'doorRadius'>> = {
  space_center: {
    width: 18.6, depth: 14.2, height: 5.4, wallColor: '#e2eaf2', floorColor: '#334155', trimColor: '#1e293b', accentColor: '#e74c3c',
    props: [
      // Deretan layar kendali misi (belakang)
      { kind: 'pump_panel', x: -5.4, z: -5.8, scale: 1.15 },
      { kind: 'pump_panel', x: 0, z: -5.8, scale: 1.15 },
      { kind: 'pump_panel', x: 5.4, z: -5.8, scale: 1.15 },
      // Konsol holografik mini-roket di pusat ruangan
      { kind: 'holo_console', x: 0, z: -1.4, scale: 1.15 },
      // Dua baris meja operator kendali
      { kind: 'desk', x: -4.6, z: 1.6 },
      { kind: 'chair', x: -4.6, z: 2.7, rotY: Math.PI },
      { kind: 'desk', x: 4.6, z: 1.6 },
      { kind: 'chair', x: 4.6, z: 2.7, rotY: Math.PI },
      { kind: 'desk', x: -4.6, z: 4.2 },
      { kind: 'chair', x: -4.6, z: 5.3, rotY: Math.PI },
      { kind: 'desk', x: 4.6, z: 4.2 },
      { kind: 'chair', x: 4.6, z: 5.3, rotY: Math.PI },
      // Arsip & rak perlengkapan
      { kind: 'bookshelf', x: -8.0, z: -2.0, rotY: Math.PI / 2, scale: 1.05 },
      { kind: 'shelf_rack', x: 7.9, z: -2.0, rotY: -Math.PI / 2, color: '#334155', scale: 1.05 },
      { kind: 'plant_pot', x: -7.6, z: 4.6 },
      { kind: 'plant_pot', x: 7.6, z: 4.6 },
      { kind: 'lamp', x: -4.5, z: -0.4 },
      { kind: 'lamp', x: 4.5, z: -0.4 },
    ],
    actors: [
      { kind: 'npc', id: 'engineer', x: -1.8, z: -1.0, rotY: 0.4, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: 2.2, z: -0.6, rotY: -0.7, pose: 'greet' },
      { kind: 'npc', id: 'driver', x: -2.4, z: 2.6, rotY: 0.1, pose: 'working' },
    ],
  },
  lab: {
    width: 17.2, depth: 13.0, height: 4.8, wallColor: '#eaf6fb', floorColor: '#cbd5e1', trimColor: '#3b6e8c', accentColor: '#1abc9c',
    props: [
      // Rak reagen & panel analisis di dinding belakang
      { kind: 'shelf_rack', x: -4.8, z: -5.4, color: '#3b6e8c', scale: 1.1 },
      { kind: 'pump_panel', x: 0, z: -5.4, scale: 1.1 },
      { kind: 'shelf_rack', x: 4.8, z: -5.4, color: '#3b6e8c', scale: 1.1 },
      // Tiga meja eksperimen laboratorium
      { kind: 'lab_bench', x: -4.4, z: -1.6, scale: 1.08 },
      { kind: 'lab_bench', x: 0, z: -1.6, scale: 1.08 },
      { kind: 'lab_bench', x: 4.4, z: -1.6, scale: 1.08 },
      // Tangki & arsip riset (kiri)
      { kind: 'pipe', x: -6.8, z: 2.4 },
      { kind: 'bookshelf', x: -7.4, z: -2.6, rotY: Math.PI / 2, scale: 1.05 },
      // Meja kepala peneliti & kalibrasi (kanan depan)
      { kind: 'desk', x: 4.6, z: 3.0, rotY: -Math.PI / 2, scale: 1.05 },
      { kind: 'chair', x: 3.3, z: 3.0, rotY: Math.PI / 2 },
      { kind: 'workbench', x: 0, z: 3.2, scale: 1.05 },
      { kind: 'plant_pot', x: -3.2, z: 4.2 },
      { kind: 'lamp', x: -4.2, z: -0.2 },
      { kind: 'lamp', x: 4.2, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'engineer', x: -1.6, z: 0.4, rotY: 0.35, pose: 'working' },
      { kind: 'npc', id: 'gardener', x: 2.2, z: 0.4, rotY: -0.45, pose: 'explain' },
      { kind: 'npc', id: 'villager', x: 1.6, z: 3.2, rotY: -1.2, pose: 'greet' },
    ],
  },
  hospital: {
    width: 18.0, depth: 13.6, height: 4.8, wallColor: '#f8fbfd', floorColor: '#d9e6ee', trimColor: '#64748b', accentColor: '#e53935',
    props: [
      // Ruang rawat inap (kiri) dengan sekat privasi
      { kind: 'bed', x: -6.4, z: -4.6, rotY: 0, color: '#63b3ed', scale: 1.05 },
      { kind: 'privacy_screen', x: -4.4, z: -4.6, rotY: Math.PI / 2 },
      { kind: 'bed', x: -2.4, z: -4.6, rotY: 0, color: '#63b3ed', scale: 1.05 },
      { kind: 'bed', x: -6.4, z: -0.2, rotY: 0, color: '#63b3ed', scale: 1.05 },
      { kind: 'privacy_screen', x: -4.4, z: -0.2, rotY: Math.PI / 2 },
      // Meja jaga perawat & meja periksa obat (tengah/kanan belakang)
      { kind: 'desk', x: 2.2, z: -4.4, scale: 1.1 },
      { kind: 'chair', x: 2.2, z: -5.6 },
      { kind: 'lab_bench', x: 6.2, z: -4.4, scale: 1.0 },
      { kind: 'bookshelf', x: 7.8, z: -1.0, rotY: -Math.PI / 2, scale: 1.0 },
      // Ruang tunggu pasien (kanan depan)
      { kind: 'rug', x: 4.2, z: 2.8, color: '#38bdf8', scale: 1.05 },
      { kind: 'sofa', x: 4.2, z: 1.2, rotY: 0, color: '#2ecc71', scale: 1.05 },
      { kind: 'sofa', x: 4.2, z: 4.4, rotY: Math.PI, color: '#2ecc71', scale: 1.05 },
      { kind: 'table', x: 4.2, z: 2.8, scale: 0.72 },
      { kind: 'plant_pot', x: -7.2, z: 4.4 },
      { kind: 'plant_pot', x: 7.4, z: 4.4 },
      { kind: 'lamp', x: -4.4, z: -0.2 },
      { kind: 'lamp', x: 4.4, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'villager', x: 1.0, z: -2.4, rotY: 0.15, pose: 'greet' },
      { kind: 'npc', id: 'engineer', x: -2.2, z: -1.6, rotY: -0.6, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: 1.8, z: 2.2, rotY: 0.8, pose: 'laugh' },
    ],
  },
  office: {
    width: 17.6, depth: 13.4, height: 4.8, wallColor: '#e2e8f0', floorColor: '#94a3b8', trimColor: '#334155', accentColor: '#2563eb',
    props: [
      // Ruang rapat belakang dengan papan tulis & meja konferensi
      { kind: 'chalkboard', x: 0, z: -6.4, color: '#f8fafc' },
      { kind: 'table', x: 0, z: -3.4, color: '#475569', scale: 1.25 },
      { kind: 'chair', x: -1.6, z: -3.4, rotY: Math.PI / 2 },
      { kind: 'chair', x: 1.6, z: -3.4, rotY: -Math.PI / 2 },
      { kind: 'chair', x: 0, z: -4.6 },
      { kind: 'chair', x: 0, z: -2.2, rotY: Math.PI },
      // Meja kerja karyawan (sayap kiri & kanan)
      { kind: 'desk', x: -5.6, z: -0.6 },
      { kind: 'chair', x: -5.6, z: 0.6, rotY: Math.PI },
      { kind: 'desk', x: -5.6, z: 2.8 },
      { kind: 'chair', x: -5.6, z: 4.0, rotY: Math.PI },
      { kind: 'desk', x: 5.6, z: -0.6 },
      { kind: 'chair', x: 5.6, z: 0.6, rotY: Math.PI },
      { kind: 'desk', x: 5.6, z: 2.8 },
      { kind: 'chair', x: 5.6, z: 4.0, rotY: Math.PI },
      // Arsip & area santai lobi tengah
      { kind: 'bookshelf', x: -7.4, z: -4.0, rotY: Math.PI / 2, scale: 1.05 },
      { kind: 'bookshelf', x: 7.4, z: -4.0, rotY: -Math.PI / 2, scale: 1.05 },
      { kind: 'rug', x: 0, z: 2.6, color: '#2563eb', scale: 1.05 },
      { kind: 'sofa', x: 0, z: 1.6, color: '#2563eb' },
      { kind: 'table', x: 0, z: 3.1, scale: 0.72 },
      { kind: 'plant_pot', x: -3.0, z: -5.2 },
      { kind: 'plant_pot', x: 3.0, z: -5.2 },
      { kind: 'lamp', x: -4.4, z: -0.2 },
      { kind: 'lamp', x: 4.4, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'buyer', x: -1.4, z: -2.0, rotY: 0.5, pose: 'explain' },
      { kind: 'npc', id: 'engineer', x: 4.2, z: 0.2, rotY: -0.6, pose: 'working' },
      { kind: 'npc', id: 'villager', x: -3.4, z: 2.6, rotY: 0.9, pose: 'greet' },
    ],
  },
  museum: {
    width: 18.6, depth: 14.2, height: 5.4, wallColor: '#f5efe2', floorColor: '#d6cbb5', trimColor: '#8d6e3f', accentColor: '#d4af37',
    props: [
      // Karpet merah aula utama
      { kind: 'rug', x: 0, z: -1.6, color: '#8e2424', scale: 1.35 },
      { kind: 'rug', x: 0, z: 2.6, color: '#8e2424', scale: 1.2 },
      // Lima etalase artefak & model roket mini
      { kind: 'display_pedestal', x: -4.6, z: -3.2, color: '#d4af37', scale: 1.05 },
      { kind: 'display_pedestal', x: 0, z: -3.8, color: '#38bdf8', scale: 1.15 },
      { kind: 'display_pedestal', x: 4.6, z: -3.2, color: '#2ecc71', scale: 1.05 },
      { kind: 'display_pedestal', x: -4.6, z: 1.8, color: '#e74c3c' },
      { kind: 'display_pedestal', x: 4.6, z: 1.8, color: '#9b59b6' },
      // Arsip sejarah & meja kurator
      { kind: 'bookshelf', x: -7.9, z: -2.0, rotY: Math.PI / 2, scale: 1.1 },
      { kind: 'bookshelf', x: 7.9, z: -2.0, rotY: -Math.PI / 2, scale: 1.1 },
      { kind: 'market_counter', x: 0, z: 4.2, color: '#d4af37', scale: 1.0 },
      { kind: 'sofa', x: -7.2, z: 3.4, rotY: Math.PI / 2, color: '#8e2424' },
      { kind: 'plant_pot', x: -7.6, z: -5.4 },
      { kind: 'plant_pot', x: 7.6, z: -5.4 },
      { kind: 'lamp', x: -4.5, z: -0.2 },
      { kind: 'lamp', x: 4.5, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: 0.0, z: -1.4, rotY: -0.1, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: -2.6, z: -0.2, rotY: 0.8, pose: 'greet' },
      { kind: 'npc', id: 'gardener', x: 2.8, z: 0.6, rotY: -0.9, pose: 'laugh' },
    ],
  },
  school: {
    width: 17.8, depth: 13.4, height: 4.6, wallColor: '#fef3d8', floorColor: '#b89468', trimColor: '#7a4b26', accentColor: '#2980b9',
    props: [
      // Papan tulis depan & meja guru
      { kind: 'chalkboard', x: 0, z: -6.4, color: '#1e463a' },
      { kind: 'desk', x: 0, z: -4.2, scale: 1.1 },
      { kind: 'chair', x: 0, z: -5.4 },
      // Grid meja & kursi siswa (3x2)
      { kind: 'desk', x: -4.6, z: -0.6 },
      { kind: 'chair', x: -4.6, z: 0.6, rotY: Math.PI },
      { kind: 'desk', x: 0, z: -0.6 },
      { kind: 'chair', x: 0, z: 0.6, rotY: Math.PI },
      { kind: 'desk', x: 4.6, z: -0.6 },
      { kind: 'chair', x: 4.6, z: 0.6, rotY: Math.PI },
      { kind: 'desk', x: -4.6, z: 2.8 },
      { kind: 'chair', x: -4.6, z: 4.0, rotY: Math.PI },
      { kind: 'desk', x: 0, z: 2.8 },
      { kind: 'chair', x: 0, z: 4.0, rotY: Math.PI },
      { kind: 'desk', x: 4.6, z: 2.8 },
      { kind: 'chair', x: 4.6, z: 4.0, rotY: Math.PI },
      // Sudut perpustakaan kelas
      { kind: 'bookshelf', x: -7.6, z: -2.4, rotY: Math.PI / 2, scale: 1.05 },
      { kind: 'bookshelf', x: 7.6, z: -2.4, rotY: -Math.PI / 2, scale: 1.05 },
      { kind: 'plant_pot', x: -7.2, z: 4.6 },
      { kind: 'plant_pot', x: 7.2, z: 4.6 },
      { kind: 'lamp', x: -4.4, z: -0.2 },
      { kind: 'lamp', x: 4.4, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'villager', x: 0.0, z: -2.8, rotY: 0.05, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: -2.6, z: 1.0, rotY: 0.25, pose: 'greet' },
      { kind: 'npc', id: 'rice_farmer', x: 2.6, z: 1.0, rotY: -0.25, pose: 'laugh' },
    ],
  },
  souvenir: {
    width: 14.8, depth: 11.6, height: 4.2, wallColor: '#fce4ec', floorColor: '#c9a67d', trimColor: '#ad1457', accentColor: '#f1c40f',
    props: [
      // Kasir & rak pajangan belakang
      { kind: 'market_counter', x: 0, z: -3.8, color: '#e91e63', scale: 1.08 },
      { kind: 'shelf_rack', x: -5.2, z: -4.6, color: '#ad1457', scale: 1.05 },
      { kind: 'shelf_rack', x: 5.2, z: -4.6, color: '#ad1457', scale: 1.05 },
      // Tiga etalase kaca suvenir di tengah ruangan
      { kind: 'rug', x: 0, z: 0.6, color: '#f1c40f', scale: 1.25 },
      { kind: 'display_pedestal', x: -3.6, z: 0.4, color: '#e91e63' },
      { kind: 'display_pedestal', x: 0, z: 0.8, color: '#f1c40f' },
      { kind: 'display_pedestal', x: 3.6, z: 0.4, color: '#38bdf8' },
      // Rak dinding samping & stok
      { kind: 'bookshelf', x: -6.2, z: 0.4, rotY: Math.PI / 2 },
      { kind: 'bookshelf', x: 6.2, z: 0.4, rotY: -Math.PI / 2 },
      { kind: 'crate', x: 5.2, z: 3.4, scale: 0.95 },
      { kind: 'plant_pot', x: -5.6, z: 3.6 },
      { kind: 'lamp', x: -3.6, z: -0.2 },
      { kind: 'lamp', x: 3.6, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: 0, z: -2.4, rotY: 0.1, pose: 'greet' },
      { kind: 'npc', id: 'buyer', x: -2.0, z: 2.2, rotY: 0.6, pose: 'explain' },
      { kind: 'animal', id: 'cat', x: 2.6, z: 2.4, rotY: -0.8 },
    ],
  },
  artisan: {
    width: 15.8, depth: 12.4, height: 4.4, wallColor: '#f7e5c6', floorColor: '#a67a50', trimColor: '#6f4321', accentColor: '#e67e22',
    props: [
      // Galeri pajangan karya kerajinan (dinding belakang)
      { kind: 'display_pedestal', x: -3.6, z: -4.4, color: '#e67e22' },
      { kind: 'display_pedestal', x: 0, z: -4.4, color: '#d4af37', scale: 1.08 },
      { kind: 'display_pedestal', x: 3.6, z: -4.4, color: '#c0392b' },
      // Meja kerja pengrajin & rak alat (kiri)
      { kind: 'workbench', x: -5.2, z: -0.6, rotY: Math.PI / 2, scale: 1.08 },
      { kind: 'workbench', x: -5.2, z: 2.6, rotY: Math.PI / 2, scale: 1.0 },
      { kind: 'tool_rack', x: -6.8, z: -3.2, rotY: Math.PI / 2 },
      { kind: 'sacks', x: -3.4, z: 3.8, scale: 1.0 },
      // Rak stok & pengemasan (kanan)
      { kind: 'shelf_rack', x: 5.8, z: -3.0, rotY: -Math.PI / 2, color: '#6f4321', scale: 1.05 },
      { kind: 'shelf_rack', x: 5.8, z: 0.4, rotY: -Math.PI / 2, color: '#6f4321', scale: 1.05 },
      { kind: 'barrel', x: 5.6, z: 3.4 },
      { kind: 'crate', x: 3.4, z: 3.6, scale: 0.95 },
      // Area diskusi pesanan tengah
      { kind: 'rug', x: 0, z: 0.6, color: '#d35400', scale: 1.15 },
      { kind: 'table', x: 0, z: 0.6, color: '#8f5d32', scale: 0.92 },
      { kind: 'chair', x: -1.3, z: 0.6, rotY: Math.PI / 2 },
      { kind: 'chair', x: 1.3, z: 0.6, rotY: -Math.PI / 2 },
      { kind: 'lamp', x: -3.8, z: -0.2 },
      { kind: 'lamp', x: 3.8, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'gardener', x: -3.4, z: -0.6, rotY: -0.5, pose: 'working' },
      { kind: 'npc', id: 'buyer', x: 2.2, z: -1.6, rotY: -0.3, pose: 'greet' },
      { kind: 'animal', id: 'cat', x: 1.8, z: 2.6, rotY: -0.8 },
    ],
  },
  cafe: {
    width: 15.6, depth: 12.2, height: 4.4, wallColor: '#f5e6d3', floorColor: '#8d623b', trimColor: '#4e342e', accentColor: '#27ae60',
    props: [
      // Papan menu & bar kopi belakang
      { kind: 'chalkboard', x: 0, z: -5.8, color: '#1e293b' },
      { kind: 'market_counter', x: 0, z: -3.4, color: '#6d4c41', scale: 1.1 },
      { kind: 'shelf_rack', x: -5.0, z: -4.8, color: '#4e342e', scale: 1.0 },
      { kind: 'stove', x: 4.8, z: -4.8, scale: 0.92 },
      // Meja santai kiri & tengah
      { kind: 'table', x: -4.4, z: 0.2, color: '#a97343', scale: 0.88 },
      { kind: 'chair', x: -4.4, z: -0.9 },
      { kind: 'chair', x: -4.4, z: 1.3, rotY: Math.PI },
      { kind: 'table', x: -4.4, z: 3.4, color: '#a97343', scale: 0.88 },
      { kind: 'chair', x: -4.4, z: 2.3 },
      { kind: 'table', x: 0, z: 1.0, color: '#a97343', scale: 0.88 },
      { kind: 'chair', x: -1.2, z: 1.0, rotY: Math.PI / 2 },
      { kind: 'chair', x: 1.2, z: 1.0, rotY: -Math.PI / 2 },
      // Sudut sofa baca (kanan depan)
      { kind: 'rug', x: 4.2, z: 2.2, color: '#27ae60', scale: 1.05 },
      { kind: 'sofa', x: 4.2, z: 0.8, color: '#27ae60' },
      { kind: 'sofa', x: 4.2, z: 3.6, rotY: Math.PI, color: '#27ae60' },
      { kind: 'bookshelf', x: 6.6, z: -1.0, rotY: -Math.PI / 2 },
      { kind: 'plant_pot', x: -6.4, z: 0.4 },
      { kind: 'plant_pot', x: 6.4, z: 4.2 },
      { kind: 'lamp', x: -3.8, z: -0.2 },
      { kind: 'lamp', x: 3.8, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: 0, z: -2.2, rotY: 0.1, pose: 'greet' },
      { kind: 'npc', id: 'gardener', x: 2.6, z: 2.0, rotY: -0.7, pose: 'laugh' },
      { kind: 'animal', id: 'cat', x: -2.4, z: 2.8, rotY: 0.6 },
    ],
  },
  carpentry: {
    width: 16.4, depth: 12.6, height: 4.6, wallColor: '#d9a773', floorColor: '#9c7246', trimColor: '#5d3a1f', accentColor: '#f39c12',
    props: [
      // Barisan meja kerja tukang kayu belakang
      { kind: 'workbench', x: -5.0, z: -4.4, scale: 1.1 },
      { kind: 'workbench', x: 0, z: -4.4, scale: 1.1 },
      { kind: 'workbench', x: 5.0, z: -4.4, scale: 1.1 },
      { kind: 'tool_rack', x: -7.0, z: -1.4, rotY: Math.PI / 2 },
      { kind: 'tool_rack', x: 7.0, z: -1.4, rotY: -Math.PI / 2 },
      // Tumpukan papan kayu & bahan (kiri)
      { kind: 'lumber_stack', x: -4.8, z: 1.6, scale: 1.08 },
      { kind: 'lumber_stack', x: -4.8, z: 3.8, scale: 1.0 },
      { kind: 'sacks', x: -1.2, z: 3.6, scale: 1.0 },
      // Rak hasil jadi, peti & meja gambar (kanan)
      { kind: 'shelf_rack', x: 5.8, z: 1.4, rotY: -Math.PI / 2, color: '#5d3a1f', scale: 1.05 },
      { kind: 'crate', x: 3.4, z: 3.6, scale: 1.0 },
      { kind: 'barrel', x: 6.0, z: 4.0 },
      { kind: 'desk', x: 1.6, z: 0.4, scale: 0.95 },
      { kind: 'chair', x: 1.6, z: 1.6, rotY: Math.PI },
      { kind: 'lamp', x: -4.0, z: -0.2 },
      { kind: 'lamp', x: 4.0, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'miller', x: -1.8, z: -1.6, rotY: 0.35, pose: 'working' },
      { kind: 'npc', id: 'farmer', x: 2.2, z: -1.2, rotY: -0.8, pose: 'explain' },
    ],
  },
  factory: {
    width: 19.2, depth: 14.6, height: 5.4, wallColor: '#94a3b8', floorColor: '#64748b', trimColor: '#334155', accentColor: '#f97316',
    props: [
      // Lini mesin produksi utama (belakang)
      { kind: 'mill_machine', x: -5.8, z: -4.6, scale: 1.15 },
      { kind: 'mill_machine', x: -1.6, z: -4.6, scale: 1.15 },
      { kind: 'mill_machine', x: 2.6, z: -4.6, scale: 1.15 },
      // Panel kendali listrik & tangki (sisi kanan & kiri)
      { kind: 'pump_panel', x: 6.8, z: -4.6, scale: 1.1 },
      { kind: 'pump_panel', x: 6.8, z: -1.2, scale: 1.05 },
      { kind: 'pipe', x: -7.2, z: 0.8, scale: 1.15 },
      { kind: 'tool_rack', x: -7.8, z: 4.0, rotY: Math.PI / 2 },
      // Gudang kecil hasil produksi (kanan depan)
      { kind: 'shelf_rack', x: 6.8, z: 2.2, rotY: -Math.PI / 2, color: '#334155', scale: 1.05 },
      { kind: 'shelf_rack', x: 6.8, z: 5.0, rotY: -Math.PI / 2, color: '#334155', scale: 1.05 },
      { kind: 'crate', x: -4.2, z: 3.6, scale: 1.1 },
      { kind: 'crate', x: -2.0, z: 4.2, scale: 1.0 },
      { kind: 'sacks', x: 3.4, z: 3.8, scale: 1.1 },
      { kind: 'barrel', x: 1.0, z: 4.2 },
      // Pos pengawas pabrik
      { kind: 'desk', x: 1.8, z: 0.2, scale: 1.0 },
      { kind: 'chair', x: 1.8, z: 1.4, rotY: Math.PI },
      { kind: 'lamp', x: -4.8, z: -0.2 },
      { kind: 'lamp', x: 4.8, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'driver', x: -2.4, z: -0.2, rotY: -0.3, pose: 'working' },
      { kind: 'npc', id: 'engineer', x: 4.2, z: -1.6, rotY: -0.6, pose: 'explain' },
      { kind: 'npc', id: 'miller', x: -4.6, z: 1.2, rotY: 0.7, pose: 'working' },
    ],
  },
  warehouse: {
    width: 18.8, depth: 14.2, height: 5.2, wallColor: '#cbd5e1', floorColor: '#8d99a6', trimColor: '#475569', accentColor: '#3498db',
    props: [
      // Deretan rak logistik tinggi di dinding belakang
      { kind: 'shelf_rack', x: -6.4, z: -5.4, color: '#475569', scale: 1.12 },
      { kind: 'shelf_rack', x: -2.2, z: -5.4, color: '#475569', scale: 1.12 },
      { kind: 'shelf_rack', x: 2.2, z: -5.4, color: '#475569', scale: 1.12 },
      { kind: 'shelf_rack', x: 6.4, z: -5.4, color: '#475569', scale: 1.12 },
      // Lorong kiri (rak & karung)
      { kind: 'shelf_rack', x: -7.2, z: -1.2, rotY: Math.PI / 2, color: '#475569', scale: 1.05 },
      { kind: 'shelf_rack', x: -7.2, z: 2.6, rotY: Math.PI / 2, color: '#475569', scale: 1.05 },
      { kind: 'sacks', x: -4.2, z: -1.2, scale: 1.1 },
      { kind: 'sacks', x: -4.2, z: 2.6, scale: 1.05 },
      // Lorong kanan (peti, tong & papan kayu)
      { kind: 'crate', x: 6.4, z: -1.4, scale: 1.1 },
      { kind: 'crate', x: 6.4, z: 1.6, scale: 1.05 },
      { kind: 'barrel', x: 3.8, z: -1.6 },
      { kind: 'barrel', x: 3.8, z: 1.4 },
      { kind: 'lumber_stack', x: 4.8, z: 4.2, scale: 1.05 },
      // Pos penerimaan & pengiriman barang (tengah depan)
      { kind: 'desk', x: 0, z: 2.8, scale: 1.05 },
      { kind: 'chair', x: 0, z: 4.0, rotY: Math.PI },
      { kind: 'lamp', x: -4.6, z: -0.2 },
      { kind: 'lamp', x: 4.6, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'miller', x: -1.6, z: -0.4, rotY: 0.4, pose: 'working' },
      { kind: 'npc', id: 'driver', x: 1.8, z: 0.6, rotY: -0.7, pose: 'greet' },
      { kind: 'animal', id: 'cat', x: -2.4, z: 3.4, rotY: 0.9 },
    ],
  },
  garage: {
    width: 17.2, depth: 13.0, height: 4.8, wallColor: '#dbe4ea', floorColor: '#64748b', trimColor: '#1e293b', accentColor: '#e74c3c',
    props: [
      // Area servis & diagnostik kendaraan (belakang)
      { kind: 'workbench', x: -5.2, z: -4.6, scale: 1.1 },
      { kind: 'pump_panel', x: 0, z: -5.2, scale: 1.1 },
      { kind: 'pipe', x: 5.2, z: -4.2, scale: 1.1 },
      { kind: 'tool_rack', x: -7.2, z: -1.6, rotY: Math.PI / 2 },
      { kind: 'tool_rack', x: -7.2, z: 1.8, rotY: Math.PI / 2 },
      // Rak suku cadang & drum oli (kanan)
      { kind: 'shelf_rack', x: 6.4, z: -0.6, rotY: -Math.PI / 2, color: '#1e293b', scale: 1.08 },
      { kind: 'shelf_rack', x: 6.4, z: 3.0, rotY: -Math.PI / 2, color: '#1e293b', scale: 1.08 },
      { kind: 'barrel', x: 3.4, z: -3.6 },
      { kind: 'barrel', x: 3.8, z: 2.8 },
      // Peti alat & ruang tunggu pelanggan (kiri depan)
      { kind: 'crate', x: -5.2, z: 2.8, scale: 1.05 },
      { kind: 'desk', x: -1.6, z: 3.0, scale: 0.95 },
      { kind: 'chair', x: -1.6, z: 4.2, rotY: Math.PI },
      { kind: 'sofa', x: 1.6, z: 3.6, rotY: Math.PI, color: '#e74c3c' },
      { kind: 'lamp', x: -4.2, z: -0.2 },
      { kind: 'lamp', x: 4.2, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'driver', x: -1.8, z: -1.4, rotY: 0.25, pose: 'working' },
      { kind: 'npc', id: 'engineer', x: 1.8, z: -1.2, rotY: -0.45, pose: 'explain' },
      { kind: 'npc', id: 'buyer', x: 0.8, z: 1.8, rotY: -0.9, pose: 'greet' },
    ],
  },
  construction: {
    width: 17.6, depth: 13.2, height: 4.8, wallColor: '#e0b88a', floorColor: '#9ca3af', trimColor: '#d97706', accentColor: '#f97316',
    props: [
      // Area gambar proyek & papan rencana kerja (belakang)
      { kind: 'chalkboard', x: -3.2, z: -6.2, color: '#1e293b' },
      { kind: 'workbench', x: -4.6, z: -3.8, scale: 1.1 },
      { kind: 'desk', x: 0.6, z: -4.2, scale: 1.05 },
      { kind: 'chair', x: 0.6, z: -5.4 },
      // Gudang bahan bangunan (kayu, semen, peti perkakas)
      { kind: 'lumber_stack', x: 5.0, z: -4.2, scale: 1.08 },
      { kind: 'lumber_stack', x: 5.0, z: -1.4, scale: 1.0 },
      { kind: 'sacks', x: -5.4, z: 1.6, scale: 1.1 },
      { kind: 'sacks', x: -3.0, z: 3.4, scale: 1.05 },
      { kind: 'crate', x: -5.4, z: 3.8, scale: 1.0 },
      { kind: 'crate', x: 4.8, z: 3.6, scale: 1.05 },
      // Peralatan proyek & drum air adukan
      { kind: 'tool_rack', x: -7.4, z: -1.4, rotY: Math.PI / 2 },
      { kind: 'shelf_rack', x: 6.8, z: 1.6, rotY: -Math.PI / 2, color: '#d97706', scale: 1.0 },
      { kind: 'barrel', x: 2.2, z: 3.2 },
      { kind: 'pipe', x: 2.8, z: -1.8, scale: 0.95 },
      { kind: 'lamp', x: -4.4, z: -0.2 },
      { kind: 'lamp', x: 4.4, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'farmer', x: -2.0, z: -0.4, rotY: 0.3, pose: 'working' },
      { kind: 'npc', id: 'engineer', x: 1.4, z: -1.4, rotY: -0.6, pose: 'explain' },
      { kind: 'npc', id: 'miller', x: -1.2, z: 2.0, rotY: 0.8, pose: 'greet' },
    ],
  },
  restaurant: {
    width: 17.6, depth: 13.4, height: 4.6, wallColor: '#fff1e0', floorColor: '#a67449', trimColor: '#8d2f23', accentColor: '#e67e22',
    props: [
      // Dapur & bar saji belakang
      { kind: 'stove', x: -5.4, z: -5.4, scale: 1.05 },
      { kind: 'stove', x: -2.4, z: -5.4, scale: 1.05 },
      { kind: 'market_counter', x: 2.2, z: -3.6, color: '#c0392b', scale: 1.15 },
      { kind: 'shelf_rack', x: 6.4, z: -5.2, color: '#8d2f23', scale: 1.05 },
      { kind: 'barrel', x: 6.6, z: -1.8 },
      // Ruang makan utama (4 set meja & kursi)
      { kind: 'rug', x: 0, z: 1.2, color: '#c0392b', scale: 1.25 },
      { kind: 'table', x: -5.0, z: -0.4, color: '#8f5d32', scale: 0.95 },
      { kind: 'chair', x: -5.0, z: -1.6 },
      { kind: 'chair', x: -5.0, z: 0.8, rotY: Math.PI },
      { kind: 'table', x: 0, z: 0.6, color: '#8f5d32', scale: 1.0 },
      { kind: 'chair', x: -1.3, z: 0.6, rotY: Math.PI / 2 },
      { kind: 'chair', x: 1.3, z: 0.6, rotY: -Math.PI / 2 },
      { kind: 'table', x: 5.0, z: 0.6, color: '#8f5d32', scale: 0.95 },
      { kind: 'chair', x: 5.0, z: -0.6 },
      { kind: 'chair', x: 5.0, z: 1.8, rotY: Math.PI },
      { kind: 'table', x: -3.2, z: 3.4, color: '#8f5d32', scale: 0.92 },
      { kind: 'chair', x: -4.4, z: 3.4, rotY: Math.PI / 2 },
      { kind: 'chair', x: -2.0, z: 3.4, rotY: -Math.PI / 2 },
      { kind: 'plant_pot', x: -7.4, z: 4.4 },
      { kind: 'plant_pot', x: 7.4, z: 4.4 },
      { kind: 'lamp', x: -4.4, z: -0.2 },
      { kind: 'lamp', x: 4.4, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'vendor', x: 2.2, z: -2.2, rotY: 0.05, pose: 'greet' },
      { kind: 'npc', id: 'buyer', x: -2.2, z: 1.2, rotY: -0.7, pose: 'laugh' },
      { kind: 'npc', id: 'villager', x: 3.4, z: 2.4, rotY: -0.9, pose: 'explain' },
    ],
  },
  traditional_shop: {
    width: 15.6, depth: 12.2, height: 4.4, wallColor: '#f2dcb8', floorColor: '#9e7246', trimColor: '#6f4321', accentColor: '#d35400',
    props: [
      // Rak sembako belakang & meja kasir warung
      { kind: 'shelf_rack', x: -5.0, z: -4.8, color: '#6f4321', scale: 1.08 },
      { kind: 'shelf_rack', x: 5.0, z: -4.8, color: '#6f4321', scale: 1.08 },
      { kind: 'market_counter', x: 0, z: -3.2, color: '#8d4925', scale: 1.12 },
      // Karung beras, tong & peti barang (sisi kiri & kanan)
      { kind: 'sacks', x: -5.6, z: -1.2, scale: 1.1 },
      { kind: 'sacks', x: -5.6, z: 1.6, scale: 1.05 },
      { kind: 'barrel', x: -5.4, z: 3.8 },
      { kind: 'crate', x: 5.6, z: -1.2, scale: 1.05 },
      { kind: 'crate', x: 5.6, z: 1.6, scale: 1.0 },
      { kind: 'egg_basket', x: 3.6, z: -1.8 },
      // Area lesehan santai pembeli di tengah
      { kind: 'bamboo_mat', x: 0, z: 1.8, scale: 1.15 },
      { kind: 'low_table', x: 0, z: 1.8, color: '#d35400', scale: 1.05 },
      { kind: 'plant_pot', x: 6.2, z: 4.0 },
      { kind: 'plant_pot', x: -6.2, z: -4.8 },
      { kind: 'lamp', x: -3.8, z: -0.2 },
      { kind: 'lamp', x: 3.8, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'villager', x: 0, z: -4.2, rotY: 0.08, pose: 'explain' },
      { kind: 'npc', id: 'rice_farmer', x: -2.4, z: 0.4, rotY: 0.7, pose: 'greet' },
      { kind: 'animal', id: 'cat', x: 3.0, z: 2.8, rotY: -0.7 },
    ],
  },
  modern_store: {
    width: 17.2, depth: 13.0, height: 4.6, wallColor: '#f1f5f9', floorColor: '#dbe4ec', trimColor: '#1e3a5f', accentColor: '#0ea5e9',
    props: [
      // Area kasir & layanan pelanggan (kiri belakang)
      { kind: 'market_counter', x: -4.2, z: -4.0, color: '#0ea5e9', scale: 1.12 },
      { kind: 'desk', x: 4.6, z: -4.6, scale: 1.05 },
      { kind: 'chair', x: 4.6, z: -5.6 },
      // Lorong rak display modern (simetris & lega)
      { kind: 'shelf_rack', x: -4.8, z: -0.2, color: '#1e3a5f', scale: 1.05 },
      { kind: 'shelf_rack', x: -4.8, z: 3.2, color: '#1e3a5f', scale: 1.05 },
      { kind: 'shelf_rack', x: 4.8, z: -0.2, color: '#1e3a5f', scale: 1.05 },
      { kind: 'shelf_rack', x: 4.8, z: 3.2, color: '#1e3a5f', scale: 1.05 },
      // Etalase produk unggulan di tengah
      { kind: 'display_pedestal', x: -1.4, z: 0.6, color: '#0ea5e9' },
      { kind: 'display_pedestal', x: 1.4, z: 0.6, color: '#38bdf8' },
      // Rak dinding samping & tanaman
      { kind: 'bookshelf', x: -7.4, z: -2.0, rotY: Math.PI / 2 },
      { kind: 'bookshelf', x: 7.4, z: -2.0, rotY: -Math.PI / 2 },
      { kind: 'crate', x: 0, z: -4.6, scale: 0.9 },
      { kind: 'plant_pot', x: -7.2, z: 4.4 },
      { kind: 'plant_pot', x: 7.2, z: 4.4 },
      { kind: 'lamp', x: -4.2, z: -0.2 },
      { kind: 'lamp', x: 4.2, z: -0.2 },
    ],
    actors: [
      { kind: 'npc', id: 'buyer', x: -4.2, z: -2.6, rotY: 0.1, pose: 'greet' },
      { kind: 'npc', id: 'engineer', x: 0, z: 2.4, rotY: 0.2, pose: 'explain' },
      { kind: 'npc', id: 'vendor', x: 2.6, z: -1.4, rotY: -0.8, pose: 'working' },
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
