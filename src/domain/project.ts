export type EntityKind = 'building' | 'plant' | 'animal' | 'npc' | 'vehicle'

export interface SerializedCharacterState {
  overrides: Record<string, unknown>
  custom: unknown[]
}

export interface WaterArea {
  x: number
  z: number
  radius: number
}

export interface WorldEntityData {
  species?: string
  vehicleKind?: string
  color?: string
  region?: [number, number, number, number]
  waterArea?: WaterArea
  speed?: number
  hop?: boolean
  baseY?: number
  collider?: { kind: 'circle'; radius: number } | { kind: 'box'; halfW: number; halfD: number }
}

export interface WorldEntity {
  id: string
  type: EntityKind
  asset: string
  position: [number, number, number]
  rotationY?: number
  scale?: number
  variant?: number
  seed?: number
  chunkId?: string
  data?: WorldEntityData
}

export interface WorldChunk {
  id: string
  coordinates: [number, number]
  entityIds: string[]
  version?: number
  updatedAt?: string
}

export interface WorldLocation {
  id: string
  name: string
  description: string
  position: [number, number, number]
}

export interface WorldProject {
  format: 'dunia3d-world'
  version: 2
  id: string
  name: string
  updatedAt: string
  activeLocationId: string
  locations: WorldLocation[]
  chunks: WorldChunk[]
  entities: WorldEntity[]
  characters?: SerializedCharacterState
}

export const WORLD_FORMAT = 'dunia3d-world' as const
export const WORLD_SCHEMA_VERSION = 2 as const
export const WORLD_CHUNK_SIZE = 32

export function getChunkCoordinates(x: number, z: number, chunkSize = WORLD_CHUNK_SIZE): [number, number] {
  return [Math.floor(x / chunkSize), Math.floor(z / chunkSize)]
}

export function getChunkId(cx: number, cz: number): string {
  return `chunk.${cx}.${cz}`
}

export function buildChunksFromEntities(
  entities: WorldEntity[],
  chunkSize = WORLD_CHUNK_SIZE,
  previousChunks: WorldChunk[] = [],
): WorldChunk[] {
  const prevById = new Map(previousChunks.map((chunk) => [chunk.id, chunk]))
  const map = new Map<string, WorldChunk>()
  const now = new Date().toISOString()
  for (const entity of entities) {
    const [cx, cz] = getChunkCoordinates(entity.position[0], entity.position[2], chunkSize)
    const id = getChunkId(cx, cz)
    entity.chunkId = id
    let chunk = map.get(id)
    if (!chunk) {
      const prev = prevById.get(id)
      chunk = { id, coordinates: [cx, cz], entityIds: [], version: prev?.version ?? 1, updatedAt: prev?.updatedAt ?? now }
      map.set(id, chunk)
    }
    chunk.entityIds.push(entity.id)
  }
  const result = [...map.values()].sort((a, b) => a.id.localeCompare(b.id))
  for (const chunk of result) {
    const prev = prevById.get(chunk.id)
    if (!prev) {
      chunk.version = 1
      chunk.updatedAt = now
    } else if (prev.entityIds.join('|') !== chunk.entityIds.join('|')) {
      chunk.version = (prev.version ?? 1) + 1
      chunk.updatedAt = now
    }
  }
  return result
}

export function validateWorldProject(project: WorldProject): string[] {
  const errors: string[] = []
  if (project.format !== WORLD_FORMAT) errors.push(`Format tidak dikenal: ${String(project.format)}`)
  if (project.version !== WORLD_SCHEMA_VERSION) errors.push(`Versi skema tidak sesuai: ${String(project.version)}`)
  if (!project.id) errors.push('Project id kosong')
  if (!project.locations.some((loc) => loc.id === project.activeLocationId)) {
    errors.push(`activeLocationId '${project.activeLocationId}' tidak ada di locations`)
  }
  const seen = new Set<string>()
  for (const entity of project.entities) {
    if (!entity.id) errors.push('Ditemukan entity tanpa id')
    else if (seen.has(entity.id)) errors.push(`Duplikat entity id: ${entity.id}`)
    else seen.add(entity.id)
    if (!entity.position.every(Number.isFinite)) {
      errors.push(`Koordinat tidak valid pada entity '${entity.id}'`)
    }
  }
  return errors
}

export const STARTER_LOCATIONS: WorldLocation[] = [
  { id: 'farmstead', name: 'Peternakan Utama', description: 'Lumbung, rumah, kandang ayam, dan 39 hewan ternak.', position: [0, 0, 2] },
  { id: 'terraces', name: 'Sawah Terasering', description: 'Terasering padi berair, gubuk bambu, dan kerbau.', position: [-72, 0, -38] },
  { id: 'orchard', name: 'Kebun Sayur & Buah', description: 'Rumah kaca, bedengan sayur, pohon buah, dan sarang lebah.', position: [58, 0, 0] },
  { id: 'mill', name: 'Gudang & Penggilingan', description: 'Gudang giling, silo kembar, jemuran padi, dan truk.', position: [0, 0, -61] },
  { id: 'market', name: 'Pasar Tani & Distribusi', description: 'Kios berkanopi warna-warni, peti panen, dan area bongkar.', position: [60, 0, 52] },
  { id: 'irrigation', name: 'Area Irigasi & Sungai', description: 'Kincir air, jembatan lengkung, sungai, dan dermaga.', position: [-60, 0, 40] },
  { id: 'city', name: 'Kota Dunia3D', description: 'Kota besar berisi 17 bangunan: RS, lab, restoran, toko tradisional & modern, sekolah, museum, pabrik, pusat antariksa & lainnya.', position: [180, 0, 12] },
  { id: 'forest', name: 'Hutan Berburu', description: 'Hutan pinus & pos penjaga untuk berburu satwa liar dari kelinci hingga binatang buas.', position: [-152, 0, 0] },
  { id: 'pond', name: 'Tepi Kolam', description: 'Area tenang dengan bebek & angsa di air.', position: [13, 0, -15] },
  { id: 'windmill', name: 'Kincir Angin', description: 'Menara kincir di sisi utara peternakan.', position: [-3, 0, -20] },
]

export const starterProject: WorldProject = {
  format: WORLD_FORMAT,
  version: WORLD_SCHEMA_VERSION,
  id: 'starter-farm',
  name: 'Peternakan Dunia',
  updatedAt: new Date().toISOString(),
  activeLocationId: 'farmstead',
  locations: STARTER_LOCATIONS,
  chunks: [],
  entities: [],
}

export function createStarterProject(entities: WorldEntity[]): WorldProject {
  const cloned = structuredClone(entities)
  const chunks = buildChunksFromEntities(cloned)
  return {
    ...structuredClone(starterProject),
    updatedAt: new Date().toISOString(),
    chunks,
    entities: cloned,
  }
}

/** Migrate persisted project records from v1 to the v2 typed-entity schema. */
export function migrateWorldProject(raw: unknown, fallbackEntities: WorldEntity[] = []): WorldProject | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  if (record.format !== WORLD_FORMAT || typeof record.id !== 'string') return undefined

  const version = Number(record.version ?? 1)
  if (version === 1) {
    const rawEntities = Array.isArray(record.entities) && record.entities.length > 0
      ? (record.entities as WorldEntity[])
      : structuredClone(fallbackEntities)
    const entities = rawEntities.map((item) => ({
      ...item,
      type: (item.type || 'prop') as EntityKind,
    }))
    const locations = Array.isArray(record.locations) && record.locations.length > 0
      ? (record.locations as WorldLocation[])
      : structuredClone(STARTER_LOCATIONS)
    const activeLocationId = typeof record.activeLocationId === 'string' && locations.some((l) => l.id === record.activeLocationId)
      ? record.activeLocationId
      : locations[0]!.id
    return {
      format: WORLD_FORMAT,
      version: WORLD_SCHEMA_VERSION,
      id: record.id,
      name: typeof record.name === 'string' ? record.name : 'Peternakan Dunia',
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date().toISOString(),
      activeLocationId,
      locations,
      chunks: buildChunksFromEntities(entities),
      entities,
    }
  }

  if (version === WORLD_SCHEMA_VERSION) {
    const project = record as unknown as WorldProject
    const locations = [...project.locations]
    for (const defLoc of STARTER_LOCATIONS) {
      if (!locations.some((loc) => loc.id === defLoc.id)) locations.push(structuredClone(defLoc))
    }
    if (!project.entities.length && fallbackEntities.length) {
      const cloned = structuredClone(fallbackEntities)
      return { ...project, locations, chunks: buildChunksFromEntities(cloned), entities: cloned }
    }
    const entities = [...project.entities]
    let chunks = project.chunks
    // Backfill starter vehicles once for existing v2 saves created before vehicles became entities
    if (!entities.some((e) => e.type === 'vehicle')) {
      const starterVehicles = fallbackEntities.filter((e) => e.type === 'vehicle')
      if (starterVehicles.length) {
        entities.push(...structuredClone(starterVehicles))
        chunks = buildChunksFromEntities(entities, WORLD_CHUNK_SIZE, chunks)
      }
    }
    return { ...project, locations, entities, chunks }
  }

  return undefined
}

export function createEntityId(prefix: string): string {
  const short = prefix.split('.').pop() || 'obj'
  const stamp = Date.now().toString(36).slice(-4)
  const rand = Math.floor(Math.random() * 46656).toString(36).padStart(3, '0')
  return `${short}.${stamp}${rand}`
}

export function serializeWorldProject(project: WorldProject): string {
  const payload: WorldProject = {
    ...project,
    updatedAt: new Date().toISOString(),
    chunks: buildChunksFromEntities(structuredClone(project.entities)),
  }
  return JSON.stringify(payload, null, 2)
}

export function parseWorldProjectJson(
  text: string,
  fallbackEntities: WorldEntity[] = [],
): { project?: WorldProject; errors: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { errors: ['File JSON tidak valid atau rusak.'] }
  }
  const migrated = migrateWorldProject(raw, fallbackEntities)
  if (!migrated) {
    return { errors: ['Format proyek tidak dikenali (wajib dunia3d-world v1/v2).'] }
  }
  const errors = validateWorldProject(migrated)
  if (errors.length) return { errors }
  return { project: migrated, errors: [] }
}
