import * as THREE from 'three'
import {
  createCartoonBear,
  createCartoonBoar,
  createCartoonChicken,
  createCartoonDeer,
  createCartoonRabbit,
  createCartoonWolf,
} from '../../assets/animals/cartoon'

export type WildAnimalSpecies =
  | 'rabbit'
  | 'jungle_fowl'
  | 'deer'
  | 'boar'
  | 'wolf'
  | 'bear'

export type WildBehavior = 'prey' | 'skittish' | 'predator'

export interface WildAnimalConfig {
  species: WildAnimalSpecies
  label: string
  minLevel: number
  maxHp: number
  walkSpeed: number
  alertSpeed: number
  detectRadius: number
  hitRadius: number
  xpReward: number
  coinReward: number
  respawnSeconds: number
  behavior: WildBehavior
  minDist: number
  maxDist: number
  count: number
}

export const WILD_ANIMAL_CONFIGS: WildAnimalConfig[] = [
  {
    species: 'rabbit',
    label: 'Kelinci',
    minLevel: 1,
    maxHp: 20,
    walkSpeed: 1.5,
    alertSpeed: 4.8,
    detectRadius: 7.5,
    hitRadius: 0.65,
    xpReward: 15,
    coinReward: 10,
    respawnSeconds: 10,
    behavior: 'prey',
    minDist: 16,
    maxDist: 34,
    count: 5,
  },
  {
    species: 'jungle_fowl',
    label: 'Ayam Hutan',
    minLevel: 2,
    maxHp: 25,
    walkSpeed: 1.6,
    alertSpeed: 4.4,
    detectRadius: 7.0,
    hitRadius: 0.65,
    xpReward: 22,
    coinReward: 15,
    respawnSeconds: 12,
    behavior: 'prey',
    minDist: 18,
    maxDist: 36,
    count: 4,
  },
  {
    species: 'deer',
    label: 'Rusa',
    minLevel: 3,
    maxHp: 55,
    walkSpeed: 2.0,
    alertSpeed: 6.2,
    detectRadius: 10.5,
    hitRadius: 0.95,
    xpReward: 40,
    coinReward: 30,
    respawnSeconds: 16,
    behavior: 'skittish',
    minDist: 22,
    maxDist: 42,
    count: 4,
  },
  {
    species: 'boar',
    label: 'Babi Hutan',
    minLevel: 4,
    maxHp: 80,
    walkSpeed: 2.1,
    alertSpeed: 5.2,
    detectRadius: 9.5,
    hitRadius: 1.0,
    xpReward: 60,
    coinReward: 45,
    respawnSeconds: 18,
    behavior: 'predator',
    minDist: 25,
    maxDist: 44,
    count: 3,
  },
  {
    species: 'wolf',
    label: 'Serigala',
    minLevel: 5,
    maxHp: 110,
    walkSpeed: 2.4,
    alertSpeed: 6.0,
    detectRadius: 12.0,
    hitRadius: 0.95,
    xpReward: 85,
    coinReward: 70,
    respawnSeconds: 22,
    behavior: 'predator',
    minDist: 29,
    maxDist: 47,
    count: 3,
  },
  {
    species: 'bear',
    label: 'Beruang',
    minLevel: 6,
    maxHp: 180,
    walkSpeed: 1.9,
    alertSpeed: 4.5,
    detectRadius: 11.5,
    hitRadius: 1.3,
    xpReward: 140,
    coinReward: 120,
    respawnSeconds: 30,
    behavior: 'predator',
    minDist: 33,
    maxDist: 49,
    count: 2,
  },
]

export interface WildAnimalInstance {
  id: string
  config: WildAnimalConfig
  object: THREE.Group
  badge: THREE.Sprite
  badgeCanvas: HTMLCanvasElement
  badgeCtx: CanvasRenderingContext2D
  badgeTex: THREE.CanvasTexture
  hp: number
  alive: boolean
  respawnTimer: number
  homeX: number
  homeZ: number
  targetX: number
  targetZ: number
  wanderTimer: number
  hitFlash: number
  hopPhase: number
  state: 'wander' | 'flee' | 'chase'
}

function buildWildModel(species: WildAnimalSpecies, seed: number): THREE.Group {
  switch (species) {
    case 'rabbit': {
      const m = createCartoonRabbit(seed)
      m.scale.setScalar(1.18)
      return m
    }
    case 'jungle_fowl': {
      const m = createCartoonChicken(seed)
      m.scale.setScalar(1.12)
      return m
    }
    case 'deer': return createCartoonDeer(seed)
    case 'boar': return createCartoonBoar(seed)
    case 'wolf': return createCartoonWolf(seed)
    case 'bear': return createCartoonBear(seed)
  }
}

function drawBadge(animal: WildAnimalInstance): void {
  const { badgeCtx: ctx, badgeCanvas: canvas, config, hp } = animal
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)

  // Pill background
  ctx.fillStyle = 'rgba(18, 24, 20, 0.78)'
  ctx.beginPath()
  ctx.roundRect(8, 6, w - 16, h - 12, 14)
  ctx.fill()

  // Label + level
  ctx.font = 'bold 20px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = config.behavior === 'predator' ? '#ff9f43' : '#f1f5f9'
  ctx.fillText(`Lv.${config.minLevel} ${config.label}`, w / 2, 30)

  // HP bar
  const barX = 24
  const barY = 40
  const barW = w - 48
  const barH = 12
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.fillRect(barX, barY, barW, barH)

  const ratio = Math.max(0, Math.min(1, hp / config.maxHp))
  ctx.fillStyle = ratio > 0.5 ? '#2ecc71' : ratio > 0.25 ? '#f1c40f' : '#e74c3c'
  ctx.fillRect(barX, barY, barW * ratio, barH)

  animal.badgeTex.needsUpdate = true
}

function createBadgeSprite(config: WildAnimalConfig): Pick<WildAnimalInstance, 'badge' | 'badgeCanvas' | 'badgeCtx' | 'badgeTex'> {
  const badgeCanvas = document.createElement('canvas')
  badgeCanvas.width = 256
  badgeCanvas.height = 68
  const badgeCtx = badgeCanvas.getContext('2d')!
  const badgeTex = new THREE.CanvasTexture(badgeCanvas)
  badgeTex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
  const badge = new THREE.Sprite(mat)
  badge.scale.set(2.1, 0.56, 1)
  const yOffset = config.species === 'bear' ? 2.1 : config.species === 'deer' ? 2.0 : config.species === 'wolf' ? 1.5 : 1.2
  badge.position.set(0, yOffset, 0)
  return { badge, badgeCanvas, badgeCtx, badgeTex }
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export interface HitResult {
  animalId: string
  species: WildAnimalSpecies
  label: string
  damage: number
  hpLeft: number
  killed: boolean
  xpReward: number
  coinReward: number
}

export class ForestWildlifeSystem {
  readonly group = new THREE.Group()
  readonly animals: WildAnimalInstance[] = []
  private readonly rand = createSeededRandom(9092026)

  constructor() {
    this.group.name = 'ForestWildlife'
    this.spawnInitialPack()
  }

  private pickSpot(minDist: number, maxDist: number): [number, number] {
    for (let attempt = 0; attempt < 24; attempt++) {
      const a = this.rand() * Math.PI * 2
      const r = minDist + this.rand() * (maxDist - minDist)
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      // Keep eastern entrance trail clear
      if (x > 6 && Math.abs(z) < 6) continue
      // Keep hunting lodge & camp clear
      if (x > -12 && x < 13 && z > -16 && z < 7) continue
      return [x, z]
    }
    return [-22, 18]
  }

  private spawnInitialPack(): void {
    let idx = 0
    for (const cfg of WILD_ANIMAL_CONFIGS) {
      for (let i = 0; i < cfg.count; i++) {
        idx++
        const [x, z] = this.pickSpot(cfg.minDist, cfg.maxDist)
        const model = buildWildModel(cfg.species, idx)
        model.position.set(x, 0, z)
        model.rotation.y = this.rand() * Math.PI * 2

        const badgeParts = createBadgeSprite(cfg)
        model.add(badgeParts.badge)
        this.group.add(model)

        const instance: WildAnimalInstance = {
          id: `wild_${cfg.species}_${i + 1}`,
          config: cfg,
          object: model,
          ...badgeParts,
          hp: cfg.maxHp,
          alive: true,
          respawnTimer: 0,
          homeX: x,
          homeZ: z,
          targetX: x,
          targetZ: z,
          wanderTimer: 1 + this.rand() * 3,
          hitFlash: 0,
          hopPhase: this.rand() * Math.PI * 2,
          state: 'wander',
        }
        drawBadge(instance)
        this.animals.push(instance)
      }
    }
  }

  /** Apply damage to a wild animal (hook for Stage 3 weapons: ketapel, panah, pistol). */
  hitAnimal(id: string, damage: number): HitResult | null {
    const a = this.animals.find((x) => x.id === id)
    if (!a || !a.alive) return null
    a.hp = Math.max(0, a.hp - damage)
    a.hitFlash = 0.25
    const killed = a.hp <= 0
    if (killed) {
      a.alive = false
      a.respawnTimer = a.config.respawnSeconds
      a.object.visible = false
    } else {
      drawBadge(a)
      // Alerted immediately when hit
      a.state = a.config.behavior === 'predator' ? 'chase' : 'flee'
    }
    return {
      animalId: a.id,
      species: a.config.species,
      label: a.config.label,
      damage,
      hpLeft: a.hp,
      killed,
      xpReward: killed ? a.config.xpReward : 0,
      coinReward: killed ? a.config.coinReward : 0,
    }
  }

  /** Local positions are relative to the Forest zone center. */
  update(delta: number, playerLocalX?: number, playerLocalZ?: number): void {
    const hasPlayer = playerLocalX !== undefined && playerLocalZ !== undefined
    for (const a of this.animals) {
      if (!a.alive) {
        a.respawnTimer -= delta
        if (a.respawnTimer <= 0) {
          const [rx, rz] = this.pickSpot(a.config.minDist, a.config.maxDist)
          a.homeX = rx
          a.homeZ = rz
          a.targetX = rx
          a.targetZ = rz
          a.hp = a.config.maxHp
          a.alive = true
          a.state = 'wander'
          a.object.position.set(rx, 0, rz)
          a.object.visible = true
          drawBadge(a)
        }
        continue
      }

      const pos = a.object.position
      let moveX = 0
      let moveZ = 0
      let speed = a.config.walkSpeed

      if (hasPlayer) {
        const dx = playerLocalX - pos.x
        const dz = playerLocalZ - pos.z
        const dist = Math.hypot(dx, dz)

        // Safe camp zone: predators stop chasing near the lodge/campfire
        const playerInSafeCamp = playerLocalX > -11 && playerLocalX < 13 && playerLocalZ > -14 && playerLocalZ < 6

        if (dist < a.config.detectRadius && !playerInSafeCamp) {
          if (a.config.behavior === 'predator') {
            a.state = 'chase'
            if (dist > 1.35) {
              moveX = dx / Math.max(0.001, dist)
              moveZ = dz / Math.max(0.001, dist)
              speed = a.config.alertSpeed
            }
          } else {
            a.state = 'flee'
            moveX = -dx / Math.max(0.001, dist)
            moveZ = -dz / Math.max(0.001, dist)
            speed = a.config.alertSpeed
          }
        } else if (a.state !== 'wander') {
          a.state = 'wander'
          a.wanderTimer = 0
        }

        // Only show floating badge when near player or injured
        a.badge.visible = dist < 18 || a.hp < a.config.maxHp
      } else {
        a.badge.visible = a.hp < a.config.maxHp
      }

      if (a.state === 'wander') {
        a.wanderTimer -= delta
        const tx = a.targetX - pos.x
        const tz = a.targetZ - pos.z
        const tdist = Math.hypot(tx, tz)
        if (tdist < 0.8 || a.wanderTimer <= 0) {
          const ang = this.rand() * Math.PI * 2
          const rad = 2.5 + this.rand() * 7.5
          a.targetX = a.homeX + Math.cos(ang) * rad
          a.targetZ = a.homeZ + Math.sin(ang) * rad
          a.wanderTimer = 2.5 + this.rand() * 4.0
        } else {
          moveX = tx / tdist
          moveZ = tz / tdist
        }
      }

      const moving = moveX !== 0 || moveZ !== 0
      if (moving) {
        let nextX = pos.x + moveX * speed * delta
        let nextZ = pos.z + moveZ * speed * delta
        // Keep within forest boundary ring
        const r = Math.hypot(nextX, nextZ)
        if (r > 50) {
          nextX = (nextX / r) * 50
          nextZ = (nextZ / r) * 50
        }
        // Keep out of safe camp clearing
        if (nextX > -11 && nextX < 13 && nextZ > -14 && nextZ < 6) {
          a.targetX = a.homeX
          a.targetZ = a.homeZ
        } else {
          pos.x = nextX
          pos.z = nextZ
        }

        const desiredYaw = Math.atan2(moveX, moveZ)
        let yawDiff = ((desiredYaw - a.object.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI
        if (yawDiff < -Math.PI) yawDiff += Math.PI * 2
        a.object.rotation.y += yawDiff * Math.min(1, delta * 8)

        const anim = a.object.userData.animation as { update?: (d: number, m: boolean) => void } | undefined
        if (anim?.update) {
          anim.update(delta, true)
        } else {
          a.hopPhase += delta * (a.state === 'flee' ? 14 : 7)
          pos.y = Math.abs(Math.sin(a.hopPhase)) * 0.22
        }
      } else {
        pos.y *= Math.max(0, 1 - delta * 10)
        const anim = a.object.userData.animation as { update?: (d: number, m: boolean) => void } | undefined
        anim?.update?.(delta, false)
      }

      if (a.hitFlash > 0) {
        a.hitFlash = Math.max(0, a.hitFlash - delta)
        const pulse = 1 + Math.sin(a.hitFlash * 40) * 0.08
        a.object.scale.setScalar(a.config.species === 'rabbit' ? 1.18 * pulse : a.config.species === 'jungle_fowl' ? 1.12 * pulse : pulse)
      } else {
        const baseScale = a.config.species === 'rabbit' ? 1.18 : a.config.species === 'jungle_fowl' ? 1.12 : 1
        a.object.scale.setScalar(baseScale)
      }
    }
  }
}
