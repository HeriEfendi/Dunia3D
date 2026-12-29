import * as THREE from 'three'
import { addCartoonBox, solidMat } from '../../assets/animals/cartoon'
import { createTreeVariety } from '../peternakan/plants/Tree'
import type { HousePiece } from './types'

const GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0xa6dcfa,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.16,
  roughness: 0.18,
  transparent: true,
  opacity: 0.72,
})

const LAMP_GLOW_MAT = new THREE.MeshStandardMaterial({
  color: 0xfff3c4,
  emissive: 0xf5b041,
  emissiveIntensity: 1.4,
  roughness: 0.25,
})

function makePaintMat(color: string, roughness = 0.62): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 })
}

/**
 * Builds a single modular cartoon house piece resting cleanly at y = 0.
 * Stores `userData.paintableMaterial` so re-painting is instant without geometry rebuild.
 */
export function buildHousePieceMesh(piece: HousePiece): THREE.Group {
  const g = new THREE.Group()
  g.name = `HousePiece_${piece.id}`
  const mainMat = makePaintMat(piece.color)
  const darkTrim = solidMat('#4b5563', 0.62)
  const woodDark = solidMat('#6f4a2d', 0.66)
  const woodLight = solidMat('#b98b60', 0.64)
  const whiteMat = solidMat('#f8fafc', 0.56)
  const metalMat = solidMat('#94a3b8', 0.32, 0.72)
  const waterMat = solidMat('#38bdf8', 0.22)

  switch (piece.assetId) {
    // ---- 1. DINDING ----
    case 'wall.full':
      addCartoonBox(g, 2.0, 2.8, 0.22, 1, 0.025, mainMat, 0, 1.4, 0)
      addCartoonBox(g, 2.02, 0.12, 0.25, 1, 0.015, woodDark, 0, 0.06, 0, false, true)
      break
    case 'wall.half':
      addCartoonBox(g, 1.0, 2.8, 0.22, 1, 0.025, mainMat, 0, 1.4, 0)
      addCartoonBox(g, 1.02, 0.12, 0.25, 1, 0.015, woodDark, 0, 0.06, 0, false, true)
      break
    case 'wall.low':
      addCartoonBox(g, 2.0, 1.25, 0.2, 1, 0.03, mainMat, 0, 0.625, 0)
      addCartoonBox(g, 2.04, 0.08, 0.26, 1, 0.02, woodLight, 0, 1.27, 0, false, true)
      break
    case 'wall.pillar':
      addCartoonBox(g, 0.34, 2.8, 0.34, 1, 0.04, mainMat, 0, 1.4, 0)
      addCartoonBox(g, 0.42, 0.16, 0.42, 1, 0.03, woodDark, 0, 0.08, 0, false, true)
      break
    case 'wall.floor_tile':
      addCartoonBox(g, 1.98, 0.12, 1.98, 1, 0.015, mainMat, 0, 0.06, 0, false, true)
      break

    // ---- 2. PINTU & JENDELA ----
    case 'opening.door_main':
      addCartoonBox(g, 1.16, 2.22, 0.28, 1, 0.02, woodDark, 0, 1.11, 0)
      addCartoonBox(g, 0.98, 2.08, 0.12, 1, 0.02, mainMat, 0, 1.06, 0)
      addCartoonBox(g, 0.07, 0.07, 0.22, 1, 0.02, solidMat('#f1c40f', 0.35, 0.7), 0.34, 1.02, 0, false, false)
      break
    case 'opening.door_room':
      addCartoonBox(g, 0.98, 2.12, 0.26, 1, 0.02, whiteMat, 0, 1.06, 0)
      addCartoonBox(g, 0.84, 2.0, 0.1, 1, 0.02, mainMat, 0, 1.02, 0)
      addCartoonBox(g, 0.06, 0.06, 0.2, 1, 0.02, metalMat, 0.28, 1.0, 0, false, false)
      break
    case 'opening.door_sliding':
      addCartoonBox(g, 2.02, 2.18, 0.26, 1, 0.02, mainMat, 0, 1.09, 0)
      addCartoonBox(g, 0.86, 1.94, 0.06, 1, 0.01, GLASS_MAT, -0.45, 1.08, 0, false, false)
      addCartoonBox(g, 0.86, 1.94, 0.06, 1, 0.01, GLASS_MAT, 0.45, 1.08, 0, false, false)
      addCartoonBox(g, 0.06, 0.32, 0.12, 1, 0.015, metalMat, 0.04, 1.08, 0.08, false, false)
      break
    case 'opening.window_wide':
      addCartoonBox(g, 1.62, 1.18, 0.26, 1, 0.025, mainMat, 0, 1.5, 0)
      addCartoonBox(g, 1.4, 0.96, 0.1, 1, 0.01, GLASS_MAT, 0, 1.5, 0, false, false)
      addCartoonBox(g, 0.07, 0.98, 0.18, 1, 0.01, mainMat, 0, 1.5, 0, false, false)
      addCartoonBox(g, 1.42, 0.06, 0.18, 1, 0.01, mainMat, 0, 1.5, 0, false, false)
      break
    case 'opening.window_small':
      addCartoonBox(g, 0.88, 0.88, 0.26, 1, 0.025, mainMat, 0, 1.68, 0)
      addCartoonBox(g, 0.68, 0.68, 0.1, 1, 0.01, GLASS_MAT, 0, 1.68, 0, false, false)
      addCartoonBox(g, 0.06, 0.7, 0.18, 1, 0.01, mainMat, 0, 1.68, 0, false, false)
      break

    // ---- 3. INTERIOR: RUANG TAMU & KERJA ----
    case 'int.sofa':
      addCartoonBox(g, 2.08, 0.36, 0.9, 1, 0.06, mainMat, 0, 0.2, 0)
      addCartoonBox(g, 2.08, 0.56, 0.24, 1, 0.06, mainMat, 0, 0.58, -0.33)
      addCartoonBox(g, 0.24, 0.44, 0.88, 1, 0.05, mainMat, -0.92, 0.46, 0)
      addCartoonBox(g, 0.24, 0.44, 0.88, 1, 0.05, mainMat, 0.92, 0.46, 0)
      addCartoonBox(g, 0.76, 0.14, 0.66, 2, 0.05, mainMat, -0.4, 0.42, 0.06)
      addCartoonBox(g, 0.76, 0.14, 0.66, 2, 0.05, mainMat, 0.4, 0.42, 0.06)
      break
    case 'int.chair':
      addCartoonBox(g, 0.56, 0.08, 0.56, 1, 0.025, mainMat, 0, 0.44, 0)
      addCartoonBox(g, 0.54, 0.5, 0.08, 1, 0.025, mainMat, 0, 0.7, -0.24)
      for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]] as const) {
        addCartoonBox(g, 0.07, 0.42, 0.07, 1, 0.015, woodDark, lx, 0.21, lz)
      }
      break
    case 'int.coffee_table':
      addCartoonBox(g, 1.24, 0.1, 0.72, 1, 0.03, mainMat, 0, 0.42, 0)
      for (const [lx, lz] of [[-0.5, -0.26], [0.5, -0.26], [-0.5, 0.26], [0.5, 0.26]] as const) {
        addCartoonBox(g, 0.08, 0.4, 0.08, 1, 0.015, woodDark, lx, 0.2, lz)
      }
      break
    case 'int.desk':
      addCartoonBox(g, 1.62, 0.1, 0.78, 1, 0.03, mainMat, 0, 0.78, 0)
      addCartoonBox(g, 0.1, 0.75, 0.7, 1, 0.02, woodDark, -0.72, 0.375, 0)
      addCartoonBox(g, 0.1, 0.75, 0.7, 1, 0.02, woodDark, 0.72, 0.375, 0)
      addCartoonBox(g, 0.48, 0.08, 0.32, 1, 0.02, whiteMat, -0.35, 0.87, 0.02, false, false)
      break
    case 'int.bookshelf':
      addCartoonBox(g, 1.44, 2.02, 0.42, 1, 0.03, mainMat, 0, 1.01, 0)
      for (const sy of [0.46, 0.96, 1.46]) {
        addCartoonBox(g, 1.26, 0.05, 0.38, 1, 0.01, woodLight, 0, sy, 0.04, false, false)
        addCartoonBox(g, 0.22, 0.32, 0.24, 1, 0.02, solidMat('#e74c3c', 0.6), -0.4, sy + 0.18, 0.06, false, false)
        addCartoonBox(g, 0.2, 0.32, 0.24, 1, 0.02, solidMat('#3498db', 0.6), -0.1, sy + 0.18, 0.06, false, false)
        addCartoonBox(g, 0.24, 0.32, 0.24, 1, 0.02, solidMat('#f1c40f', 0.6), 0.26, sy + 0.18, 0.06, false, false)
      }
      break
    case 'int.rug':
      addCartoonBox(g, 2.4, 0.04, 1.6, 1, 0.015, mainMat, 0, 0.025, 0, false, true)
      addCartoonBox(g, 1.9, 0.045, 1.15, 1, 0.01, solidMat('#f5efe2', 0.86), 0, 0.028, 0, false, true)
      break

    // ---- 3. INTERIOR: KAMAR TIDUR ----
    case 'int.bed':
      addCartoonBox(g, 1.54, 0.32, 2.16, 1, 0.04, woodDark, 0, 0.16, 0)
      addCartoonBox(g, 1.42, 0.28, 2.02, 1, 0.07, whiteMat, 0, 0.42, 0)
      addCartoonBox(g, 1.46, 0.3, 1.38, 1, 0.07, mainMat, 0, 0.44, 0.28)
      addCartoonBox(g, 0.88, 0.18, 0.46, 2, 0.07, whiteMat, 0, 0.62, -0.68)
      addCartoonBox(g, 1.58, 0.92, 0.12, 1, 0.04, woodDark, 0, 0.46, -1.04)
      break
    case 'int.wardrobe':
      addCartoonBox(g, 1.52, 2.12, 0.62, 1, 0.035, mainMat, 0, 1.06, 0)
      addCartoonBox(g, 0.04, 1.92, 0.04, 1, 0.01, woodDark, 0, 1.06, 0.31, false, false)
      addCartoonBox(g, 0.06, 0.24, 0.06, 1, 0.015, metalMat, -0.1, 1.08, 0.33, false, false)
      addCartoonBox(g, 0.06, 0.24, 0.06, 1, 0.015, metalMat, 0.1, 1.08, 0.33, false, false)
      break
    case 'int.nightstand':
      addCartoonBox(g, 0.54, 0.52, 0.48, 1, 0.03, mainMat, 0, 0.26, 0)
      addCartoonBox(g, 0.14, 0.2, 0.14, 1, 0.02, darkTrim, 0, 0.62, 0, false, false)
      addCartoonBox(g, 0.3, 0.22, 0.3, 2, 0.08, LAMP_GLOW_MAT, 0, 0.82, 0, false, false)
      break

    // ---- 3. INTERIOR: DAPUR ----
    case 'int.kitchen_counter':
      addCartoonBox(g, 1.8, 0.84, 0.66, 1, 0.03, mainMat, 0, 0.42, 0)
      addCartoonBox(g, 1.84, 0.08, 0.72, 1, 0.02, solidMat('#e2e8f0', 0.42), 0, 0.88, 0)
      addCartoonBox(g, 0.52, 0.05, 0.42, 1, 0.015, metalMat, -0.4, 0.93, 0, false, false)
      addCartoonBox(g, 0.05, 0.2, 0.05, 1, 0.015, metalMat, -0.4, 1.0, -0.18, false, false)
      break
    case 'int.stove':
      addCartoonBox(g, 0.82, 0.84, 0.66, 1, 0.03, mainMat, 0, 0.42, 0)
      addCartoonBox(g, 0.84, 0.08, 0.68, 1, 0.02, darkTrim, 0, 0.88, 0)
      for (const [bx, bz] of [[-0.2, -0.14], [0.2, -0.14], [-0.2, 0.14], [0.2, 0.14]] as const) {
        addCartoonBox(g, 0.2, 0.04, 0.2, 2, 0.06, solidMat('#1f2937', 0.4), bx, 0.94, bz, false, false)
      }
      addCartoonBox(g, 0.58, 0.36, 0.05, 1, 0.015, GLASS_MAT, 0, 0.44, 0.33, false, false)
      break
    case 'int.fridge':
      addCartoonBox(g, 0.84, 1.88, 0.72, 1, 0.06, mainMat, 0, 0.94, 0)
      addCartoonBox(g, 0.8, 0.03, 0.04, 1, 0.01, darkTrim, 0, 1.18, 0.36, false, false)
      addCartoonBox(g, 0.06, 0.34, 0.06, 1, 0.015, metalMat, -0.28, 1.44, 0.39, false, false)
      addCartoonBox(g, 0.06, 0.42, 0.06, 1, 0.015, metalMat, -0.28, 0.84, 0.39, false, false)
      break

    // ---- 3. INTERIOR: KAMAR MANDI ----
    case 'int.toilet_sit':
      // Kloset duduk: tangki belakang + mangkuk oval + dudukan
      addCartoonBox(g, 0.46, 0.48, 0.22, 1, 0.05, mainMat, 0, 0.64, -0.24)
      addCartoonBox(g, 0.3, 0.38, 0.34, 1, 0.06, mainMat, 0, 0.19, 0.06)
      addCartoonBox(g, 0.44, 0.18, 0.52, 2, 0.07, mainMat, 0, 0.4, 0.12)
      addCartoonBox(g, 0.32, 0.06, 0.36, 2, 0.04, waterMat, 0, 0.48, 0.14, false, false)
      addCartoonBox(g, 0.1, 0.04, 0.06, 1, 0.015, metalMat, 0, 0.9, -0.24, false, false)
      break
    case 'int.toilet_squat':
      // Kloset jongkok: pijakan bertekstur + lubang cekungan keramik
      addCartoonBox(g, 0.68, 0.16, 0.82, 1, 0.04, mainMat, 0, 0.08, 0, false, true)
      addCartoonBox(g, 0.28, 0.08, 0.54, 2, 0.04, solidMat('#cbd5e1', 0.4), 0, 0.16, 0.02, false, false)
      addCartoonBox(g, 0.18, 0.05, 0.3, 2, 0.03, solidMat('#334155', 0.5), 0, 0.18, 0.04, false, false)
      addCartoonBox(g, 0.14, 0.04, 0.34, 1, 0.02, solidMat('#94a3b8', 0.6), -0.22, 0.175, 0.02, false, false)
      addCartoonBox(g, 0.14, 0.04, 0.34, 1, 0.02, solidMat('#94a3b8', 0.6), 0.22, 0.175, 0.02, false, false)
      break
    case 'int.sink':
      addCartoonBox(g, 0.22, 0.72, 0.2, 1, 0.04, mainMat, 0, 0.36, -0.06)
      addCartoonBox(g, 0.64, 0.18, 0.48, 2, 0.05, mainMat, 0, 0.78, 0)
      addCartoonBox(g, 0.46, 0.06, 0.32, 2, 0.03, waterMat, 0, 0.86, 0.02, false, false)
      addCartoonBox(g, 0.06, 0.18, 0.06, 1, 0.015, metalMat, 0, 0.94, -0.16, false, false)
      addCartoonBox(g, 0.06, 0.05, 0.14, 1, 0.015, metalMat, 0, 1.0, -0.1, false, false)
      break
    case 'int.shower':
      addCartoonBox(g, 1.12, 0.14, 1.12, 1, 0.03, whiteMat, 0, 0.07, 0, false, true)
      addCartoonBox(g, 1.08, 1.92, 0.06, 1, 0.01, GLASS_MAT, 0, 1.04, -0.52, false, false)
      addCartoonBox(g, 0.06, 1.92, 1.08, 1, 0.01, GLASS_MAT, -0.52, 1.04, 0, false, false)
      addCartoonBox(g, 0.08, 0.35, 0.08, 1, 0.02, metalMat, 0, 1.8, -0.44, false, false)
      addCartoonBox(g, 0.22, 0.06, 0.22, 1, 0.02, metalMat, 0, 1.98, -0.32, false, false)
      break
    case 'int.bathtub':
      addCartoonBox(g, 0.92, 0.56, 1.66, 2, 0.1, mainMat, 0, 0.28, 0)
      addCartoonBox(g, 0.68, 0.08, 1.38, 2, 0.06, waterMat, 0, 0.54, 0, false, false)
      addCartoonBox(g, 0.08, 0.2, 0.08, 1, 0.02, metalMat, 0, 0.64, -0.7, false, false)
      break

    // ---- 4. TERAS & ATAP ----
    case 'roof.terrace_floor':
      addCartoonBox(g, 2.0, 0.22, 2.0, 1, 0.025, mainMat, 0, 0.11, 0, true, true)
      break
    case 'roof.terrace_pillar':
      addCartoonBox(g, 0.24, 2.8, 0.24, 1, 0.03, mainMat, 0, 1.4, 0)
      addCartoonBox(g, 0.36, 0.16, 0.36, 1, 0.025, woodDark, 0, 0.08, 0, false, true)
      break
    case 'roof.terrace_rail':
      addCartoonBox(g, 2.0, 0.09, 0.12, 1, 0.02, mainMat, 0, 0.9, 0)
      addCartoonBox(g, 2.0, 0.08, 0.1, 1, 0.02, mainMat, 0, 0.18, 0)
      for (const px of [-0.9, -0.45, 0, 0.45, 0.9]) {
        addCartoonBox(g, 0.09, 0.88, 0.09, 1, 0.015, mainMat, px, 0.48, 0)
      }
      break
    case 'roof.flat':
      addCartoonBox(g, 2.1, 0.24, 2.1, 1, 0.03, mainMat, 0, 0.12, 0, true, true)
      break
    case 'roof.slope': {
      const slope = addCartoonBox(g, 2.2, 0.22, 2.4, 1, 0.03, mainMat, 0, 0.56, 0, true, true)
      slope.rotation.x = 0.38
      break
    }
    case 'roof.gable': {
      const left = addCartoonBox(g, 2.55, 0.2, 2.4, 1, 0.03, mainMat, -1.04, 0.82, 0, true, true)
      left.rotation.z = 0.62
      const right = addCartoonBox(g, 2.55, 0.2, 2.4, 1, 0.03, mainMat, 1.04, 0.82, 0, true, true)
      right.rotation.z = -0.62
      addCartoonBox(g, 0.24, 0.22, 2.44, 1, 0.03, darkTrim, 0, 1.48, 0)
      break
    }

    // ---- 5. HALAMAN & HIASAN ----
    case 'yard.paving':
      addCartoonBox(g, 1.96, 0.07, 1.96, 1, 0.02, mainMat, 0, 0.035, 0, false, true)
      addCartoonBox(g, 0.88, 0.08, 0.88, 1, 0.02, solidMat('#cbd5e1', 0.82), -0.45, 0.04, -0.45, false, true)
      addCartoonBox(g, 0.88, 0.08, 0.88, 1, 0.02, solidMat('#cbd5e1', 0.82), 0.45, 0.04, 0.45, false, true)
      break
    case 'yard.grass_patch':
      addCartoonBox(g, 1.98, 0.08, 1.98, 1, 0.02, mainMat, 0, 0.04, 0, false, true)
      break
    case 'yard.pot_flower':
      addCartoonBox(g, 0.48, 0.36, 0.48, 1, 0.05, mainMat, 0, 0.18, 0)
      addCartoonBox(g, 0.38, 0.28, 0.38, 2, 0.1, solidMat('#2ecc71', 0.65), 0, 0.46, 0, false, false)
      addCartoonBox(g, 0.16, 0.16, 0.16, 2, 0.06, solidMat('#f1c40f', 0.5), 0.1, 0.64, 0.08, false, false)
      addCartoonBox(g, 0.14, 0.14, 0.14, 2, 0.05, solidMat('#ff7eb9', 0.5), -0.1, 0.62, -0.06, false, false)
      break
    case 'yard.bush': {
      const bush = createTreeVariety('bush', 0.88)
      g.add(bush)
      break
    }
    case 'yard.tree': {
      const tree = createTreeVariety('oak', 0.72)
      g.add(tree)
      break
    }
    case 'yard.fence':
      addCartoonBox(g, 2.0, 0.1, 0.1, 1, 0.02, mainMat, 0, 0.82, 0)
      addCartoonBox(g, 2.0, 0.1, 0.1, 1, 0.02, mainMat, 0, 0.42, 0)
      addCartoonBox(g, 0.14, 1.04, 0.14, 1, 0.02, mainMat, -0.92, 0.52, 0)
      addCartoonBox(g, 0.14, 1.04, 0.14, 1, 0.02, mainMat, 0.92, 0.52, 0)
      break
    case 'yard.garden_lamp':
      addCartoonBox(g, 0.12, 1.55, 0.12, 1, 0.02, mainMat, 0, 0.775, 0)
      addCartoonBox(g, 0.34, 0.12, 0.34, 1, 0.03, mainMat, 0, 1.82, 0)
      addCartoonBox(g, 0.24, 0.28, 0.24, 1, 0.04, LAMP_GLOW_MAT, 0, 1.66, 0, false, false)
      break

    default:
      addCartoonBox(g, 1.0, 1.0, 1.0, 1, 0.05, mainMat, 0, 0.5, 0)
  }

  g.userData.pieceId = piece.id
  g.userData.paintableMaterial = mainMat
  return g
}
