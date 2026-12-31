import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createDirtTexture } from '../../assets/environment'
import type { WorldZoneDef, WorldZoneId } from './types'
import type { WorldObstacles } from '../../engine/systems/CollisionSystem'

/** Outer edge of the connected world; routes between zones stay unobstructed. */
export const WORLD_BOUNDARY_OBSTACLES: WorldObstacles = {
  boxes: [
    [-280, -150, -273, 140],
    [273, -150, 280, 140],
    [-280, -150, 280, -143],
    [-280, 133, 280, 140],
  ],
  circles: [],
}

/**
 * 6 connected low-poly Roblox-LEGO farming zones arranged around the central farmstead.
 * Distances are 62–105 m so players can walk between zones along dirt roads or teleport instantly,
 * while inactive zones render as ultra-lightweight silhouettes on the horizon.
 */
export const WORLD_ZONES: WorldZoneDef[] = [
  {
    id: 'farmstead',
    name: 'Peternakan Utama',
    description: 'Lumbung, rumah, kandang ayam, dan 39 hewan ternak.',
    center: [0, 0],
    spawnOffset: [0, 2],
    accentColor: '#d64531',
    silhouetteColor: 0x7c9eb2,
  },
  {
    id: 'terraces',
    name: 'Sawah Terasering',
    description: 'Terasering padi berair, gubuk bambu, dan kerbau.',
    center: [-72, -52],
    spawnOffset: [0, 14],
    accentColor: '#2ecc71',
    silhouetteColor: 0x6ea88b,
  },
  {
    id: 'orchard',
    name: 'Kebun Sayur & Buah',
    description: 'Rumah kaca, bedengan sayur, pohon buah, dan sarang lebah.',
    center: [72, 0],
    spawnOffset: [-14, 0],
    accentColor: '#f1c40f',
    silhouetteColor: 0x86a87a,
  },
  {
    id: 'mill',
    name: 'Gudang & Penggilingan',
    description: 'Gudang giling, silo kembar, jemuran padi, dan truk.',
    center: [0, -76],
    spawnOffset: [0, 15],
    accentColor: '#3498db',
    silhouetteColor: 0x7c90a6,
  },
  {
    id: 'market',
    name: 'Pasar Tani & Distribusi',
    description: 'Kios berkanopi warna-warni, peti panen, dan area bongkar.',
    center: [72, 62],
    spawnOffset: [-12, -10],
    accentColor: '#e67e22',
    silhouetteColor: 0x998c84,
  },
  {
    id: 'irrigation',
    name: 'Area Irigasi & Sungai',
    description: 'Kincir air, jembatan lengkung, sungai, dan dermaga.',
    center: [-72, 48],
    spawnOffset: [12, -8],
    accentColor: '#3498db',
    silhouetteColor: 0x6c9cb8,
  },
  {
    id: 'city',
    name: 'Kota Dunia3D',
    description: 'Kota besar berisi 17 bangunan: RS, lab, restoran, toko tradisional & modern, sekolah, museum, pabrik, pusat antariksa & lainnya.',
    center: [180, 0],
    spawnOffset: [0, 12],
    accentColor: '#9b59b6',
    silhouetteColor: 0x6c7a96,
  },
  {
    id: 'forest',
    name: 'Hutan Berburu',
    description: 'Hutan pinus & pos penjaga untuk berburu satwa liar dari kelinci hingga binatang buas.',
    center: [-168, 0],
    spawnOffset: [16, 0],
    accentColor: '#2d6a4f',
    silhouetteColor: 0x4d7a5b,
  },
]

export const WORLD_ZONE_MAP: Record<WorldZoneId, WorldZoneDef> = Object.fromEntries(
  WORLD_ZONES.map((zone) => [zone.id, zone]),
) as Record<WorldZoneId, WorldZoneDef>

/** Dirt road paths connecting every zone into a walkable village loop. */
export const WORLD_ROAD_SEGMENTS: Array<Array<[number, number]>> = [
  // Farmstead <-> Mill (north)
  [[0, -10], [0, -34], [0, -61]],
  // Farmstead <-> Orchard (east)
  [[23, 0], [45, 0], [58, 0]],
  // Farmstead <-> Terraces (north-west)
  [[-12, -14], [-34, -26], [-58, -40]],
  // Farmstead <-> Irrigation (south-west)
  [[-10, 12], [-34, 24], [-58, 40]],
  // Farmstead <-> Market (south-east)
  [[14, 12], [38, 32], [60, 50]],
  // Orchard <-> City (main eastern highway)
  [[88, 0], [116, 0], [140, 0]],
  // Terraces & Irrigation <-> Hunting Forest (western trails)
  [[-84, -46], [-116, -24], [-146, -4]],
  [[-84, 42], [-116, 22], [-146, 4]],
  // Outer ring roads connecting neighboring zones
  [[-58, -56], [-32, -68], [-12, -74]], // Terraces <-> Mill
  [[14, -72], [44, -46], [66, -16]],    // Mill <-> Orchard
  [[72, 16], [72, 46]],                 // Orchard <-> Market
  [[-72, -34], [-72, 2], [-72, 32]],    // Terraces <-> Irrigation
]

export function getZoneById(id: string): WorldZoneDef | undefined {
  return WORLD_ZONES.find((zone) => zone.id === id)
}

export function getNearestZoneId(x: number, z: number): WorldZoneId {
  let best: WorldZoneId = 'farmstead'
  let bestDistSq = Infinity
  for (const zone of WORLD_ZONES) {
    const dx = x - zone.center[0]
    const dz = z - zone.center[1]
    const distSq = dx * dx + dz * dz
    if (distSq < bestDistSq) {
      bestDistSq = distSq
      best = zone.id
    }
  }
  return best
}

/** Draw lightweight packed-dirt roads linking all zones as a single merged mesh. */
export function addWorldNetworkRoads(scene: THREE.Scene): void {
  const roadMat = new THREE.MeshLambertMaterial({
    map: createDirtTexture(2, 1, 91),
  })
  const geometries: THREE.BufferGeometry[] = []
  const pos = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const euler = new THREE.Euler()
  const scale = new THREE.Vector3(1, 1, 1)
  const mat4 = new THREE.Matrix4()
  for (const points of WORLD_ROAD_SEGMENTS) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const samples = curve.getPoints(18)
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i]!
      const b = samples[i + 1]!
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len = Math.hypot(dx, dz) + 0.14
      const raw = new THREE.PlaneGeometry(len, 4.2)
      const g = raw.index ? raw.toNonIndexed() : raw
      if (g !== raw) raw.dispose()
      pos.set((a.x + b.x) * 0.5, 0.024, (a.z + b.z) * 0.5)
      euler.set(-Math.PI / 2, 0, -Math.atan2(dz, dx))
      quat.setFromEuler(euler)
      g.applyMatrix4(mat4.compose(pos, quat, scale))
      geometries.push(g)
    }
  }
  const merged = mergeGeometries(geometries, false)
  for (const g of geometries) g.dispose()
  if (!merged) return
  const roads = new THREE.Mesh(merged, roadMat)
  roads.name = 'WorldNetworkRoads'
  roads.receiveShadow = true
  scene.add(roads)
}
