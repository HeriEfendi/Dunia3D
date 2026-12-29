import type { HousePlan, HousePiece } from './types'
import { HOUSE_WALL_HEIGHT } from './types'

const PRICE_BY_ID: Record<string, number> = {
  'wall.full': 450_000,
  'wall.half': 240_000,
  'wall.low': 280_000,
  'wall.pillar': 180_000,
  'wall.floor_tile': 320_000,
  'opening.door_main': 1_650_000,
  'opening.door_room': 950_000,
  'opening.door_sliding': 2_400_000,
  'opening.window_wide': 1_100_000,
  'opening.window_small': 620_000,
  'int.sofa': 3_200_000,
  'int.chair': 450_000,
  'int.coffee_table': 850_000,
  'int.desk': 1_250_000,
  'int.bookshelf': 1_400_000,
  'int.rug': 520_000,
  'int.bed': 3_800_000,
  'int.wardrobe': 2_600_000,
  'int.nightstand': 480_000,
  'int.kitchen_counter': 2_100_000,
  'int.stove': 1_350_000,
  'int.fridge': 3_600_000,
  'int.toilet_sit': 1_450_000,
  'int.toilet_squat': 480_000,
  'int.sink': 780_000,
  'int.shower': 2_200_000,
  'int.bathtub': 3_400_000,
  'roof.terrace_floor': 420_000,
  'roof.terrace_pillar': 310_000,
  'roof.terrace_rail': 380_000,
  'roof.flat': 550_000,
  'roof.slope': 720_000,
  'roof.gable': 1_450_000,
  'yard.paving': 220_000,
  'yard.grass_patch': 95_000,
  'yard.pot_flower': 120_000,
  'yard.bush': 160_000,
  'yard.tree': 450_000,
  'yard.fence': 260_000,
  'yard.garden_lamp': 580_000,
}

export function getHouseAssetPrice(assetId: string): number {
  return PRICE_BY_ID[assetId] ?? 250_000
}

export function computeHouseBudget(pieces: HousePiece[]): number {
  let total = 0
  for (const p of pieces) total += getHouseAssetPrice(p.assetId)
  return total
}

export function formatRupiah(amount: number): string {
  if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`
  if (amount >= 1_000) return `Rp ${Math.round(amount / 1_000)} rb`
  return `Rp ${amount}`
}

let seq = 1
function p(
  assetId: string,
  category: HousePiece['category'],
  x: number,
  z: number,
  rotY = 0,
  color = '#f5efe2',
  level: HousePiece['level'] = 0,
): HousePiece {
  return {
    id: `tpl_${seq++}`,
    assetId,
    category,
    x,
    y: level * HOUSE_WALL_HEIGHT,
    z,
    rotY,
    color,
    level,
  }
}

/** Starter minimalist 10x20 m house template ready to edit, paint, or explore. */
export function createStarterHousePlan(): HousePlan {
  seq = 1
  const pieces: HousePiece[] = []

  // Indoor floor tiles (6x8 m footprint: x = -2..2, z = -3..3)
  for (const fx of [-2, 0, 2]) {
    for (const fz of [-3, -1, 1, 3]) {
      pieces.push(p('wall.floor_tile', 'wall', fx, fz, 0, '#ebe5d8'))
    }
  }

  // Outer walls
  for (const wx of [-2, 0, 2]) {
    pieces.push(p('wall.full', 'wall', wx, -4, 0, '#f5efe2'))
  }
  pieces.push(p('wall.full', 'wall', -2, 4, 0, '#f5efe2'))
  pieces.push(p('wall.full', 'wall', 2, 4, 0, '#f5efe2'))
  pieces.push(p('opening.door_main', 'opening', 0, 4, 0, '#a97142'))

  for (const wz of [-3, -1, 1, 3]) {
    pieces.push(p('wall.full', 'wall', -3, wz, Math.PI / 2, '#f5efe2'))
    pieces.push(p('wall.full', 'wall', 3, wz, Math.PI / 2, '#f5efe2'))
  }

  // Windows
  pieces.push(p('opening.window_wide', 'opening', -2, 4.08, 0, '#f8fafc'))
  pieces.push(p('opening.window_wide', 'opening', 2, 4.08, 0, '#f8fafc'))
  pieces.push(p('opening.window_wide', 'opening', 3.08, 1, Math.PI / 2, '#f8fafc'))

  // Living room
  pieces.push(p('int.rug', 'interior', -1, 1.5, 0, '#c04b3e'))
  pieces.push(p('int.sofa', 'interior', -1.8, 1.5, Math.PI / 2, '#4c7ea8'))
  pieces.push(p('int.coffee_table', 'interior', -0.4, 1.5, 0, '#b58454'))
  pieces.push(p('int.bookshelf', 'interior', 2.4, 2.2, -Math.PI / 2, '#8d5b36'))

  // Bedroom
  pieces.push(p('int.bed', 'interior', -1.6, -2.5, 0, '#5b8dc4'))
  pieces.push(p('int.nightstand', 'interior', -0.4, -3.2, 0, '#a97142'))
  pieces.push(p('int.wardrobe', 'interior', 2.3, -3.2, 0, '#9c6a43'))

  // Kitchen
  pieces.push(p('int.kitchen_counter', 'interior', 1.4, -1.2, 0, '#f5efe2'))
  pieces.push(p('int.stove', 'interior', 2.4, -1.2, 0, '#cbd5e1'))
  pieces.push(p('int.fridge', 'interior', 2.4, 0.0, -Math.PI / 2, '#e2e8f0'))

  // Bathroom corner (kloset duduk + wastafel + shower)
  pieces.push(p('wall.low', 'wall', -1.5, -0.5, 0, '#cbd5e1'))
  pieces.push(p('int.toilet_sit', 'interior', -2.3, -0.9, 0, '#f8fafc'))
  pieces.push(p('int.sink', 'interior', -1.6, -0.9, 0, '#f8fafc'))

  // Front terrace
  for (const tx of [-2, 0, 2]) {
    pieces.push(p('roof.terrace_floor', 'roof', tx, 5.2, 0, '#b58454', 0))
  }
  pieces.push(p('roof.terrace_pillar', 'roof', -2.8, 6.0, 0, '#f5efe2', 0))
  pieces.push(p('roof.terrace_pillar', 'roof', 2.8, 6.0, 0, '#f5efe2', 0))
  pieces.push(p('roof.terrace_rail', 'roof', -2.0, 6.1, 0, '#f5efe2', 0))
  pieces.push(p('roof.terrace_rail', 'roof', 2.0, 6.1, 0, '#f5efe2', 0))

  // Roof (level 1 = sits cleanly atop walls)
  for (const rz of [-3, -1, 1, 3]) {
    pieces.push(p('roof.gable', 'roof', -1, rz, 0, '#d97757', 1))
    pieces.push(p('roof.gable', 'roof', 1, rz, 0, '#d97757', 1))
  }

  // Yard: paving path, garden lamps, pots & tree
  for (const pz of [7, 9]) {
    pieces.push(p('yard.paving', 'yard', 0, pz, 0, '#94a3b8'))
  }
  pieces.push(p('yard.garden_lamp', 'yard', -1.6, 6.8, 0, '#3f4752'))
  pieces.push(p('yard.garden_lamp', 'yard', 1.6, 6.8, 0, '#3f4752'))
  pieces.push(p('yard.pot_flower', 'yard', -2.6, 5.0, 0, '#d97757'))
  pieces.push(p('yard.pot_flower', 'yard', 2.6, 5.0, 0, '#d97757'))
  pieces.push(p('yard.tree', 'yard', -3.6, 7.6, 0, '#2ecc71'))
  pieces.push(p('yard.bush', 'yard', 3.4, 7.4, 0, '#3cb35e'))

  return {
    version: 1,
    name: 'Rumah Minimalis 10×20',
    lotWidth: 10,
    lotDepth: 20,
    wallHeight: HOUSE_WALL_HEIGHT,
    groundColor: '#76c46c',
    pieces,
    updatedAt: new Date().toISOString(),
  }
}
