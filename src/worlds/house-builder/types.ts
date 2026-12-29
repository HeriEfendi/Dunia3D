export type HouseCategory = 'wall' | 'opening' | 'interior' | 'roof' | 'yard'

export type HouseTool = 'place' | 'select' | 'paint' | 'erase'

export type HouseLevel = 0 | 1 | 2 // 0 = Lantai 1, 1 = Lantai 2, 2 = Atap

export interface HousePiece {
  id: string
  assetId: string
  category: HouseCategory
  x: number
  y: number
  z: number
  rotY: number
  color: string
  level: HouseLevel
}

export interface HousePlan {
  version: 1
  name: string
  lotWidth: number
  lotDepth: number
  wallHeight: number
  groundColor: string
  pieces: HousePiece[]
  updatedAt: string
}

export interface HouseCatalogItem {
  id: string
  name: string
  category: HouseCategory
  subGroup?: string
  defaultColor: string
  /** Optional width/depth hint for ghost snapping & UI */
  size: [number, number, number]
  /** Allows click-and-drag continuous drawing (walls, paving, grass) */
  draggable?: boolean
  defaultLevel?: HouseLevel
}

export interface HousePaintColor {
  name: string
  hex: string
}

export const HOUSE_STORAGE_KEY = 'dunia3d.houseBuilder.plan.v1'
export const HOUSE_WALL_HEIGHT = 2.8

export const HOUSE_PAINT_COLORS: HousePaintColor[] = [
  { name: 'Krem', hex: '#f5efe2' },
  { name: 'Putih', hex: '#f8fafc' },
  { name: 'Abu Muda', hex: '#cbd5e1' },
  { name: 'Biru Pastel', hex: '#93c5fd' },
  { name: 'Hijau Sage', hex: '#86c59c' },
  { name: 'Kuning Mentega', hex: '#f7dc6f' },
  { name: 'Terracotta', hex: '#d97757' },
  { name: 'Kayu Hangat', hex: '#a97142' },
  { name: 'Merah Bata', hex: '#c04b3e' },
  { name: 'Navy', hex: '#334e68' },
  { name: 'Arang', hex: '#3f4752' },
]

export const HOUSE_LOT_PRESETS: Array<{ label: string; w: number; d: number }> = [
  { label: '8 × 12 m', w: 8, d: 12 },
  { label: '10 × 20 m', w: 10, d: 20 },
  { label: '14 × 18 m', w: 14, d: 18 },
  { label: '16 × 24 m', w: 16, d: 24 },
]

export function createEmptyHousePlan(lotWidth = 10, lotDepth = 20): HousePlan {
  return {
    version: 1,
    name: 'Rumah Impianku',
    lotWidth,
    lotDepth,
    wallHeight: HOUSE_WALL_HEIGHT,
    groundColor: '#76c46c',
    pieces: [],
    updatedAt: new Date().toISOString(),
  }
}

export function loadSavedHousePlan(): HousePlan | null {
  try {
    const raw = window.localStorage.getItem(HOUSE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<HousePlan>
    if (parsed?.version !== 1 || !Array.isArray(parsed.pieces)) return null
    return {
      version: 1,
      name: typeof parsed.name === 'string' ? parsed.name : 'Rumah Impianku',
      lotWidth: Number(parsed.lotWidth) || 10,
      lotDepth: Number(parsed.lotDepth) || 20,
      wallHeight: Number(parsed.wallHeight) || HOUSE_WALL_HEIGHT,
      groundColor: typeof parsed.groundColor === 'string' ? parsed.groundColor : '#76c46c',
      pieces: parsed.pieces,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function saveHousePlanLocal(plan: HousePlan): void {
  try {
    plan.updatedAt = new Date().toISOString()
    window.localStorage.setItem(HOUSE_STORAGE_KEY, JSON.stringify(plan))
  } catch { /* ignore quota errors */ }
}
