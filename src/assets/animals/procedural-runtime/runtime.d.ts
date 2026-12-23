import type * as THREE from 'three'

export interface ProceduralHorse {
  readonly object: THREE.Group
  readonly position: THREE.Vector3
  readonly gears: Record<string, number>
  move(options?: { speed?: number; heading?: number; gait?: string }): this
  stop(): this
  moveTo(point: THREE.Vector3 | null, options?: { speed?: number }): this
  update(dt: number): this
  dispose(): void
}

export type ProceduralFarmSpecies = 'cat' | 'chicken' | 'cow' | 'dog' | 'goat' | 'horse' | 'sheep'

export function createProceduralAnimal(speciesId: ProceduralFarmSpecies, options?: {
  seed?: number
  variant?: string
  quality?: 'hero' | 'high' | 'medium' | 'low' | 'crowd'
}): Promise<ProceduralHorse>

export function createHorse(options?: {
  seed?: number
  variant?: string
  quality?: 'hero' | 'high' | 'medium' | 'low' | 'crowd'
}): Promise<ProceduralHorse>

export function createDog(options?: {
  seed?: number
  variant?: string
  quality?: 'hero' | 'high' | 'medium' | 'low' | 'crowd'
}): Promise<ProceduralHorse>
