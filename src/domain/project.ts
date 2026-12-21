export interface WorldLocation {
  id: string
  name: string
  description: string
  position: [number, number, number]
}

export interface WorldProject {
  format: 'dunia3d-world'
  version: 1
  id: string
  name: string
  updatedAt: string
  activeLocationId: string
  locations: WorldLocation[]
  chunks: Array<{ id: string; coordinates: [number, number]; entityIds: string[] }>
  entities: Array<{ id: string; type: string; asset: string; position: [number, number, number] }>
}

export const starterProject: WorldProject = {
  format: 'dunia3d-world',
  version: 1,
  id: 'starter-farm',
  name: 'Peternakan Dunia',
  updatedAt: new Date().toISOString(),
  activeLocationId: 'farmstead',
  locations: [
    { id: 'farmstead', name: 'Peternakan', description: 'Rumah, lumbung, dan padang rumput.', position: [0, 0, 0] },
    { id: 'pond', name: 'Tepi Kolam', description: 'Area tenang di tepi air.', position: [42, 0, -34] },
    { id: 'windmill', name: 'Kincir Angin', description: 'Bukit terbuka dengan pemandangan luas.', position: [-34, 0, -40] },
  ],
  chunks: [],
  entities: [],
}
