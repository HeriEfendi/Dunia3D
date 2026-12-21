import * as THREE from 'three'

export interface WorldObstacles { boxes: Array<[number, number, number, number]>; circles: Array<[number, number, number]> }

/** Resolve a horizontal circle collider against world AABBs and circle colliders. */
export function resolveWorldCollision(position: THREE.Vector3, radius: number, obstacles: WorldObstacles, passes = 3): void {
  for (let pass = 0; pass < passes; pass++) {
    for (const [x0, z0, x1, z1] of obstacles.boxes) {
      const qx = THREE.MathUtils.clamp(position.x, x0, x1), qz = THREE.MathUtils.clamp(position.z, z0, z1)
      const dx = position.x - qx, dz = position.z - qz, distance = Math.hypot(dx, dz)
      if (distance >= radius) continue
      if (distance > 1e-5) { position.x = qx + dx / distance * radius; position.z = qz + dz / distance * radius }
      else {
        const sides = [position.x - x0, x1 - position.x, position.z - z0, z1 - position.z], nearest = Math.min(...sides)
        if (nearest === sides[0]) position.x = x0 - radius
        else if (nearest === sides[1]) position.x = x1 + radius
        else if (nearest === sides[2]) position.z = z0 - radius
        else position.z = z1 + radius
      }
    }
    for (const [x, z, obstacleRadius] of obstacles.circles) {
      const dx = position.x - x, dz = position.z - z, distance = Math.hypot(dx, dz), min = radius + obstacleRadius
      if (distance < min) { position.x = x + dx / (distance || 1) * min; position.z = z + dz / (distance || 1) * min }
    }
  }
}
