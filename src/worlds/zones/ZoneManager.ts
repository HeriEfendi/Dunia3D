import type * as THREE from 'three'
import { getNearestZoneId, WORLD_ZONES } from './layout'
import { createSatelliteZoneEntry } from './builders'
import type { WorldZoneId, ZoneRuntimeEntry } from './types'

/**
 * Keeps ONLY 1 active zone in full 3D detail while all other 5 zones render
 * as ultra-lightweight flat silhouettes (zero shadows/animations/textures).
 * Supports both road walking (auto-switch with hysteresis) and instant teleport.
 */
export class ZoneManager {
  private readonly entries = new Map<WorldZoneId, ZoneRuntimeEntry>()
  private activeId: WorldZoneId = 'farmstead'
  private checkTimer = 0
  private onChange?: (zoneId: WorldZoneId) => void

  constructor(
    scene: THREE.Scene,
    farmsteadEntry: ZoneRuntimeEntry,
    initialZoneId: WorldZoneId = 'farmstead',
  ) {
    this.register(farmsteadEntry, scene, false)
    for (const def of WORLD_ZONES) {
      if (def.id === 'farmstead') continue
      const entry = createSatelliteZoneEntry(def)
      if (entry) this.register(entry, scene, true)
    }
    this.setActiveZone(initialZoneId, true)
  }

  private register(entry: ZoneRuntimeEntry, scene: THREE.Scene, addDetailToScene: boolean): void {
    this.entries.set(entry.id, entry)
    if (addDetailToScene) scene.add(entry.detail)
    scene.add(entry.silhouette)
  }

  setOnChange(cb: (zoneId: WorldZoneId) => void): void {
    this.onChange = cb
  }

  getActiveZoneId(): WorldZoneId {
    return this.activeId
  }

  getActiveObstacles() {
    return this.entries.get(this.activeId)?.obstacles
  }

  getActiveActors() {
    return this.entries.get(this.activeId)?.actors ?? []
  }

  getActiveWildlife() {
    return this.entries.get(this.activeId)?.wildlife ?? null
  }

  getAllSatelliteObstacles() {
    const boxes: Array<[number, number, number, number]> = []
    const circles: Array<[number, number, number]> = []
    for (const entry of this.entries.values()) {
      if (entry.id === 'farmstead' || !entry.obstacles) continue
      if (entry.id !== this.activeId) continue
      boxes.push(...entry.obstacles.boxes)
      circles.push(...entry.obstacles.circles)
    }
    return { boxes, circles }
  }

  setActiveZone(zoneId: WorldZoneId, silent = false): boolean {
    if (!this.entries.has(zoneId)) return false
    const changed = zoneId !== this.activeId
    this.activeId = zoneId
    for (const entry of this.entries.values()) {
      const isActive = entry.id === zoneId
      entry.detail.visible = isActive
      entry.silhouette.visible = !isActive
      entry.onActiveChange?.(isActive)
    }
    if (changed && !silent) this.onChange?.(zoneId)
    return changed
  }

  /** Called each frame: animates only the active zone and auto-switches when walking into another zone. */
  update(delta: number, playerX: number, playerZ: number): void {
    const active = this.entries.get(this.activeId)
    active?.update?.(delta, playerX, playerZ)

    this.checkTimer += delta
    if (this.checkTimer < 0.25) return
    this.checkTimer = 0

    const nearest = getNearestZoneId(playerX, playerZ)
    if (nearest === this.activeId) return
    // Hysteresis: only switch once clearly closer to the new zone (by > 8 m)
    const currDef = WORLD_ZONES.find((z) => z.id === this.activeId)
    const nextDef = WORLD_ZONES.find((z) => z.id === nearest)
    if (!currDef || !nextDef) return
    const currDist = Math.hypot(playerX - currDef.center[0], playerZ - currDef.center[1])
    const nextDist = Math.hypot(playerX - nextDef.center[0], playerZ - nextDef.center[1])
    if (nextDist + 8 < currDist) {
      this.setActiveZone(nearest)
    }
  }
}
