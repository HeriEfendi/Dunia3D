import * as THREE from 'three'
import type { ForestWildlifeSystem, HitResult } from './wildlife'

export type HuntingWeaponId = 'slingshot' | 'bow' | 'pistol'

export interface HuntingWeaponDef {
  id: HuntingWeaponId
  label: string
  unlockLevel: number
  damage: number
  speed: number
  range: number
  cooldown: number
  gravity: number
  color: number
}

export const HUNTING_WEAPONS: HuntingWeaponDef[] = [
  {
    id: 'slingshot',
    label: 'Ketapel',
    unlockLevel: 1,
    damage: 12,
    speed: 24,
    range: 24,
    cooldown: 0.42,
    gravity: 9.0,
    color: 0xb8b2a6,
  },
  {
    id: 'bow',
    label: 'Panah',
    unlockLevel: 3,
    damage: 30,
    speed: 38,
    range: 42,
    cooldown: 0.52,
    gravity: 2.8,
    color: 0xf4d35e,
  },
  {
    id: 'pistol',
    label: 'Pistol',
    unlockLevel: 5,
    damage: 55,
    speed: 68,
    range: 56,
    cooldown: 0.3,
    gravity: 0,
    color: 0xff9f1c,
  },
]

export const HUNTING_WEAPON_MAP: Record<HuntingWeaponId, HuntingWeaponDef> = {
  slingshot: HUNTING_WEAPONS[0]!,
  bow: HUNTING_WEAPONS[1]!,
  pistol: HUNTING_WEAPONS[2]!,
}

export interface HuntingProgress {
  level: number
  xp: number
  coins: number
  kills: number
  equippedWeapon: HuntingWeaponId
}

export interface HuntingState extends HuntingProgress {
  xpToNext: number
  cooldownRemaining: number
  lastMessage: string
  hp: number
  maxHp: number
  hurtFlash: number
}

export type HuntingEvent =
  | { type: 'shot'; weapon: HuntingWeaponId }
  | { type: 'hit'; killed: boolean }
  | { type: 'level_up'; level: number }
  | { type: 'weapon'; weapon: HuntingWeaponId }
  | { type: 'hurt'; damage: number; defeated: boolean }

export const PLAYER_MAX_HP = 100

/**
 * Low-poly cartoon 3D weapon model sized for the character's right hand (+Z forward).
 */
export function createHuntingWeaponModel(id: HuntingWeaponId): THREE.Group {
  const g = new THREE.Group()
  g.name = `HuntingWeapon_${id}`
  const wood = new THREE.MeshStandardMaterial({ color: 0x6f4725, roughness: 0.78 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.45, metalness: 0.55 })
  const accent = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.7 })

  if (id === 'slingshot') {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), wood)
    handle.position.set(0, -0.02, 0.04)
    g.add(handle)
    for (const s of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), wood)
      fork.position.set(s * 0.06, 0.12, 0.04)
      fork.rotation.z = -s * 0.35
      g.add(fork)
    }
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.022, 0.022),
      new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.85 }),
    )
    band.position.set(0, 0.17, 0.01)
    g.add(band)
    g.rotation.x = 0.25
  } else if (id === 'bow') {
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.028, 6, 14, Math.PI),
      wood,
    )
    bowArc.rotation.set(0, Math.PI / 2, Math.PI / 2)
    bowArc.position.set(0, 0.04, 0.12)
    g.add(bowArc)
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.72, 4),
      accent,
    )
    string.position.set(0, 0.04, 0.12)
    g.add(string)
    const arrow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.56, 5),
      new THREE.MeshStandardMaterial({ color: 0xf4d35e, roughness: 0.5 }),
    )
    arrow.rotation.x = Math.PI / 2
    arrow.position.set(0, 0.04, 0.26)
    g.add(arrow)
  } else {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.08), wood)
    grip.position.set(0, -0.04, 0.02)
    grip.rotation.x = 0.2
    g.add(grip)
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.085, 0.3), dark)
    barrel.position.set(0, 0.06, 0.13)
    g.add(barrel)
    const muzzle = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.045, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x1e272e, roughness: 0.35, metalness: 0.7 }),
    )
    muzzle.position.set(0, 0.06, 0.29)
    g.add(muzzle)
  }
  return g
}

const STORAGE_KEY = 'dunia3d:hunting-progress:v1'

export function xpForNextLevel(level: number): number {
  return Math.max(50, level * 50)
}

function loadProgress(): HuntingProgress {
  const fallback: HuntingProgress = {
    level: 1,
    xp: 0,
    coins: 0,
    kills: 0,
    equippedWeapon: 'slingshot',
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<HuntingProgress>
    const level = Math.max(1, Math.floor(Number(parsed.level) || 1))
    const weapon = parsed.equippedWeapon && parsed.equippedWeapon in HUNTING_WEAPON_MAP
      ? parsed.equippedWeapon
      : 'slingshot'
    const unlocked = HUNTING_WEAPON_MAP[weapon].unlockLevel <= level
    return {
      level,
      xp: Math.max(0, Math.floor(Number(parsed.xp) || 0)),
      coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
      kills: Math.max(0, Math.floor(Number(parsed.kills) || 0)),
      equippedWeapon: unlocked ? weapon : 'slingshot',
    }
  } catch {
    return fallback
  }
}

function saveProgress(progress: HuntingProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // ignore storage quota errors
  }
}

interface ActiveProjectile {
  mesh: THREE.Mesh
  weapon: HuntingWeaponDef
  vel: THREE.Vector3
  traveled: number
  life: number
}

interface SparkParticle {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  life: number
}

export class HuntingSystem {
  private readonly scene: THREE.Scene
  private readonly group = new THREE.Group()
  private readonly projectiles: ActiveProjectile[] = []
  private readonly sparks: SparkParticle[] = []
  private progress: HuntingProgress
  private cooldown = 0
  private lastMessage = ''
  private hp = PLAYER_MAX_HP
  private hurtCooldown = 0
  private hurtFlash = 0
  private regenTimer = 0
  private onChange?: (state: HuntingState) => void
  private onEvent?: (event: HuntingEvent) => void

  private readonly pebbleGeo = new THREE.SphereGeometry(0.11, 8, 8)
  private readonly arrowGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6)
  private readonly pelletGeo = new THREE.SphereGeometry(0.08, 8, 8)
  private readonly sparkGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1)
  private readonly sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd166 })

  constructor(scene: THREE.Scene) {
    this.scene = scene
    this.group.name = 'HuntingProjectiles'
    this.scene.add(this.group)
    this.arrowGeo.rotateX(Math.PI / 2)
    this.progress = loadProgress()
  }

  setOnChange(cb?: (state: HuntingState) => void): void {
    this.onChange = cb
    if (cb) cb(this.getState())
  }

  setOnEvent(cb?: (event: HuntingEvent) => void): void {
    this.onEvent = cb
  }

  getState(): HuntingState {
    return {
      ...this.progress,
      xpToNext: xpForNextLevel(this.progress.level),
      cooldownRemaining: Math.max(0, this.cooldown),
      lastMessage: this.lastMessage,
      hp: Math.round(this.hp),
      maxHp: PLAYER_MAX_HP,
      hurtFlash: Math.max(0, this.hurtFlash),
    }
  }

  private emit(): void {
    this.onChange?.(this.getState())
  }

  selectWeapon(id: HuntingWeaponId): boolean {
    const def = HUNTING_WEAPON_MAP[id]
    if (!def) return false
    if (this.progress.level < def.unlockLevel) {
      this.lastMessage = `${def.label} terbuka di Lv.${def.unlockLevel}`
      this.emit()
      return false
    }
    this.progress.equippedWeapon = id
    saveProgress(this.progress)
    this.lastMessage = `Senjata: ${def.label}`
    this.onEvent?.({ type: 'weapon', weapon: id })
    this.emit()
    return true
  }

  fire(
    origin: THREE.Vector3,
    yaw: number,
    wildlife: ForestWildlifeSystem | null,
    zoneCenter: [number, number],
  ): boolean {
    if (this.cooldown > 0) return false
    const weapon = HUNTING_WEAPON_MAP[this.progress.equippedWeapon]
    this.cooldown = weapon.cooldown

    // Default forward direction from player yaw
    const dir = new THREE.Vector3(Math.sin(yaw), 0.04, Math.cos(yaw)).normalize()

    // Soft auto-aim toward nearest living wild animal inside a forward cone
    if (wildlife) {
      let bestScore = Infinity
      let bestTarget: THREE.Vector3 | null = null
      for (const a of wildlife.animals) {
        if (!a.alive) continue
        const wx = zoneCenter[0] + a.object.position.x
        const wz = zoneCenter[1] + a.object.position.z
        const to = new THREE.Vector3(wx - origin.x, 0, wz - origin.z)
        const dist = to.length()
        if (dist < 0.8 || dist > weapon.range) continue
        to.divideScalar(dist)
        const dot = dir.x * to.x + dir.z * to.z
        if (dot > 0.72) {
          const score = dist * (1.2 - dot * 0.4)
          if (score < bestScore) {
            bestScore = score
            const aimY = a.config.species === 'bear' ? 1.0 : a.config.species === 'deer' ? 1.05 : 0.65
            bestTarget = new THREE.Vector3(wx, aimY, wz)
          }
        }
      }
      if (bestTarget) {
        dir.copy(bestTarget).sub(origin)
        const horiz = Math.hypot(dir.x, dir.z)
        if (weapon.gravity > 0) {
          const t = horiz / weapon.speed
          dir.y += 0.5 * weapon.gravity * t * t
        }
        dir.normalize()
      }
    }

    const geo = weapon.id === 'bow' ? this.arrowGeo : weapon.id === 'pistol' ? this.pelletGeo : this.pebbleGeo
    const mat = new THREE.MeshStandardMaterial({
      color: weapon.color,
      emissive: weapon.id === 'pistol' ? 0xff7b00 : 0x000000,
      emissiveIntensity: weapon.id === 'pistol' ? 0.9 : 0,
      roughness: 0.4,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.copy(origin)
    mesh.lookAt(origin.clone().add(dir))
    this.group.add(mesh)

    this.projectiles.push({
      mesh,
      weapon,
      vel: dir.multiplyScalar(weapon.speed),
      traveled: 0,
      life: weapon.range / weapon.speed + 0.4,
    })
    this.onEvent?.({ type: 'shot', weapon: weapon.id })
    this.emit()
    return true
  }

  private spawnSparks(pos: THREE.Vector3, count = 6): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, this.sparkMat)
      m.position.copy(pos)
      this.group.add(m)
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          1.8 + Math.random() * 3.2,
          (Math.random() - 0.5) * 6,
        ),
        life: 0.35 + Math.random() * 0.15,
      })
    }
  }

  private handleHit(res: HitResult, hitPos: THREE.Vector3): void {
    this.spawnSparks(hitPos, res.killed ? 12 : 6)
    if (res.killed) {
      this.progress.kills += 1
      this.progress.coins += res.coinReward
      this.progress.xp += res.xpReward
      let leveledUp = false
      while (this.progress.xp >= xpForNextLevel(this.progress.level)) {
        this.progress.xp -= xpForNextLevel(this.progress.level)
        this.progress.level += 1
        leveledUp = true
      }
      saveProgress(this.progress)
      this.onEvent?.({ type: 'hit', killed: true })
      if (leveledUp) this.onEvent?.({ type: 'level_up', level: this.progress.level })
      this.lastMessage = leveledUp
        ? `Lv.${this.progress.level}! +${res.xpReward} XP (+${res.coinReward} koin)`
        : `${res.label} tumbang! +${res.xpReward} XP, +${res.coinReward} koin`
    } else {
      this.onEvent?.({ type: 'hit', killed: false })
      this.lastMessage = `${res.label} -${res.damage} HP (${res.hpLeft} sisa)`
    }
    this.emit()
  }

  /**
   * Checks whether chasing predators strike the player, or regenerates HP inside the safe camp.
   * Returns true if the player was defeated and should respawn at the camp.
   */
  checkPredatorAttacks(
    delta: number,
    playerWorldPos: THREE.Vector3,
    wildlife: ForestWildlifeSystem | null,
    zoneCenter: [number, number],
  ): boolean {
    let changed = false
    if (this.hurtCooldown > 0) this.hurtCooldown = Math.max(0, this.hurtCooldown - delta)
    if (this.hurtFlash > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - delta)
      changed = true
    }

    const localX = playerWorldPos.x - zoneCenter[0]
    const localZ = playerWorldPos.z - zoneCenter[1]
    const inSafeCamp = localX > -11 && localX < 13 && localZ > -14 && localZ < 6

    if (inSafeCamp && this.hp < PLAYER_MAX_HP) {
      this.regenTimer += delta
      if (this.regenTimer >= 0.45) {
        this.regenTimer = 0
        this.hp = Math.min(PLAYER_MAX_HP, this.hp + 8)
        changed = true
      }
    } else {
      this.regenTimer = 0
    }

    if (!inSafeCamp && wildlife && this.hurtCooldown <= 0) {
      for (const a of wildlife.animals) {
        if (!a.alive || a.config.behavior !== 'predator') continue
        const dist = Math.hypot(localX - a.object.position.x, localZ - a.object.position.z)
        if (dist <= a.config.hitRadius + 0.85) {
          const damage = a.config.species === 'bear' ? 24 : a.config.species === 'wolf' ? 16 : 12
          this.hp = Math.max(0, this.hp - damage)
          this.hurtCooldown = 1.05
          this.hurtFlash = 0.45
          const defeated = this.hp <= 0
          if (defeated) {
            this.hp = PLAYER_MAX_HP
            this.lastMessage = `Terkalahkan oleh ${a.config.label}! Kembali ke pos penjaga.`
          } else {
            this.lastMessage = `Diserang ${a.config.label}! -${damage} HP`
          }
          this.onEvent?.({ type: 'hurt', damage, defeated })
          this.emit()
          return defeated
        }
      }
    }

    if (changed) this.emit()
    return false
  }

  update(
    delta: number,
    wildlife: ForestWildlifeSystem | null,
    zoneCenter: [number, number],
  ): void {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - delta)
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!
      p.life -= delta
      p.vel.y -= p.weapon.gravity * delta
      const step = p.vel.clone().multiplyScalar(delta)
      p.mesh.position.add(step)
      p.traveled += step.length()
      p.mesh.lookAt(p.mesh.position.clone().add(p.vel))

      let remove = p.life <= 0 || p.traveled >= p.weapon.range || p.mesh.position.y < 0.05

      if (!remove && wildlife) {
        for (const a of wildlife.animals) {
          if (!a.alive) continue
          const wx = zoneCenter[0] + a.object.position.x
          const wz = zoneCenter[1] + a.object.position.z
          const dx = p.mesh.position.x - wx
          const dz = p.mesh.position.z - wz
          if (Math.hypot(dx, dz) <= a.config.hitRadius + 0.35 && p.mesh.position.y < 2.2) {
            const res = wildlife.hitAnimal(a.id, p.weapon.damage)
            if (res) this.handleHit(res, p.mesh.position.clone())
            remove = true
            break
          }
        }
      }

      if (remove) {
        this.group.remove(p.mesh)
        ;(p.mesh.material as THREE.Material).dispose()
        this.projectiles.splice(i, 1)
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!
      s.life -= delta
      s.vel.y -= 10 * delta
      s.mesh.position.addScaledVector(s.vel, delta)
      const scale = Math.max(0, s.life * 2.5)
      s.mesh.scale.setScalar(scale)
      if (s.life <= 0) {
        this.group.remove(s.mesh)
        this.sparks.splice(i, 1)
      }
    }
  }

  dispose(): void {
    this.scene.remove(this.group)
    this.pebbleGeo.dispose()
    this.arrowGeo.dispose()
    this.pelletGeo.dispose()
    this.sparkGeo.dispose()
    this.sparkMat.dispose()
  }
}
