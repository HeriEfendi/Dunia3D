import Dexie, { type EntityTable } from 'dexie'
import { migrateWorldProject, type WorldEntity, type WorldProject } from '../domain/project'

class DuniaDatabase extends Dexie {
  projects!: EntityTable<WorldProject, 'id'>

  constructor() {
    super('dunia3d')
    this.version(1).stores({ projects: 'id, name, updatedAt' })
  }
}

export const database = new DuniaDatabase()

export async function saveProject(project: WorldProject): Promise<void> {
  await database.projects.put({ ...project, updatedAt: new Date().toISOString() })
}

export async function loadProject(id: string, fallbackEntities: WorldEntity[] = []): Promise<WorldProject | undefined> {
  const raw = await database.projects.get(id)
  if (!raw) return undefined
  return migrateWorldProject(raw, fallbackEntities)
}
