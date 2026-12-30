import type * as THREE from 'three'
import { getNearestZoneId, WORLD_ZONES } from './layout'
import { createSatelliteZoneEntry } from './builders'
import { createSatelliteZoneSilhouette } from './silhouette'
import type { WorldZoneDef, WorldZoneId, ZoneRuntimeEntry } from './types'

/**
 * Lazy single-active-zone manager:
 * - At startup, builds ZERO satellite zone details — only ultra-lightweight distant silhouettes.
 * - On entering a zone for the first time, builds that zone's detail lazily.
 * - Only the active zone's detail group stays attached to the scene graph; inactive zone
 *   details are removed from the scene so WebGLRenderer skips traversing them completely.
 */
export class ZoneManager {
  private readonly scene: THREE.Scene
  private readonly defs = new Map<WorldZoneId, WorldZoneDef>()
  private readonly entries = new Map<WorldZoneId, ZoneRuntimeEntry>()
  private readonly silhouettes = new Map<WorldZoneId, THREE.Object3D>()
  private activeId: WorldZoneId = 'farmstead'
  private checkTimer = 0
  private pendingZoneId: WorldZoneId | null = null
  private onChange?: (zoneId: WorldZoneId) => void
  private onLoading?: (zoneName: string | null) => void
  private onDetailAttached?: (detail: THREE.Object3D, zoneId: WorldZoneId) => void

  constructor(
    scene: THREE.Scene,
    farmsteadEntry: ZoneRuntimeEntry,
    initialZoneId: WorldZoneId = 'farmstead',
  ) {
    this.scene = scene
    for (const def of WORLD_ZONES) {
      this.defs.set(def.id, def)
    }
    this.entries.set(farmsteadEntry.id, farmsteadEntry)
    this.silhouettes.set(farmsteadEntry.id, farmsteadEntry.silhouette)
    scene.add(farmsteadEntry.silhouette)

    // Register only lightweight silhouettes for satellite zones — zero heavy assets until visited.
    for (const def of WORLD_ZONES) {
      if (def.id === 'farmstead') continue
      const sil = createSatelliteZoneSilhouette(def)
      this.silhouettes.set(def.id, sil)
      scene.add(sil)
    }
    this.setActiveZone(initialZoneId, true)
  }

  setOnChange(cb: (zoneId: WorldZoneId) => void): void {
    this.onChange = cb
  }

  setOnLoading(cb: (zoneName: string | null) => void): void {
    this.onLoading = cb
  }

  setOnDetailAttached(cb: (detail: THREE.Object3D, zoneId: WorldZoneId) => void): void {
    this.onDetailAttached = cb
  }

  isZoneLoaded(zoneId: WorldZoneId): boolean {
    return this.entries.has(zoneId)
  }

  getZoneName(zoneId: WorldZoneId): string {
    return this.defs.get(zoneId)?.name ?? zoneId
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
    const active = this.entries.get(this.activeId)
    if (active && active.id !== 'farmstead' && active.obstacles) {
      boxes.push(...active.obstacles.boxes)
      circles.push(...active.obstacles.circles)
    }
    return { boxes, circles }
  }

  private ensureEntry(zoneId: WorldZoneId): ZoneRuntimeEntry | undefined {
    const existing = this.entries.get(zoneId)
    if (existing) return existing
    const def = this.defs.get(zoneId)
    if (!def || def.id === 'farmstead') return undefined
    const built = createSatelliteZoneEntry(def)
    if (!built) return undefined
    // Replace placeholder silhouette with the built entry's silhouette reference (keep the scene one)
    const existingSil = this.silhouettes.get(zoneId)
    if (existingSil) {
      built.silhouette = existingSil
    } else {
      this.silhouettes.set(zoneId, built.silhouette)
      this.scene.add(built.silhouette)
    }
    this.entries.set(zoneId, built)
    return built
  }

  setActiveZone(zoneId: WorldZoneId, silent = false): boolean {
    if (!this.defs.has(zoneId)) return false
    const needsBuild = !this.entries.has(zoneId)
    if (needsBuild && !silent) {
      this.onLoading?.(this.getZoneName(zoneId))
    }
    const nextEntry = this.ensureEntry(zoneId)
    if (!nextEntry) {
      if (needsBuild && !silent) this.onLoading?.(null)
      return false
    }

    const changed = zoneId !== this.activeId
    const prevId = this.activeId
    this.activeId = zoneId

    // Detach inactive zone details from the scene graph so WebGL skips traversing them.
    if (prevId !== zoneId) {
      const prevEntry = this.entries.get(prevId)
      if (prevEntry) {
        prevEntry.detail.visible = false
        prevEntry.onActiveChange?.(false)
        if (prevEntry.detail.parent === this.scene) {
          this.scene.remove(prevEntry.detail)
        }
      }
    }

    for (const [id, sil] of this.silhouettes) {
      sil.visible = id !== zoneId
    }

    if (nextEntry.detail.parent !== this.scene) {
      this.scene.add(nextEntry.detail)
    }
    nextEntry.detail.visible = true
    nextEntry.onActiveChange?.(true)
    this.onDetailAttached?.(nextEntry.detail, zoneId)

    if (needsBuild && !silent) {
      this.onLoading?.(null)
    }
    if (changed && !silent) this.onChange?.(zoneId)
    return changed
  }

  /** Switch zones asynchronously so the UI can paint a brief loading indicator before building. */
  requestActiveZone(zoneId: WorldZoneId, onDone?: () => void): void {
    if (!this.defs.has(zoneId)) {
      onDone?.()
      return
    }
    if (this.entries.has(zoneId)) {
      this.setActiveZone(zoneId)
      onDone?.()
      return
    }
    if (this.pendingZoneId === zoneId) return
    this.pendingZoneId = zoneId
    this.onLoading?.(this.getZoneName(zoneId))
    window.setTimeout(() => {
      try {
        this.setActiveZone(zoneId, false)
      } finally {
        this.pendingZoneId = null
        this.onLoading?.(null)
        onDone?.()
      }
    }, 16)
  }

  /** Called each frame: animates only the active zone and auto-switches when walking into another zone. */
  update(delta: number, playerX: number, playerZ: number): void {
    const active = this.entries.get(this.activeId)
    active?.update?.(delta, playerX, playerZ)

    this.checkTimer += delta
    if (this.checkTimer < 0.25) return
    this.checkTimer = 0

    if (this.pendingZoneId) return
    const nearest = getNearestZoneId(playerX, playerZ)
    if (nearest === this.activeId) return
    // Hysteresis: only switch once clearly closer to the new zone (by > 8 m)
    const currDef = this.defs.get(this.activeId)
    const nextDef = this.defs.get(nearest)
    if (!currDef || !nextDef) return
    const currDist = Math.hypot(playerX - currDef.center[0], playerZ - currDef.center[1])
    const nextDist = Math.hypot(playerX - nextDef.center[0], playerZ - nextDef.center[1])
    if (nextDist + 8 < currDist) {
      this.requestActiveZone(nearest)
    }
  }
}
