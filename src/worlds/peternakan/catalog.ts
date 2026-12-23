import type { EntityKind, WorldEntityData } from '../../domain/project'

export interface PlaceableAssetDef {
  asset: string
  label: string
  category: 'plant' | 'building' | 'animal'
  type: EntityKind
  defaultScale?: number
  defaultData?: WorldEntityData
}

export const PETERNAKAN_CATALOG: PlaceableAssetDef[] = [
  // Tumbuhan
  { asset: 'plant.tree.farm', label: 'Pohon', category: 'plant', type: 'plant', defaultScale: 1.05, defaultData: { collider: { kind: 'circle', radius: 0.55 } } },

  // Bangunan
  { asset: 'building.barn', label: 'Lumbung', category: 'building', type: 'building', defaultData: { collider: { kind: 'box', halfW: 5, halfD: 4 } } },
  { asset: 'building.silo', label: 'Silo', category: 'building', type: 'building', defaultData: { collider: { kind: 'circle', radius: 1.9 } } },
  { asset: 'building.farmhouse', label: 'Rumah', category: 'building', type: 'building', defaultData: { collider: { kind: 'box', halfW: 3.5, halfD: 3 } } },
  { asset: 'building.chicken-coop', label: 'Kandang Ayam', category: 'building', type: 'building', defaultData: { collider: { kind: 'box', halfW: 1.3, halfD: 1.0 } } },
  { asset: 'building.windmill', label: 'Kincir Angin', category: 'building', type: 'building', defaultData: { collider: { kind: 'circle', radius: 1.5 } } },

  // Hewan
  { asset: 'animal.cartoon.cow', label: 'Sapi', category: 'animal', type: 'animal', defaultData: { species: 'cow', speed: 0.85, hop: false } },
  { asset: 'animal.cartoon.buffalo', label: 'Kerbau', category: 'animal', type: 'animal', defaultData: { species: 'buffalo', speed: 0.65, hop: false } },
  { asset: 'animal.cartoon.sheep', label: 'Domba', category: 'animal', type: 'animal', defaultData: { species: 'sheep', speed: 1.0, hop: true } },
  { asset: 'animal.cartoon.goat', label: 'Kambing', category: 'animal', type: 'animal', defaultData: { species: 'goat', speed: 0.95, hop: true } },
  { asset: 'animal.cartoon.horse', label: 'Kuda', category: 'animal', type: 'animal', defaultData: { species: 'horse', speed: 0.9, hop: false } },
  { asset: 'animal.cartoon.dog', label: 'Anjing', category: 'animal', type: 'animal', defaultData: { species: 'dog', speed: 1.25, hop: true } },
  { asset: 'animal.cartoon.cat', label: 'Kucing', category: 'animal', type: 'animal', defaultData: { species: 'cat', speed: 0.72, hop: false } },
  { asset: 'animal.cartoon.rabbit', label: 'Kelinci', category: 'animal', type: 'animal', defaultData: { species: 'rabbit', speed: 1.35, hop: true } },
  { asset: 'animal.cartoon.chicken', label: 'Ayam', category: 'animal', type: 'animal', defaultData: { species: 'chicken', speed: 1.4, hop: true } },
  { asset: 'animal.cartoon.rooster', label: 'Ayam Jago', category: 'animal', type: 'animal', defaultData: { species: 'chicken', speed: 1.25, hop: true } },
  { asset: 'animal.cartoon.chick', label: 'Anak Ayam', category: 'animal', type: 'animal', defaultData: { species: 'chick', speed: 1.5, hop: true } },
  { asset: 'animal.cartoon.duck', label: 'Bebek', category: 'animal', type: 'animal', defaultData: { species: 'duck', speed: 0.65, hop: false } },
  { asset: 'animal.cartoon.goose', label: 'Angsa', category: 'animal', type: 'animal', defaultData: { species: 'goose', speed: 0.55, hop: false } },
]

export function findCatalogAsset(assetId: string): PlaceableAssetDef | undefined {
  return PETERNAKAN_CATALOG.find((item) => item.asset === assetId)
}
