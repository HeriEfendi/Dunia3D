import type * as THREE from 'three'
import type { ActorBody, WorldObstacles } from '../../engine/systems/CollisionSystem'
import type { ForestWildlifeSystem } from './wildlife'

export type WorldZoneId =
  | 'farmstead'
  | 'terraces'
  | 'orchard'
  | 'mill'
  | 'market'
  | 'irrigation'
  | 'city'
  | 'forest'

export interface WorldZoneDef {
  id: WorldZoneId
  name: string
  description: string
  center: [number, number]
  /** Offset from center where the player lands on instant travel (dry ground). */
  spawnOffset: [number, number]
  /** Primary accent color used for distant low-poly silhouette & UI badge. */
  accentColor: string
  silhouetteColor: number
}

export interface ZoneRuntimeEntry {
  id: WorldZoneId
  detail: THREE.Object3D
  silhouette: THREE.Object3D
  obstacles?: WorldObstacles
  actors?: ActorBody[]
  wildlife?: ForestWildlifeSystem
  update?: (delta: number, playerX?: number, playerZ?: number) => void
  onActiveChange?: (active: boolean) => void
}
