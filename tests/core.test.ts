import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildChunksFromEntities,
  createStarterProject,
  getChunkCoordinates,
  migrateWorldProject,
  parseWorldProjectJson,
  serializeWorldProject,
  validateWorldProject,
  WORLD_CHUNK_SIZE,
  WORLD_FORMAT,
  WORLD_SCHEMA_VERSION,
  type WorldEntity,
} from '../src/domain/project.ts'
import { ChunkStreamer } from '../src/engine/systems/ChunkSystem.ts'
import { CameraTimelineRunner } from '../src/engine/systems/CreatorSystem.ts'

describe('project schema & serialization', () => {
  it('computes chunk coordinates cleanly', () => {
    assert.deepEqual(getChunkCoordinates(0, 0, 32), [0, 0])
    assert.deepEqual(getChunkCoordinates(31.9, 32, 32), [0, 1])
    assert.deepEqual(getChunkCoordinates(-1, -33, 32), [-1, -2])
  })

  it('bumps chunk version only when entityIds change', () => {
    const e1: WorldEntity = { id: 'a.1', type: 'plant', asset: 'plant.tree.farm', position: [2, 0, 2] }
    const e2: WorldEntity = { id: 'a.2', type: 'plant', asset: 'plant.tree.farm', position: [4, 0, 4] }
    const first = buildChunksFromEntities([e1], WORLD_CHUNK_SIZE)
    assert.equal(first.length, 1)
    assert.equal(first[0]!.version, 1)

    const unchanged = buildChunksFromEntities([e1], WORLD_CHUNK_SIZE, first)
    assert.equal(unchanged[0]!.version, 1)

    const changed = buildChunksFromEntities([e1, e2], WORLD_CHUNK_SIZE, unchanged)
    assert.equal(changed[0]!.version, 2)
  })

  it('detects duplicate entity IDs and invalid coordinates', () => {
    const project = createStarterProject([
      { id: 'dup.1', type: 'plant', asset: 'plant.tree.farm', position: [0, 0, 0] },
      { id: 'dup.1', type: 'plant', asset: 'plant.tree.farm', position: [Number.NaN, 0, 0] },
    ])
    const errors = validateWorldProject(project)
    assert.ok(errors.some((e) => e.includes('Duplikat')))
    assert.ok(errors.some((e) => e.includes('Koordinat')))
  })

  it('migrates v1 project to v2 and preserves custom characters in JSON round-trip', () => {
    const rawV1 = {
      format: WORLD_FORMAT,
      version: 1,
      id: 'legacy-1',
      name: 'Desa Lama',
      entities: [{ id: 'tree.1', asset: 'plant.tree.farm', position: [1, 0, 2] }],
      locations: [{ id: 'farmstead', name: 'Utama', description: 'Pusat', position: [0, 0, 0] }],
      activeLocationId: 'farmstead',
    }
    const migrated = migrateWorldProject(rawV1)
    assert.ok(migrated)
    assert.equal(migrated.version, WORLD_SCHEMA_VERSION)
    assert.equal(migrated.chunks.length, 1)

    migrated.characters = {
      overrides: {},
      custom: [{ id: 'custom_budi', label: 'Budi', role: 'Petani', profile: { name: 'Budi' } }],
    }
    const json = serializeWorldProject(migrated)
    const parsed = parseWorldProjectJson(json)
    assert.equal(parsed.errors.length, 0)
    assert.ok(parsed.project?.characters?.custom.length === 1)
  })

  it('backfills starter vehicles once for old v2 projects without vehicles', () => {
    const oldV2 = createStarterProject([
      { id: 'tree.1', type: 'plant', asset: 'plant.tree.farm', position: [0, 0, 0] },
    ])
    const fallback: WorldEntity[] = [
      { id: 'vehicle.tractor.1', type: 'vehicle', asset: 'vehicle.cartoon.tractor', position: [-6, 0, 12] },
    ]
    const migrated = migrateWorldProject(oldV2, fallback)
    assert.ok(migrated)
    assert.equal(migrated.entities.filter((e) => e.type === 'vehicle').length, 1)
  })
})

describe('ChunkStreamer hysteresis', () => {
  it('loads nearby chunks and unloads only beyond unloadRadius', () => {
    const loaded = new Set<string>()
    const entities: WorldEntity[] = [
      { id: 'near', type: 'plant', asset: 'plant.tree.farm', position: [2, 0, 2] },       // chunk 0,0
      { id: 'far', type: 'plant', asset: 'plant.tree.farm', position: [120, 0, 2] },      // chunk 3,0
    ]
    const streamer = new ChunkStreamer(
      entities,
      {
        loadEntity: (e) => { loaded.add(e.id) },
        unloadEntity: (id) => { loaded.delete(id) },
      },
      { loadRadius: 1, unloadRadius: 2, chunkSize: 32 },
    )

    streamer.update(0, 0, true)
    assert.equal(loaded.has('near'), true)
    assert.equal(loaded.has('far'), false)

    // Move to chunk 2,0 -> near is distance 2 (<= unloadRadius), stays loaded; far is distance 1 (loads)
    streamer.update(70, 0)
    assert.equal(loaded.has('near'), true)
    assert.equal(loaded.has('far'), true)

    // Move to chunk 3,0 -> near is distance 3 (> unloadRadius), unloads
    streamer.update(105, 0)
    assert.equal(loaded.has('near'), false)
    assert.equal(loaded.has('far'), true)
  })
})

describe('CameraTimelineRunner', () => {
  it('interpolates smoothly between keyframes and completes', () => {
    const runner = new CameraTimelineRunner([
      { id: 'k1', label: 'Shot 1', position: [0, 0, 0], target: [0, 0, 0], duration: 1 },
      { id: 'k2', label: 'Shot 2', position: [10, 4, 0], target: [2, 1, 0], duration: 2 },
    ])

    const mid = runner.step(1)
    assert.equal(mid.done, false)
    assert.equal(mid.position[0], 5)
    assert.equal(mid.position[1], 2)

    const end = runner.step(1.2)
    assert.equal(end.done, true)
    assert.equal(end.position[0], 10)
    assert.equal(end.target[0], 2)
  })
})
