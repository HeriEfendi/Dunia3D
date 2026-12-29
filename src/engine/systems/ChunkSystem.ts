import {
  getChunkCoordinates,
  getChunkId,
  WORLD_CHUNK_SIZE,
  type WorldEntity,
} from '../../domain/project.ts'

export interface ChunkStreamStats {
  loadedChunks: number
  totalChunks: number
  loadedEntities: number
  totalEntities: number
  playerChunk: [number, number]
}

export interface ChunkStreamCallbacks {
  loadEntity: (entity: WorldEntity) => void
  unloadEntity: (entityId: string) => void
}

/**
 * Lightweight chunk streaming manager with load/unload hysteresis.
 * Runs in O(1) when the player stays within the same chunk coordinate.
 */
export class ChunkStreamer {
  private readonly chunkSize: number
  private readonly loadRadius: number
  private readonly unloadRadius: number
  private readonly callbacks: ChunkStreamCallbacks
  private readonly entitiesById = new Map<string, WorldEntity>()
  private readonly chunkEntities = new Map<string, Set<string>>()
  private readonly loadedChunks = new Set<string>()
  private readonly loadedEntityIds = new Set<string>()
  private lastChunkKey = ''
  private lastPlayerChunk: [number, number] = [0, 0]

  constructor(
    entities: WorldEntity[],
    callbacks: ChunkStreamCallbacks,
    options?: { chunkSize?: number; loadRadius?: number; unloadRadius?: number },
  ) {
    this.callbacks = callbacks
    this.chunkSize = options?.chunkSize ?? WORLD_CHUNK_SIZE
    this.loadRadius = options?.loadRadius ?? 2
    this.unloadRadius = Math.max(this.loadRadius + 1, options?.unloadRadius ?? 3)
    for (const entity of entities) this.indexEntity(entity)
  }

  private indexEntity(entity: WorldEntity): string {
    const [cx, cz] = getChunkCoordinates(entity.position[0], entity.position[2], this.chunkSize)
    const chunkId = getChunkId(cx, cz)
    entity.chunkId = chunkId
    this.entitiesById.set(entity.id, entity)
    let bucket = this.chunkEntities.get(chunkId)
    if (!bucket) {
      bucket = new Set()
      this.chunkEntities.set(chunkId, bucket)
    }
    bucket.add(entity.id)
    return chunkId
  }

  /** Reconciles loaded chunks around (x, z). Cheap early-out unless crossing a chunk boundary. */
  update(x: number, z: number, force = false): boolean {
    const [pcx, pcz] = getChunkCoordinates(x, z, this.chunkSize)
    const key = `${pcx},${pcz}`
    if (!force && key === this.lastChunkKey) return false
    this.lastChunkKey = key
    this.lastPlayerChunk = [pcx, pcz]

    let changed = false

    // Load chunks inside loadRadius
    for (const [chunkId, ids] of this.chunkEntities) {
      const sampleId = ids.values().next().value
      if (!sampleId) continue
      const sample = this.entitiesById.get(sampleId)
      if (!sample) continue
      const [cx, cz] = getChunkCoordinates(sample.position[0], sample.position[2], this.chunkSize)
      const dist = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz))
      if (dist <= this.loadRadius && !this.loadedChunks.has(chunkId)) {
        this.loadedChunks.add(chunkId)
        changed = true
        for (const id of ids) {
          if (this.loadedEntityIds.has(id)) continue
          const entity = this.entitiesById.get(id)
          if (!entity) continue
          this.loadedEntityIds.add(id)
          this.callbacks.loadEntity(entity)
        }
      }
    }

    // Unload chunks beyond unloadRadius (hysteresis prevents border thrashing)
    for (const chunkId of [...this.loadedChunks]) {
      const ids = this.chunkEntities.get(chunkId)
      if (!ids || !ids.size) {
        this.loadedChunks.delete(chunkId)
        changed = true
        continue
      }
      const sampleId = ids.values().next().value
      const sample = sampleId ? this.entitiesById.get(sampleId) : undefined
      if (!sample) continue
      const [cx, cz] = getChunkCoordinates(sample.position[0], sample.position[2], this.chunkSize)
      const dist = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz))
      if (dist > this.unloadRadius) {
        this.loadedChunks.delete(chunkId)
        changed = true
        for (const id of ids) {
          if (!this.loadedEntityIds.has(id)) continue
          this.loadedEntityIds.delete(id)
          this.callbacks.unloadEntity(id)
        }
      }
    }

    return changed
  }

  registerEntity(entity: WorldEntity, loadImmediately = true): void {
    const chunkId = this.indexEntity(entity)
    if (loadImmediately) {
      this.loadedChunks.add(chunkId)
      this.loadedEntityIds.add(entity.id)
    }
  }

  moveEntity(entity: WorldEntity): void {
    const prev = this.entitiesById.get(entity.id)
    const oldChunkId = prev?.chunkId
    const [cx, cz] = getChunkCoordinates(entity.position[0], entity.position[2], this.chunkSize)
    const newChunkId = getChunkId(cx, cz)
    entity.chunkId = newChunkId
    this.entitiesById.set(entity.id, entity)
    if (oldChunkId && oldChunkId !== newChunkId) {
      const oldBucket = this.chunkEntities.get(oldChunkId)
      if (oldBucket) {
        oldBucket.delete(entity.id)
        if (!oldBucket.size) {
          this.chunkEntities.delete(oldChunkId)
          this.loadedChunks.delete(oldChunkId)
        }
      }
      let newBucket = this.chunkEntities.get(newChunkId)
      if (!newBucket) {
        newBucket = new Set()
        this.chunkEntities.set(newChunkId, newBucket)
      }
      newBucket.add(entity.id)
      if (this.loadedEntityIds.has(entity.id)) {
        this.loadedChunks.add(newChunkId)
      }
    }
  }

  unregisterEntity(entityId: string): void {
    const entity = this.entitiesById.get(entityId)
    if (!entity) return
    if (entity.chunkId) {
      const bucket = this.chunkEntities.get(entity.chunkId)
      if (bucket) {
        bucket.delete(entityId)
        if (!bucket.size) {
          this.chunkEntities.delete(entity.chunkId)
          this.loadedChunks.delete(entity.chunkId)
        }
      }
    }
    this.entitiesById.delete(entityId)
    this.loadedEntityIds.delete(entityId)
  }

  isEntityLoaded(entityId: string): boolean {
    return this.loadedEntityIds.has(entityId)
  }

  getStats(): ChunkStreamStats {
    return {
      loadedChunks: this.loadedChunks.size,
      totalChunks: this.chunkEntities.size,
      loadedEntities: this.loadedEntityIds.size,
      totalEntities: this.entitiesById.size,
      playerChunk: this.lastPlayerChunk,
    }
  }
}
