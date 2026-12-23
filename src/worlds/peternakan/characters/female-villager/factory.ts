import type * as THREE from 'three'
import { createRosterCharacter } from '../../../characters/roster'

/** Roblox-LEGO style female farmer preset from the shared 10-character roster. Forward is +Z. */
export async function createFemaleVillager(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  onProgress?.('Menyiapkan Bu Ani', 0.5)
  const villager = createRosterCharacter('villager')
  onProgress?.('Bu Ani siap', 1)
  return villager
}
