import type { WaterArea, WorldEntity } from '../../domain/project'
import type { WorldObstacles } from '../../engine/systems/CollisionSystem'
import { STARTER_VEHICLES, VEHICLE_SPECS } from '../../assets/vehicles/cartoon'

export const PETERNAKAN_POND: WaterArea = { x: 13, z: -20, radius: 4.5 }
const PASTURE_REGION: [number, number, number, number] = [5, 21, -8, 8]
const COOP_REGION: [number, number, number, number] = [-12, -2, 4, 13]
const POND_REGION: [number, number, number, number] = [8.5, 17.5, -24.5, -15.5]
const RABBIT_REGION: [number, number, number, number] = [-5, 10, 10.6, 16]

/** Static non-entity world obstacles (fences, hay bales, water trough, pond rim). */
export const PETERNAKAN_STATIC_OBSTACLES: WorldObstacles = {
  boxes: [
    [-16, -14, -8, -4],      // Barn
    [-25, 2.5, -19, 9.5],     // Farmhouse
    [-13.9, 8.8, -12.1, 11.2],// ChickenCoop
    [-7.1, -6.1, -5.9, -3.3], // Hay bales
    [18.5, -7.4, 21.5, -6.6], // Water trough
    [3, -10.15, 23, -9.85],   // Fence north
    [3, 9.85, 23, 10.15],     // Fence south
    [22.85, -10, 23.15, 10],  // Fence east
    [2.85, -10, 3.15, 0],     // Fence west (north segment)
    [2.85, 4, 3.15, 10],      // Fence west (south segment, matches visual gate opening z=0..4)
  ],
  circles: [
    [-19, -13, 1.9],          // Silo
    [-3, -22, 1.5],           // Windmill
    [13, -20, 5.5],           // Pond
  ],
}

const outerTrees: WorldEntity[] = Array.from({ length: 46 }, (_, i) => {
  const angle = i * 2.399
  const radius = 40 + (i % 7) * 8
  const scale = 0.9 + (i % 4) * 0.13
  return {
    id: `tree.outer.${i}`,
    type: 'plant',
    asset: 'plant.tree.farm',
    position: [Number((Math.cos(angle) * radius).toFixed(3)), 0, Number((Math.sin(angle) * radius).toFixed(3))],
    scale,
    variant: i,
    data: { collider: { kind: 'circle', radius: Number((0.45 + (i % 4) * 0.07).toFixed(2)) } },
  }
})

const innerTreeCoords: Array<[number, number]> = [
  [-28, -4], [-16, 16], [27, 17], [29, -15], [5, -18], [-30, -19], [-30, 18],
]
const innerTrees: WorldEntity[] = innerTreeCoords.map(([x, z], idx) => ({
  id: `tree.inner.${idx}`,
  type: 'plant',
  asset: 'plant.tree.farm',
  position: [x, 0, z],
  scale: 1.2,
  variant: idx + 1,
  data: { collider: { kind: 'circle', radius: 0.65 } },
}))

const cowStarts: Array<[number, number, number]> = [[7, 0, -2], [13, 0, 4], [18, 0, -5], [10, 0, 7]]
const buffaloStarts: Array<[number, number, number]> = [[16, 0, -1], [11, 0, -6]]
const sheepStarts: Array<[number, number, number]> = [[8, 0, 1], [15, 0, -3], [19, 0, 3], [6, 0, -6], [12, 0, 8], [20, 0, -8]]
const chickStarts: Array<[number, number, number]> = [[-9.5, 0, 6.2], [-8.8, 0, 6.8], [-8.2, 0, 6.0], [-6.8, 0, 7.6]]
const rabbitStarts: Array<[number, number, number]> = [[-2.5, 0, 11.5], [-1.2, 0, 12.2], [5.8, 0, 12.5], [7.2, 0, 11.8]]

/** Serializable starter entity manifest for Peternakan — zero Three.js objects. */
export const PETERNAKAN_ENTITIES: WorldEntity[] = [
  // Buildings
  { id: 'bld.barn', type: 'building', asset: 'building.barn', position: [-12, 0, -9], rotationY: Math.PI / 2 },
  { id: 'bld.silo', type: 'building', asset: 'building.silo', position: [-19, 0, -13] },
  { id: 'bld.farmhouse', type: 'building', asset: 'building.farmhouse', position: [-22, 0, 6], rotationY: Math.PI / 2 },
  { id: 'bld.coop', type: 'building', asset: 'building.chicken-coop', position: [-13, 0, 10], rotationY: Math.PI / 2 },
  { id: 'bld.windmill', type: 'building', asset: 'building.windmill', position: [-3, 0, -22] },

  // Trees (46 outer + 7 inner)
  ...outerTrees,
  ...innerTrees,

  // Cattle & ruminants (pasture)
  ...cowStarts.map((position, i): WorldEntity => ({
    id: `animal.cow.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.cow',
    position,
    seed: i + 1,
    data: { species: 'cow', region: PASTURE_REGION, speed: 0.85, hop: false },
  })),
  ...buffaloStarts.map((position, i): WorldEntity => ({
    id: `animal.buffalo.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.buffalo',
    position,
    seed: i + 1,
    data: { species: 'buffalo', region: PASTURE_REGION, speed: 0.65, hop: false },
  })),
  ...sheepStarts.map((position, i): WorldEntity => ({
    id: `animal.sheep.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.sheep',
    position,
    seed: i + 12,
    data: { species: 'sheep', region: PASTURE_REGION, speed: 1.0, hop: true },
  })),

  // Poultry (coop area)
  ...Array.from({ length: 7 }, (_, i): WorldEntity => ({
    id: `animal.chicken.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.chicken',
    position: [-11 + ((i * 37) % 80) / 10, 0, 5 + Math.floor(i / 4) * 1.4],
    seed: i + 30,
    data: { species: 'chicken', region: COOP_REGION, speed: 1.4, hop: true },
  })),
  {
    id: 'animal.rooster.1',
    type: 'animal',
    asset: 'animal.cartoon.rooster',
    position: [-7.5, 0, 8.2],
    seed: 1,
    data: { species: 'chicken', region: COOP_REGION, speed: 1.25, hop: true },
  },
  ...chickStarts.map((position, i): WorldEntity => ({
    id: `animal.chick.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.chick',
    position,
    seed: i + 1,
    data: { species: 'chick', region: COOP_REGION, speed: 1.5, hop: true },
  })),

  // Waterfowl (pond area)
  ...Array.from({ length: 3 }, (_, i): WorldEntity => ({
    id: `animal.duck.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.duck',
    position: [11.4 + (i - 1) * 1.1, -0.06, -20.5 + (i % 2) * 1.1],
    seed: i,
    data: { species: 'duck', region: POND_REGION, waterArea: PETERNAKAN_POND, speed: 0.65, hop: false, baseY: -0.06 },
  })),
  ...Array.from({ length: 2 }, (_, i): WorldEntity => ({
    id: `animal.goose.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.goose',
    position: [14.5 + i * 1.1, -0.06, -18.8 + i * 1.0],
    seed: i,
    data: { species: 'goose', region: POND_REGION, waterArea: PETERNAKAN_POND, speed: 0.55, hop: false, baseY: -0.06 },
  })),

  // Companions & goats
  {
    id: 'animal.horse.1',
    type: 'animal',
    asset: 'animal.cartoon.horse',
    position: [0, 0, -5],
    seed: 42,
    data: { species: 'horse', region: [-4, 1.8, -8, -2], speed: 0.9, hop: false },
  },
  {
    id: 'animal.dog.1',
    type: 'animal',
    asset: 'animal.cartoon.dog',
    position: [-5, 0, 6],
    seed: 71,
    data: { species: 'dog', region: [-9, 0, 2, 10], speed: 1.25, hop: true },
  },
  {
    id: 'animal.cat.1',
    type: 'animal',
    asset: 'animal.cartoon.cat',
    position: [-15, 0, -2],
    seed: 72,
    data: { species: 'cat', region: [-19, -10, -7, 2], speed: 0.72, hop: false },
  },
  ...Array.from({ length: 3 }, (_, i): WorldEntity => ({
    id: `animal.goat.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.goat',
    position: [-33 + i * 1.8, 0, -4 + i * 4],
    seed: i + 80,
    data: { species: 'goat', region: [-39, -27, -9, 9], speed: 0.95, hop: true },
  })),

  // Rabbits (south meadow)
  ...rabbitStarts.map((position, i): WorldEntity => ({
    id: `animal.rabbit.${i + 1}`,
    type: 'animal',
    asset: 'animal.cartoon.rabbit',
    position,
    seed: i,
    data: { species: 'rabbit', region: RABBIT_REGION, speed: 1.35, hop: true },
  })),

  // NPCs
  {
    id: 'npc.female-villager.1',
    type: 'npc',
    asset: 'character.female-villager',
    position: [-7, 0, 13],
    rotationY: Math.PI,
  },

  // Vehicles (serializable & editable in Builder Mode)
  ...STARTER_VEHICLES.map((v, i): WorldEntity => ({
    id: `vehicle.${v.kind}.${i + 1}`,
    type: 'vehicle',
    asset: `vehicle.cartoon.${v.kind}`,
    position: [v.x, 0, v.z],
    rotationY: v.rotY,
    data: {
      vehicleKind: v.kind,
      color: v.color,
      collider: { kind: 'circle', radius: VEHICLE_SPECS[v.kind].colliderRadius },
    },
  })),
]
