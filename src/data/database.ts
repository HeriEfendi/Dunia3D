import Dexie, { type EntityTable } from 'dexie'
import { migrateWorldProject, type WorldChunk, type WorldEntity, type WorldProject } from '../domain/project'

export interface PersistedChunkRecord extends WorldChunk {
  key: string
  projectId: string
  version: number
  updatedAt: string
}

class DuniaDatabase extends Dexie {
  projects!: EntityTable<WorldProject, 'id'>
  chunks!: EntityTable<PersistedChunkRecord, 'key'>

  constructor() {
    super('dunia3d')
    this.version(1).stores({ projects: 'id, name, updatedAt' })
    this.version(2).stores({
      projects: 'id, name, updatedAt',
      chunks: 'key, projectId, id, updatedAt',
    })
  }
}

export const database = new DuniaDatabase()

export async function saveProjectChunks(projectId: string, chunks: WorldChunk[]): Promise<void> {
  const now = new Date().toISOString()
  const records: PersistedChunkRecord[] = chunks.map((chunk) => ({
    ...chunk,
    key: `${projectId}:${chunk.id}`,
    projectId,
    version: chunk.version ?? 1,
    updatedAt: chunk.updatedAt ?? now,
  }))
  await database.transaction('rw', database.chunks, async () => {
    await database.chunks.where('projectId').equals(projectId).delete()
    if (records.length) await database.chunks.bulkPut(records)
  })
}

export async function loadProjectChunks(projectId: string): Promise<WorldChunk[]> {
  const records = await database.chunks.where('projectId').equals(projectId).toArray()
  return records.map(({ key: _k, projectId: _p, ...chunk }) => chunk)
}

export async function saveProject(project: WorldProject): Promise<void> {
  const updatedAt = new Date().toISOString()
  await database.projects.put({ ...project, updatedAt })
  await saveProjectChunks(project.id, project.chunks)
}

export async function loadProject(id: string, fallbackEntities: WorldEntity[] = []): Promise<WorldProject | undefined> {
  const raw = await database.projects.get(id)
  if (!raw) return undefined
  const migrated = migrateWorldProject(raw, fallbackEntities)
  if (!migrated) return undefined
  const savedChunks = await loadProjectChunks(id)
  if (savedChunks.length && !migrated.chunks.length) {
    migrated.chunks = savedChunks
  }
  return migrated
}
