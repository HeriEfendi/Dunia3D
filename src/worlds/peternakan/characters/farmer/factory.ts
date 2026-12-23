import type * as THREE from 'three'
import { createRosterCharacter } from '../../../characters/roster'

/** Roblox-LEGO style farmer preset from the shared 10-character roster. Forward is +Z. */
export async function createFarmer(onProgress?: (label: string, fraction: number) => void): Promise<THREE.Group> {
  onProgress?.('Menyiapkan Pak Tani', 0.5)
  const farmer = createRosterCharacter('farmer')
  onProgress?.('Pak Tani siap', 1)
  return farmer
}
