import * as THREE from 'three'
import type { WorldObstacles } from './CollisionSystem'

interface Node { x: number; z: number; g: number; f: number; parent?: Node }

class MinHeap {
  private values: Node[] = []
  get size(): number { return this.values.length }
  push(node: Node): void {
    this.values.push(node); let i = this.values.length - 1
    while (i > 0) { const parent = (i - 1) >> 1; if (this.values[parent]!.f <= node.f) break; this.values[i] = this.values[parent]!; i = parent }
    this.values[i] = node
  }
  pop(): Node | undefined {
    const first = this.values[0], last = this.values.pop()
    if (this.values.length && last) {
      let i = 0
      while (true) { let child = i * 2 + 1; if (child >= this.values.length) break; if (child + 1 < this.values.length && this.values[child + 1]!.f < this.values[child]!.f) child++
        if (this.values[child]!.f >= last.f) break; this.values[i] = this.values[child]!; i = child }
      this.values[i] = last
    }
    return first
  }
}

function blocked(x: number, z: number, radius: number, obstacles: WorldObstacles): boolean {
  for (const [x0, z0, x1, z1] of obstacles.boxes) {
    const dx = x - THREE.MathUtils.clamp(x, x0, x1), dz = z - THREE.MathUtils.clamp(z, z0, z1)
    if (dx * dx + dz * dz < radius * radius) return true
  }
  return obstacles.circles.some(([cx, cz, cr]) => (x - cx) ** 2 + (z - cz) ** 2 < (radius + cr) ** 2)
}

function clearLine(a: THREE.Vector3, b: THREE.Vector3, radius: number, obstacles: WorldObstacles): boolean {
  const distance = Math.hypot(b.x - a.x, b.z - a.z), samples = Math.ceil(distance / 0.35)
  for (let i = 1; i < samples; i++) { const t = i / samples; if (blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, radius, obstacles)) return false }
  return true
}

/** A* on a local grid, followed by line-of-sight waypoint smoothing. */
export function findWorldPath(start: THREE.Vector3, goal: THREE.Vector3, obstacles: WorldObstacles, radius = 0.45): THREE.Vector3[] {
  const destination = goal.clone()
  if (blocked(destination.x, destination.z, radius, obstacles)) {
    let found: THREE.Vector3 | undefined
    for (let ring = 1; ring <= 8 && !found; ring++) for (let i = -ring; i <= ring && !found; i++) for (const [dx, dz] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
      const candidate = destination.clone().add(new THREE.Vector3(dx * 0.75, 0, dz * 0.75))
      if (!blocked(candidate.x, candidate.z, radius, obstacles)) found = candidate
    }
    if (!found) return []
    destination.copy(found)
  }
  if (clearLine(start, destination, radius, obstacles)) return [destination]

  const cell = 0.75, pad = 8
  const minX = Math.min(start.x, destination.x) - pad, maxX = Math.max(start.x, destination.x) + pad
  const minZ = Math.min(start.z, destination.z) - pad, maxZ = Math.max(start.z, destination.z) + pad
  const width = Math.ceil((maxX - minX) / cell), height = Math.ceil((maxZ - minZ) / cell)
  const toGrid = (x: number, z: number): [number, number] => [Math.max(0, Math.min(width - 1, Math.round((x - minX) / cell))), Math.max(0, Math.min(height - 1, Math.round((z - minZ) / cell)))]
  const toWorld = (x: number, z: number) => new THREE.Vector3(minX + x * cell, 0, minZ + z * cell)
  const [sx, sz] = toGrid(start.x, start.z), [gx, gz] = toGrid(destination.x, destination.z)
  const key = (x: number, z: number) => `${x},${z}`, open = new MinHeap(), best = new Map<string, Node>(), closed = new Set<string>()
  const h = (x: number, z: number) => Math.hypot(gx - x, gz - z)
  const initial: Node = { x: sx, z: sz, g: 0, f: h(sx, sz) }; open.push(initial); best.set(key(sx, sz), initial)
  let end: Node | undefined
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const
  while (open.size) {
    const current = open.pop()!, currentKey = key(current.x, current.z)
    if (closed.has(currentKey)) continue
    if (current.x === gx && current.z === gz) { end = current; break }
    closed.add(currentKey)
    for (const [dx, dz] of directions) {
      const x = current.x + dx, z = current.z + dz, nodeKey = key(x, z)
      if (x < 0 || z < 0 || x >= width || z >= height || closed.has(nodeKey)) continue
      const point = toWorld(x, z)
      if (blocked(point.x, point.z, radius, obstacles)) continue
      if (dx && dz && (blocked(toWorld(current.x + dx, current.z).x, toWorld(current.x + dx, current.z).z, radius, obstacles) || blocked(toWorld(current.x, current.z + dz).x, toWorld(current.x, current.z + dz).z, radius, obstacles))) continue
      const g = current.g + (dx && dz ? 1.4142 : 1), previous = best.get(nodeKey)
      if (previous && previous.g <= g) continue
      const next: Node = { x, z, g, f: g + h(x, z), parent: current }; best.set(nodeKey, next); open.push(next)
    }
  }
  if (!end) return []
  const raw: THREE.Vector3[] = []
  for (let node: Node | undefined = end; node; node = node.parent) raw.push(toWorld(node.x, node.z))
  raw.reverse(); raw.shift(); raw.push(destination)
  const smooth: THREE.Vector3[] = []
  let anchor = start.clone(), i = 0
  while (i < raw.length) {
    let furthest = i
    for (let j = i + 1; j < raw.length; j++) { if (!clearLine(anchor, raw[j]!, radius, obstacles)) break; furthest = j }
    smooth.push(raw[furthest]!); anchor = raw[furthest]!.clone(); i = furthest + 1
  }
  return smooth
}
