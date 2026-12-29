import type { HouseCatalogItem, HouseCategory } from './types'

export const HOUSE_CATEGORY_TABS: Array<{ id: HouseCategory; label: string }> = [
  { id: 'wall', label: 'Dinding' },
  { id: 'opening', label: 'Pintu & Jendela' },
  { id: 'interior', label: 'Interior' },
  { id: 'roof', label: 'Teras & Atap' },
  { id: 'yard', label: 'Halaman' },
]

export const HOUSE_CATALOG: HouseCatalogItem[] = [
  // ---- 1. DINDING ----
  {
    id: 'wall.full',
    name: 'Dinding 2m',
    category: 'wall',
    defaultColor: '#f5efe2',
    size: [2, 2.8, 0.24],
    draggable: true,
  },
  {
    id: 'wall.half',
    name: 'Dinding 1m',
    category: 'wall',
    defaultColor: '#f5efe2',
    size: [1, 2.8, 0.24],
    draggable: true,
  },
  {
    id: 'wall.low',
    name: 'Partisi Rendah',
    category: 'wall',
    defaultColor: '#cbd5e1',
    size: [2, 1.25, 0.22],
    draggable: true,
  },
  {
    id: 'wall.pillar',
    name: 'Tiang Sudut',
    category: 'wall',
    defaultColor: '#e2dcd0',
    size: [0.34, 2.8, 0.34],
  },
  {
    id: 'wall.floor_tile',
    name: 'Lantai Keramik',
    category: 'wall',
    defaultColor: '#ebe5d8',
    size: [2, 0.14, 2],
    draggable: true,
  },

  // ---- 2. PINTU & JENDELA ----
  {
    id: 'opening.door_main',
    name: 'Pintu Utama',
    category: 'opening',
    defaultColor: '#a97142',
    size: [1.1, 2.15, 0.28],
  },
  {
    id: 'opening.door_room',
    name: 'Pintu Kamar',
    category: 'opening',
    defaultColor: '#c9a682',
    size: [0.95, 2.1, 0.26],
  },
  {
    id: 'opening.door_sliding',
    name: 'Pintu Kaca',
    category: 'opening',
    defaultColor: '#3f4752',
    size: [2, 2.15, 0.28],
  },
  {
    id: 'opening.window_wide',
    name: 'Jendela Lebar',
    category: 'opening',
    defaultColor: '#f8fafc',
    size: [1.6, 1.15, 0.28],
  },
  {
    id: 'opening.window_small',
    name: 'Jendela Kecil',
    category: 'opening',
    defaultColor: '#f8fafc',
    size: [0.85, 0.85, 0.28],
  },

  // ---- 3. INTERIOR ----
  // Ruang Tamu & Kerja
  {
    id: 'int.sofa',
    name: 'Sofa',
    category: 'interior',
    subGroup: 'Ruang Tamu',
    defaultColor: '#4c7ea8',
    size: [2.1, 0.88, 0.92],
  },
  {
    id: 'int.chair',
    name: 'Kursi',
    category: 'interior',
    subGroup: 'Ruang Tamu',
    defaultColor: '#a97142',
    size: [0.62, 0.92, 0.62],
  },
  {
    id: 'int.coffee_table',
    name: 'Meja Tamu',
    category: 'interior',
    subGroup: 'Ruang Tamu',
    defaultColor: '#b58454',
    size: [1.2, 0.48, 0.72],
  },
  {
    id: 'int.desk',
    name: 'Meja Kerja',
    category: 'interior',
    subGroup: 'Ruang Tamu',
    defaultColor: '#a97142',
    size: [1.6, 0.82, 0.78],
  },
  {
    id: 'int.bookshelf',
    name: 'Rak Buku',
    category: 'interior',
    subGroup: 'Ruang Tamu',
    defaultColor: '#8d5b36',
    size: [1.4, 2.0, 0.42],
  },
  {
    id: 'int.rug',
    name: 'Karpet',
    category: 'interior',
    subGroup: 'Ruang Tamu',
    defaultColor: '#c04b3e',
    size: [2.4, 0.05, 1.6],
  },

  // Kamar Tidur
  {
    id: 'int.bed',
    name: 'Tempat Tidur',
    category: 'interior',
    subGroup: 'Kamar Tidur',
    defaultColor: '#5b8dc4',
    size: [1.55, 0.9, 2.15],
  },
  {
    id: 'int.wardrobe',
    name: 'Lemari Baju',
    category: 'interior',
    subGroup: 'Kamar Tidur',
    defaultColor: '#9c6a43',
    size: [1.5, 2.1, 0.62],
  },
  {
    id: 'int.nightstand',
    name: 'Nakas & Lampu',
    category: 'interior',
    subGroup: 'Kamar Tidur',
    defaultColor: '#a97142',
    size: [0.55, 0.88, 0.5],
  },

  // Dapur
  {
    id: 'int.kitchen_counter',
    name: 'Meja Dapur',
    category: 'interior',
    subGroup: 'Dapur',
    defaultColor: '#f5efe2',
    size: [1.8, 0.92, 0.68],
  },
  {
    id: 'int.stove',
    name: 'Kompor',
    category: 'interior',
    subGroup: 'Dapur',
    defaultColor: '#cbd5e1',
    size: [0.82, 0.92, 0.66],
  },
  {
    id: 'int.fridge',
    name: 'Kulkas',
    category: 'interior',
    subGroup: 'Dapur',
    defaultColor: '#e2e8f0',
    size: [0.82, 1.88, 0.72],
  },

  // Kamar Mandi (termasuk Kloset Duduk & Kloset Jongkok)
  {
    id: 'int.toilet_sit',
    name: 'Kloset Duduk',
    category: 'interior',
    subGroup: 'Kamar Mandi',
    defaultColor: '#f8fafc',
    size: [0.52, 0.86, 0.74],
  },
  {
    id: 'int.toilet_squat',
    name: 'Kloset Jongkok',
    category: 'interior',
    subGroup: 'Kamar Mandi',
    defaultColor: '#f8fafc',
    size: [0.68, 0.24, 0.82],
  },
  {
    id: 'int.sink',
    name: 'Wastafel',
    category: 'interior',
    subGroup: 'Kamar Mandi',
    defaultColor: '#f8fafc',
    size: [0.64, 0.98, 0.5],
  },
  {
    id: 'int.shower',
    name: 'Bak / Shower',
    category: 'interior',
    subGroup: 'Kamar Mandi',
    defaultColor: '#93c5fd',
    size: [1.1, 2.05, 1.1],
  },
  {
    id: 'int.bathtub',
    name: 'Bathtub',
    category: 'interior',
    subGroup: 'Kamar Mandi',
    defaultColor: '#f8fafc',
    size: [0.9, 0.58, 1.65],
  },

  // ---- 4. TERAS & ATAP ----
  {
    id: 'roof.terrace_floor',
    name: 'Lantai Teras',
    category: 'roof',
    defaultColor: '#b58454',
    size: [2, 0.22, 2],
    draggable: true,
    defaultLevel: 0,
  },
  {
    id: 'roof.terrace_pillar',
    name: 'Tiang Teras',
    category: 'roof',
    defaultColor: '#f5efe2',
    size: [0.24, 2.8, 0.24],
    defaultLevel: 0,
  },
  {
    id: 'roof.terrace_rail',
    name: 'Pagar Teras',
    category: 'roof',
    defaultColor: '#f5efe2',
    size: [2, 0.95, 0.14],
    draggable: true,
    defaultLevel: 0,
  },
  {
    id: 'roof.flat',
    name: 'Atap Datar',
    category: 'roof',
    defaultColor: '#64748b',
    size: [2.1, 0.24, 2.1],
    draggable: true,
    defaultLevel: 1,
  },
  {
    id: 'roof.slope',
    name: 'Atap Miring',
    category: 'roof',
    defaultColor: '#c04b3e',
    size: [2.2, 1.1, 2.2],
    defaultLevel: 1,
  },
  {
    id: 'roof.gable',
    name: 'Atap Pelana',
    category: 'roof',
    defaultColor: '#d97757',
    size: [4.2, 1.85, 2.4],
    defaultLevel: 1,
  },

  // ---- 5. HALAMAN & HIASAN ----
  {
    id: 'yard.paving',
    name: 'Jalan Paving',
    category: 'yard',
    defaultColor: '#94a3b8',
    size: [2, 0.08, 2],
    draggable: true,
  },
  {
    id: 'yard.grass_patch',
    name: 'Rumput Taman',
    category: 'yard',
    defaultColor: '#4cc36b',
    size: [2, 0.08, 2],
    draggable: true,
  },
  {
    id: 'yard.pot_flower',
    name: 'Pot Bunga',
    category: 'yard',
    defaultColor: '#d97757',
    size: [0.62, 0.85, 0.62],
  },
  {
    id: 'yard.bush',
    name: 'Semak Hias',
    category: 'yard',
    defaultColor: '#3cb35e',
    size: [1.1, 0.78, 1.1],
  },
  {
    id: 'yard.tree',
    name: 'Pohon Taman',
    category: 'yard',
    defaultColor: '#2ecc71',
    size: [1.8, 3.8, 1.8],
  },
  {
    id: 'yard.fence',
    name: 'Pagar Halaman',
    category: 'yard',
    defaultColor: '#f5efe2',
    size: [2, 1.05, 0.16],
    draggable: true,
  },
  {
    id: 'yard.garden_lamp',
    name: 'Lampu Taman',
    category: 'yard',
    defaultColor: '#3f4752',
    size: [0.32, 1.85, 0.32],
  },
]

const CATALOG_MAP = new Map<string, HouseCatalogItem>(HOUSE_CATALOG.map((item) => [item.id, item]))

export function findHouseAsset(assetId: string): HouseCatalogItem | undefined {
  return CATALOG_MAP.get(assetId)
}
