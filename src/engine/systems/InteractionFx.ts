import * as THREE from 'three'

export type BurstKind = 'star' | 'bubble' | 'crumb' | 'whistle' | 'straw' | 'water' | 'wool'

interface BurstSprite {
  sprite: THREE.Sprite
  elapsed: number
  duration: number
  vel: THREE.Vector3
  gravity: number
  baseScale: number
}

interface HayPile {
  group: THREE.Group
  elapsed: number
  duration: number
}

interface BathSequence {
  animal: THREE.Object3D
  player: THREE.Object3D
  bucket: THREE.Group
  elapsed: number
  duration: number
  splashTimer: number
  bubbleTimer: number
  phase: 'pour1' | 'scrub' | 'pour2'
  onFinish?: () => void
}

interface FeedBasketProp {
  group: THREE.Group
  player: THREE.Object3D
  elapsed: number
  duration: number
  mode: 'hay' | 'crumb'
}

interface ShearSequence {
  sheep: THREE.Object3D
  player: THREE.Object3D
  shears: THREE.Group
  elapsed: number
  duration: number
  puffTimer: number
  origScale: THREE.Vector3
  regrowDone: boolean
  onFinish?: () => void
}

interface RegrowState {
  animal: THREE.Object3D
  origScale: THREE.Vector3
  elapsed: number
  duration: number
}

interface TugSequence {
  animal: THREE.Object3D
  player: THREE.Object3D
  rope: THREE.Mesh
  elapsed: number
  duration: number
  origPos: THREE.Vector3
  onFinish?: () => void
}

interface WaterTroughSequence {
  animal: THREE.Object3D
  player: THREE.Object3D
  bucket: THREE.Group
  trough: THREE.Group
  waterMesh: THREE.Mesh
  elapsed: number
  duration: number
  splashTimer: number
  filled: boolean
  onFinish?: () => void
}

interface FloatingSign {
  sprite: THREE.Sprite
  target: THREE.Object3D
  elapsed: number
  duration: number
  height: number
}

interface TeaBreakProp {
  cups: THREE.Group[]
  targets: THREE.Object3D[]
  elapsed: number
  duration: number
  steamTimer: number
}

interface CampfireState {
  group: THREE.Group
  flameOuter: THREE.Mesh
  flameInner: THREE.Mesh
  light: THREE.PointLight
  elapsed: number
  sparkTimer: number
}

interface TreeShakeState {
  tree: THREE.Object3D
  baseRotZ: number
  elapsed: number
  duration: number
  fruits: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; age: number }>
  onFinish?: () => void
}

interface ThrownBall {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  state: 'flying' | 'rest' | 'returning'
  age: number
  carrier: THREE.Object3D | null
}

/**
 * Lightweight pooled 3D VFX for button-driven NPC & animal interactions:
 * - Star / soap bubble / feed crumb / whistle ring bursts
 * - Fetch ball throw physics (companion dog/cat/rabbit retrieves it!)
 * - Simple shared rain umbrella canopy for outdoor NPCs during daytime rain
 */
export class InteractionFx {
  private sprites: BurstSprite[] = []
  private hayPiles: HayPile[] = []
  private baths: BathSequence[] = []
  private feedBaskets: FeedBasketProp[] = []
  private shears: ShearSequence[] = []
  private regrows: RegrowState[] = []
  private tugs: TugSequence[] = []
  private troughs: WaterTroughSequence[] = []
  private floatingSigns: FloatingSign[] = []
  private teaBreaks: TeaBreakProp[] = []
  private campfire: CampfireState | null = null
  private treeShakes: TreeShakeState[] = []
  private cupGeo: THREE.CylinderGeometry | null = null
  private cupMat: THREE.MeshStandardMaterial | null = null
  private teaMat: THREE.MeshStandardMaterial | null = null
  private logGeo: THREE.CylinderGeometry | null = null
  private logMat: THREE.MeshStandardMaterial | null = null
  private flameOuterGeo: THREE.ConeGeometry | null = null
  private flameInnerGeo: THREE.ConeGeometry | null = null
  private flameOuterMat: THREE.MeshBasicMaterial | null = null
  private flameInnerMat: THREE.MeshBasicMaterial | null = null
  private fruitGeo: THREE.SphereGeometry | null = null
  private fruitRedMat: THREE.MeshStandardMaterial | null = null
  private fruitOrangeMat: THREE.MeshStandardMaterial | null = null
  private hayMoundGeo: THREE.CylinderGeometry | null = null
  private hayStrandGeo: THREE.BoxGeometry | null = null
  private hayMat: THREE.MeshStandardMaterial | null = null
  private hayDarkMat: THREE.MeshStandardMaterial | null = null
  private bucketBodyGeo: THREE.CylinderGeometry | null = null
  private bucketWaterGeo: THREE.CircleGeometry | null = null
  private bucketHandleGeo: THREE.TorusGeometry | null = null
  private bucketWoodMat: THREE.MeshStandardMaterial | null = null
  private bucketIronMat: THREE.MeshStandardMaterial | null = null
  private bucketWaterMat: THREE.MeshStandardMaterial | null = null
  private basketMat: THREE.MeshStandardMaterial | null = null
  private grainMat: THREE.MeshStandardMaterial | null = null
  private ropeGeo: THREE.CylinderGeometry | null = null
  private ropeMat: THREE.MeshStandardMaterial | null = null
  private shearBladeGeo: THREE.BoxGeometry | null = null
  private shearMat: THREE.MeshStandardMaterial | null = null
  private troughOuterGeo: THREE.BoxGeometry | null = null
  private troughWaterGeo: THREE.PlaneGeometry | null = null
  private textures = new Map<BurstKind, THREE.CanvasTexture>()
  private ball: ThrownBall | null = null
  private ballGeo: THREE.SphereGeometry | null = null
  private ballMat: THREE.MeshStandardMaterial | null = null
  private umbrellaGeo: THREE.ConeGeometry | null = null
  private umbrellaPoleGeo: THREE.CylinderGeometry | null = null
  private umbrellaMat: THREE.MeshStandardMaterial | null = null
  private umbrellaPoleMat: THREE.MeshStandardMaterial | null = null
  private umbrellas = new Map<THREE.Object3D, THREE.Group>()

  constructor(private readonly scene: THREE.Scene) {}

  private getTexture(kind: BurstKind): THREE.CanvasTexture {
    const cached = this.textures.get(kind)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 64, 64)
    if (kind === 'star') {
      ctx.fillStyle = '#ffd166'
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2
        const r = i % 2 === 0 ? 24 : 10
        const x = 32 + Math.cos(a) * r
        const y = 32 + Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    } else if (kind === 'bubble') {
      const grad = ctx.createRadialGradient(24, 22, 4, 32, 32, 24)
      grad.addColorStop(0, 'rgba(255,255,255,0.95)')
      grad.addColorStop(0.7, 'rgba(125,211,252,0.55)')
      grad.addColorStop(1, 'rgba(56,189,248,0.0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(32, 32, 24, 0, Math.PI * 2)
      ctx.fill()
    } else if (kind === 'crumb') {
      ctx.fillStyle = '#f5b041'
      ctx.beginPath()
      ctx.arc(32, 32, 16, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fde68a'
      ctx.beginPath()
      ctx.arc(27, 27, 6, 0, Math.PI * 2)
      ctx.fill()
    } else if (kind === 'straw') {
      ctx.fillStyle = '#eab308'
      ctx.save()
      ctx.translate(32, 32)
      ctx.rotate(-0.35)
      ctx.fillRect(-22, -5, 44, 10)
      ctx.fillStyle = '#fef08a'
      ctx.fillRect(-18, -3, 36, 4)
      ctx.restore()
    } else if (kind === 'water') {
      const grad = ctx.createRadialGradient(26, 20, 4, 32, 34, 22)
      grad.addColorStop(0, 'rgba(224,242,254,0.95)')
      grad.addColorStop(0.55, 'rgba(56,189,248,0.88)')
      grad.addColorStop(1, 'rgba(2,132,199,0.0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(32, 34, 20, 0, Math.PI * 2)
      ctx.fill()
    } else if (kind === 'wool') {
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      const puffs = [[24, 34, 14], [38, 34, 13], [31, 24, 15], [31, 38, 12]]
      for (const [cx, cy, cr] of puffs) {
        ctx.beginPath()
        ctx.arc(cx!, cy!, cr!, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(226,232,240,0.65)'
      ctx.beginPath()
      ctx.arc(34, 39, 9, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(32, 32, 22, 0, Math.PI * 2)
      ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    this.textures.set(kind, tex)
    return tex
  }

  spawnBurst(origin: THREE.Vector3, kind: BurstKind, count = 5): void {
    const tex = this.getTexture(kind)
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 1,
        depthTest: kind !== 'whistle',
        depthWrite: false,
      })
      const sprite = new THREE.Sprite(mat)
      sprite.position.set(
        origin.x + (Math.random() - 0.5) * 0.5,
        origin.y + (kind === 'whistle' ? 1.4 : 1.0),
        origin.z + (Math.random() - 0.5) * 0.5,
      )
      const baseScale = kind === 'whistle' ? 0.8 : kind === 'crumb' ? 0.22 : kind === 'straw' ? 0.26 : kind === 'water' ? 0.28 : kind === 'wool' ? 0.36 : 0.34
      sprite.scale.setScalar(baseScale)
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4
      const speed = kind === 'crumb' ? 1.6 + Math.random() * 1.4 : kind === 'water' ? 1.3 + Math.random() * 1.0 : kind === 'wool' ? 0.8 + Math.random() * 0.6 : kind === 'straw' ? 1.0 + Math.random() * 0.8 : kind === 'bubble' ? 0.4 : 0.9
      const vel = new THREE.Vector3(
        kind === 'whistle' ? 0 : Math.cos(angle) * speed,
        kind === 'crumb' ? 2.4 + Math.random() * 0.9 : kind === 'water' ? 1.6 + Math.random() * 0.9 : kind === 'wool' ? 1.15 + Math.random() * 0.5 : kind === 'straw' ? 1.3 + Math.random() * 0.5 : kind === 'whistle' ? 0.2 : 1.2 + Math.random() * 0.6,
        kind === 'whistle' ? 0 : Math.sin(angle) * speed,
      )
      this.scene.add(sprite)
      this.sprites.push({
        sprite,
        elapsed: 0,
        duration: kind === 'whistle' ? 0.75 : kind === 'crumb' ? 0.8 : kind === 'water' ? 0.65 : kind === 'wool' ? 1.35 : kind === 'straw' ? 0.95 : 1.1,
        vel,
        gravity: kind === 'crumb' ? 7.8 : kind === 'water' ? 9.5 : kind === 'wool' ? 1.8 : kind === 'straw' ? 4.8 : kind === 'bubble' ? -0.45 : 0.4,
        baseScale,
      })
    }
  }

  /** Place a temporary golden hay pile in front of grazing livestock (cow/buffalo/horse/sheep/goat). */
  spawnHayPile(pos: THREE.Vector3, duration = 6.5): void {
    if (!this.hayMoundGeo) this.hayMoundGeo = new THREE.CylinderGeometry(0.28, 0.52, 0.26, 9)
    if (!this.hayStrandGeo) this.hayStrandGeo = new THREE.BoxGeometry(0.62, 0.05, 0.08)
    if (!this.hayMat) this.hayMat = new THREE.MeshStandardMaterial({ color: 0xdfb143, roughness: 0.92 })
    if (!this.hayDarkMat) this.hayDarkMat = new THREE.MeshStandardMaterial({ color: 0xb88628, roughness: 0.95 })

    const group = new THREE.Group()
    group.position.set(pos.x, 0, pos.z)

    const mound = new THREE.Mesh(this.hayMoundGeo, this.hayMat)
    mound.position.y = 0.13
    group.add(mound)

    const strandAngles = [0.2, 1.1, 2.0, -0.6, 0.75]
    for (let i = 0; i < strandAngles.length; i++) {
      const strand = new THREE.Mesh(this.hayStrandGeo, i % 2 === 0 ? this.hayMat : this.hayDarkMat)
      const a = strandAngles[i]!
      strand.position.set(Math.cos(a) * 0.12, 0.18 + (i % 2) * 0.05, Math.sin(a) * 0.12)
      strand.rotation.set((i % 2 ? 0.18 : -0.16), a, (i % 3 - 1) * 0.12)
      group.add(strand)
    }

    this.scene.add(group)
    this.hayPiles.push({ group, elapsed: 0, duration })
  }

  /** Show a woven feed basket / bucket prop in the player's hands while feeding hay or grain. */
  spawnFeedBasket(player: THREE.Object3D, mode: 'hay' | 'crumb'): void {
    if (!this.bucketBodyGeo) this.bucketBodyGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10)
    if (!this.bucketHandleGeo) this.bucketHandleGeo = new THREE.TorusGeometry(0.18, 0.016, 6, 14, Math.PI)
    if (!this.bucketIronMat) this.bucketIronMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.6, roughness: 0.4 })
    if (!this.basketMat) this.basketMat = new THREE.MeshStandardMaterial({ color: 0xc29558, roughness: 0.9 })
    if (!this.hayMat) this.hayMat = new THREE.MeshStandardMaterial({ color: 0xdfb143, roughness: 0.92 })
    if (!this.grainMat) this.grainMat = new THREE.MeshStandardMaterial({ color: 0xf5b041, roughness: 0.85 })
    if (!this.bucketWaterGeo) this.bucketWaterGeo = new THREE.CircleGeometry(0.165, 10)

    const group = new THREE.Group()
    const body = new THREE.Mesh(this.bucketBodyGeo, this.basketMat)
    group.add(body)
    const fill = new THREE.Mesh(this.bucketWaterGeo, mode === 'hay' ? this.hayMat : this.grainMat)
    fill.rotation.x = -Math.PI / 2
    fill.position.y = 0.12
    group.add(fill)
    const handle = new THREE.Mesh(this.bucketHandleGeo, this.bucketIronMat)
    handle.position.y = 0.12
    group.add(handle)
    this.scene.add(group)

    this.feedBaskets.push({ group, player, elapsed: 0, duration: 1.15, mode })
  }

  /** Animated sheep shearing: clipping shears, floating wool puffs, visible fleece thinning & gradual regrowth. */
  startShear(sheep: THREE.Object3D, player: THREE.Object3D, onFinish?: () => void): void {
    if (this.shears.some((s) => s.sheep === sheep)) return
    if (!this.shearBladeGeo) this.shearBladeGeo = new THREE.BoxGeometry(0.05, 0.03, 0.34)
    if (!this.shearMat) this.shearMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 })

    const shears = new THREE.Group()
    const bladeA = new THREE.Mesh(this.shearBladeGeo, this.shearMat)
    bladeA.position.z = 0.12
    bladeA.name = 'bladeA'
    const bladeB = new THREE.Mesh(this.shearBladeGeo, this.shearMat)
    bladeB.position.z = 0.12
    bladeB.name = 'bladeB'
    shears.add(bladeA, bladeB)
    this.scene.add(shears)

    const pPlay = player.children[0]?.userData?.playAction as ((pose: string) => boolean) | undefined
    pPlay?.('working')

    this.shears.push({
      sheep,
      player,
      shears,
      elapsed: 0,
      duration: 2.2,
      puffTimer: 0,
      origScale: sheep.scale.clone(),
      regrowDone: false,
      onFinish,
    })
  }

  /** Playful tug-of-war / chase animation between player and dog/cat with a taut rope prop. */
  startTugPlay(animal: THREE.Object3D, player: THREE.Object3D, onFinish?: () => void): void {
    if (this.tugs.some((t) => t.animal === animal)) return
    if (!this.ropeGeo) this.ropeGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 7)
    if (!this.ropeMat) this.ropeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 })

    const rope = new THREE.Mesh(this.ropeGeo, this.ropeMat)
    this.scene.add(rope)
    const pPlay = player.children[0]?.userData?.playAction as ((pose: string) => boolean) | undefined
    pPlay?.('working')

    this.tugs.push({
      animal,
      player,
      rope,
      elapsed: 0,
      duration: 3.2,
      origPos: animal.position.clone(),
      onFinish,
    })
  }

  /** Fill a wooden drinking trough with water from the bucket so livestock can lower their head and drink. */
  startWaterTrough(animal: THREE.Object3D, player: THREE.Object3D, onFinish?: () => void): void {
    if (this.troughs.some((t) => t.animal === animal)) return
    if (!this.bucketBodyGeo) this.bucketBodyGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10)
    if (!this.bucketWaterGeo) this.bucketWaterGeo = new THREE.CircleGeometry(0.165, 10)
    if (!this.bucketHandleGeo) this.bucketHandleGeo = new THREE.TorusGeometry(0.18, 0.016, 6, 14, Math.PI)
    if (!this.bucketWoodMat) this.bucketWoodMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85 })
    if (!this.bucketIronMat) this.bucketIronMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.6, roughness: 0.4 })
    if (!this.bucketWaterMat) this.bucketWaterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.1 })
    if (!this.troughOuterGeo) this.troughOuterGeo = new THREE.BoxGeometry(1.15, 0.34, 0.56)
    if (!this.troughWaterGeo) this.troughWaterGeo = new THREE.PlaneGeometry(0.98, 0.42)

    const awp = new THREE.Vector3()
    animal.getWorldPosition(awp)
    const trough = new THREE.Group()
    trough.position.set(
      awp.x + Math.sin(animal.rotation.y) * 1.25,
      0,
      awp.z + Math.cos(animal.rotation.y) * 1.25,
    )
    trough.rotation.y = animal.rotation.y
    const box = new THREE.Mesh(this.troughOuterGeo, this.bucketWoodMat)
    box.position.y = 0.17
    trough.add(box)
    const waterMesh = new THREE.Mesh(this.troughWaterGeo, this.bucketWaterMat)
    waterMesh.rotation.x = -Math.PI / 2
    waterMesh.position.y = 0.16
    waterMesh.scale.set(0.01, 0.01, 1)
    trough.add(waterMesh)
    this.scene.add(trough)

    const bucket = new THREE.Group()
    const body = new THREE.Mesh(this.bucketBodyGeo, this.bucketWoodMat)
    bucket.add(body)
    const bWater = new THREE.Mesh(this.bucketWaterGeo, this.bucketWaterMat)
    bWater.rotation.x = -Math.PI / 2
    bWater.position.y = 0.12
    bucket.add(bWater)
    const handle = new THREE.Mesh(this.bucketHandleGeo, this.bucketIronMat)
    handle.position.y = 0.12
    bucket.add(handle)
    this.scene.add(bucket)

    const pPlay = player.children[0]?.userData?.playAction as ((pose: string) => boolean) | undefined
    pPlay?.('gift')

    this.troughs.push({
      animal,
      player,
      bucket,
      trough,
      waterMesh,
      elapsed: 0,
      duration: 6.8,
      splashTimer: 0,
      filled: false,
      onFinish,
    })
  }

  /** Show floating emoji badge (e.g. RPS ✊/✋/✌️) above an actor for a short duration. */
  spawnFloatingEmoji(target: THREE.Object3D, emoji: string, duration = 2.1, height = 2.15): void {
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 96
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'rgba(15, 23, 35, 0.78)'
    ctx.beginPath()
    ctx.arc(48, 48, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.font = '50px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(emoji, 48, 52)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
    const sprite = new THREE.Sprite(mat)
    const wp = new THREE.Vector3()
    target.getWorldPosition(wp)
    sprite.position.set(wp.x, wp.y + height, wp.z)
    sprite.scale.setScalar(0.65)
    this.scene.add(sprite)
    this.floatingSigns.push({ sprite, target, elapsed: 0, duration, height })
  }

  /** Place warm steaming tea cups in front of both player & NPC while sitting together. */
  spawnTeaBreak(npc: THREE.Object3D, player: THREE.Object3D, duration = 5.5): void {
    if (!this.cupGeo) this.cupGeo = new THREE.CylinderGeometry(0.085, 0.065, 0.14, 10)
    if (!this.cupMat) this.cupMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    if (!this.teaMat) this.teaMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.2 })
    if (!this.bucketWaterGeo) this.bucketWaterGeo = new THREE.CircleGeometry(0.165, 10)

    const targets = [player, npc]
    const cups: THREE.Group[] = []
    for (const _t of targets) {
      const cup = new THREE.Group()
      const body = new THREE.Mesh(this.cupGeo, this.cupMat)
      cup.add(body)
      const tea = new THREE.Mesh(this.bucketWaterGeo, this.teaMat)
      tea.rotation.x = -Math.PI / 2
      tea.scale.setScalar(0.45)
      tea.position.y = 0.068
      cup.add(tea)
      this.scene.add(cup)
      cups.push(cup)
    }
    this.teaBreaks.push({ cups, targets, elapsed: 0, duration, steamTimer: 0 })
  }

  /** Place or extinguish a glowing warm campfire prop in front of the player. */
  toggleCampfire(pos: THREE.Vector3): boolean {
    if (this.campfire) {
      this.campfire.group.parent?.remove(this.campfire.group)
      this.campfire = null
      return false
    }
    if (!this.logGeo) this.logGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.92, 7)
    if (!this.logMat) this.logMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 })
    if (!this.flameOuterGeo) this.flameOuterGeo = new THREE.ConeGeometry(0.28, 0.68, 7)
    if (!this.flameInnerGeo) this.flameInnerGeo = new THREE.ConeGeometry(0.16, 0.44, 7)
    if (!this.flameOuterMat) this.flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 })
    if (!this.flameInnerMat) this.flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })

    const group = new THREE.Group()
    group.position.set(pos.x, 0, pos.z)
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(this.logGeo, this.logMat)
      log.position.y = 0.08
      log.rotation.set(0, (i * Math.PI) / 3, Math.PI / 2)
      group.add(log)
    }
    const flameOuter = new THREE.Mesh(this.flameOuterGeo, this.flameOuterMat)
    flameOuter.position.y = 0.36
    const flameInner = new THREE.Mesh(this.flameInnerGeo, this.flameInnerMat)
    flameInner.position.y = 0.28
    group.add(flameOuter, flameInner)
    const light = new THREE.PointLight(0xff9f43, 2.2, 12, 1.5)
    light.position.y = 0.9
    group.add(light)
    this.scene.add(group)
    this.campfire = { group, flameOuter, flameInner, light, elapsed: 0, sparkTimer: 0 }
    return true
  }

  /** Dynamically wobble a tree and drop bouncing fruit from its canopy. */
  startTreeShake(tree: THREE.Object3D, onFinish?: () => void): void {
    if (this.treeShakes.some((s) => s.tree === tree)) return
    if (!this.fruitGeo) this.fruitGeo = new THREE.SphereGeometry(0.14, 9, 8)
    if (!this.fruitRedMat) this.fruitRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
    if (!this.fruitOrangeMat) this.fruitOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })

    const twp = new THREE.Vector3()
    tree.getWorldPosition(twp)
    const fruits: TreeShakeState['fruits'] = []
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(this.fruitGeo, i % 2 === 0 ? this.fruitRedMat : this.fruitOrangeMat)
      const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.4
      mesh.position.set(twp.x + Math.cos(angle) * 0.9, 2.9 + Math.random() * 0.8, twp.z + Math.sin(angle) * 0.9)
      this.scene.add(mesh)
      fruits.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * (1.2 + Math.random() * 0.8), 1.4 + Math.random() * 0.8, Math.sin(angle) * (1.2 + Math.random() * 0.8)),
        age: 0,
      })
    }
    this.treeShakes.push({ tree, baseRotZ: tree.rotation.z, elapsed: 0, duration: 2.2, fruits, onFinish })
  }

  /**
   * 3-step animal bathing sequence:
   * 1) Pour water from a wooden livestock bucket (0.0s - 0.9s)
   * 2) Scrub with soap bubbles (0.9s - 2.2s)
   * 3) Rinse with bucket again + finish sparkles (2.2s - 3.1s)
   */
  startBath(animal: THREE.Object3D, player: THREE.Object3D, onFinish?: () => void): void {
    // Avoid stacking two baths on the same animal
    if (this.baths.some((b) => b.animal === animal)) return
    if (!this.bucketBodyGeo) this.bucketBodyGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10)
    if (!this.bucketWaterGeo) this.bucketWaterGeo = new THREE.CircleGeometry(0.165, 10)
    if (!this.bucketHandleGeo) this.bucketHandleGeo = new THREE.TorusGeometry(0.18, 0.016, 6, 14, Math.PI)
    if (!this.bucketWoodMat) this.bucketWoodMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85 })
    if (!this.bucketIronMat) this.bucketIronMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.6, roughness: 0.4 })
    if (!this.bucketWaterMat) this.bucketWaterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.1 })

    const bucket = new THREE.Group()
    const body = new THREE.Mesh(this.bucketBodyGeo, this.bucketWoodMat)
    bucket.add(body)
    const water = new THREE.Mesh(this.bucketWaterGeo, this.bucketWaterMat)
    water.rotation.x = -Math.PI / 2
    water.position.y = 0.12
    bucket.add(water)
    const handle = new THREE.Mesh(this.bucketHandleGeo, this.bucketIronMat)
    handle.position.y = 0.12
    bucket.add(handle)
    this.scene.add(bucket)

    const pModel = player.userData?.playerModel as THREE.Object3D | undefined
    const pPlay = (pModel?.userData?.playAction ?? player.children[0]?.userData?.playAction) as ((pose: string) => boolean) | undefined
    pPlay?.('gift')

    this.baths.push({
      animal,
      player,
      bucket,
      elapsed: 0,
      duration: 3.1,
      splashTimer: 0,
      bubbleTimer: 0,
      phase: 'pour1',
      onFinish,
    })
  }

  throwBall(origin: THREE.Vector3, yaw: number): THREE.Vector3 {
    if (!this.ballGeo) this.ballGeo = new THREE.SphereGeometry(0.18, 10, 8)
    if (!this.ballMat) this.ballMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
    if (this.ball) {
      this.scene.remove(this.ball.mesh)
      this.ball = null
    }
    const mesh = new THREE.Mesh(this.ballGeo, this.ballMat)
    mesh.castShadow = false
    mesh.position.set(origin.x + Math.sin(yaw) * 0.8, 1.1, origin.z + Math.cos(yaw) * 0.8)
    this.scene.add(mesh)
    const vel = new THREE.Vector3(Math.sin(yaw) * 6.8, 4.4, Math.cos(yaw) * 6.8)
    this.ball = { mesh, vel, state: 'flying', age: 0, carrier: null }
    return mesh.position
  }

  getBallState(): ThrownBall | null {
    return this.ball
  }

  clearBall(): void {
    if (!this.ball) return
    this.scene.remove(this.ball.mesh)
    this.ball = null
  }

  private ensureUmbrellaAssets(): void {
    if (!this.umbrellaGeo) this.umbrellaGeo = new THREE.ConeGeometry(0.76, 0.3, 8)
    if (!this.umbrellaPoleGeo) this.umbrellaPoleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6)
    if (!this.umbrellaMat) this.umbrellaMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 })
    if (!this.umbrellaPoleMat) this.umbrellaPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  }

  syncRainUmbrellas(npcs: THREE.Object3D[], show: boolean): void {
    if (!show) {
      for (const [npc, umb] of this.umbrellas) {
        npc.remove(umb)
      }
      this.umbrellas.clear()
      return
    }
    this.ensureUmbrellaAssets()
    const activeSet = new Set(npcs.slice(0, 6))
    for (const [npc, umb] of this.umbrellas) {
      if (!activeSet.has(npc)) {
        npc.remove(umb)
        this.umbrellas.delete(npc)
      }
    }
    for (const npc of activeSet) {
      if (this.umbrellas.has(npc)) continue
      const g = new THREE.Group()
      g.name = 'NpcRainUmbrella'
      const canopy = new THREE.Mesh(this.umbrellaGeo!, this.umbrellaMat!)
      canopy.position.set(0.2, 2.25, 0.1)
      const pole = new THREE.Mesh(this.umbrellaPoleGeo!, this.umbrellaPoleMat!)
      pole.position.set(0.2, 1.72, 0.1)
      g.add(canopy, pole)
      npc.add(g)
      this.umbrellas.set(npc, g)
    }
  }

  update(dt: number, playerPos: THREE.Vector3, retriever: THREE.Object3D | null, onBallReturned?: () => void): void {
    // Particles
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i]!
      s.elapsed += dt
      const t = s.elapsed / s.duration
      if (t >= 1) {
        this.scene.remove(s.sprite)
        s.sprite.material.dispose()
        this.sprites.splice(i, 1)
        continue
      }
      s.vel.y -= s.gravity * dt
      s.sprite.position.addScaledVector(s.vel, dt)
      if (s.sprite.position.y < 0.08) {
        s.sprite.position.y = 0.08
        s.vel.multiplyScalar(0.45)
        s.vel.y = Math.abs(s.vel.y) * 0.25
      }
      if (s.baseScale >= 0.75) {
        s.sprite.scale.setScalar(s.baseScale + t * 5.2)
      } else {
        s.sprite.scale.setScalar(s.baseScale * (1 - t * 0.25))
      }
      s.sprite.material.opacity = 1 - t * t
    }

    // Fetch ball physics + companion retrieval
    for (let i = this.hayPiles.length - 1; i >= 0; i--) {
      const h = this.hayPiles[i]!
      h.elapsed += dt
      const t = h.elapsed / h.duration
      if (t >= 1) {
        h.group.parent?.remove(h.group)
        this.hayPiles.splice(i, 1)
        continue
      }
      // Subtle pop-in, stay full while eating, shrink smoothly at the end
      let s = 1
      if (t < 0.08) {
        const k = t / 0.08
        s = 0.2 + 0.8 * (1 - Math.pow(1 - k, 3))
      } else if (t > 0.78) {
        const k = (t - 0.78) / 0.22
        s = Math.max(0.01, 1 - k * k)
      }
      h.group.scale.set(s, s, s)
    }

    for (let i = this.baths.length - 1; i >= 0; i--) {
      const b = this.baths[i]!
      b.elapsed += dt
      const awp = new THREE.Vector3()
      b.animal.getWorldPosition(awp)
      const pPlay = b.player.children[0]?.userData?.playAction as ((pose: string) => boolean) | undefined
      const yaw = b.player.rotation.y

      if (b.elapsed >= b.duration) {
        b.bucket.parent?.remove(b.bucket)
        this.spawnBurst(awp, 'star', 7)
        this.spawnBurst(awp, 'bubble', 5)
        b.onFinish?.()
        this.baths.splice(i, 1)
        continue
      }

      if (b.elapsed < 0.9) {
        // Phase 1: Pour water from wooden bucket
        const k = b.elapsed / 0.9
        const tilt = Math.sin(k * Math.PI) * 1.35
        b.bucket.visible = true
        b.bucket.position.set(
          b.player.position.x + Math.sin(yaw) * 0.58,
          1.08 + Math.sin(k * Math.PI) * 0.16,
          b.player.position.z + Math.cos(yaw) * 0.58,
        )
        b.bucket.rotation.set(tilt, yaw, 0)
        b.splashTimer -= dt
        if (b.splashTimer <= 0) {
          b.splashTimer = 0.14
          this.spawnBurst(new THREE.Vector3(awp.x, awp.y + 0.15, awp.z), 'water', 6)
        }
      } else if (b.elapsed < 2.2) {
        // Phase 2: Scrub with soap bubbles
        if (b.phase !== 'scrub') {
          b.phase = 'scrub'
          pPlay?.('working')
        }
        b.bucket.visible = false
        b.bubbleTimer -= dt
        if (b.bubbleTimer <= 0) {
          b.bubbleTimer = 0.2
          this.spawnBurst(new THREE.Vector3(awp.x, awp.y - 0.1, awp.z), 'bubble', 5)
        }
      } else {
        // Phase 3: Rinse again with wooden bucket
        if (b.phase !== 'pour2') {
          b.phase = 'pour2'
          pPlay?.('gift')
        }
        const k = (b.elapsed - 2.2) / 0.9
        const tilt = Math.sin(k * Math.PI) * 1.35
        b.bucket.visible = true
        b.bucket.position.set(
          b.player.position.x + Math.sin(yaw) * 0.58,
          1.08 + Math.sin(k * Math.PI) * 0.16,
          b.player.position.z + Math.cos(yaw) * 0.58,
        )
        b.bucket.rotation.set(tilt, yaw, 0)
        b.splashTimer -= dt
        if (b.splashTimer <= 0) {
          b.splashTimer = 0.14
          this.spawnBurst(new THREE.Vector3(awp.x, awp.y + 0.15, awp.z), 'water', 6)
        }
      }
    }

    for (let i = this.feedBaskets.length - 1; i >= 0; i--) {
      const f = this.feedBaskets[i]!
      f.elapsed += dt
      const t = f.elapsed / f.duration
      if (t >= 1) {
        f.group.parent?.remove(f.group)
        this.feedBaskets.splice(i, 1)
        continue
      }
      const yaw = f.player.rotation.y
      const swing = f.mode === 'crumb' ? Math.sin(t * Math.PI * 3) * 0.24 : 0
      const tilt = Math.sin(t * Math.PI) * (f.mode === 'hay' ? 0.95 : 0.65)
      f.group.position.set(
        f.player.position.x + Math.sin(yaw + swing) * 0.56,
        0.78 + Math.sin(t * Math.PI) * 0.12,
        f.player.position.z + Math.cos(yaw + swing) * 0.56,
      )
      f.group.rotation.set(tilt, yaw + swing, 0)
    }

    for (let i = this.shears.length - 1; i >= 0; i--) {
      const s = this.shears[i]!
      s.elapsed += dt
      const t = s.elapsed / s.duration
      const awp = new THREE.Vector3()
      s.sheep.getWorldPosition(awp)
      if (t >= 1) {
        s.shears.parent?.remove(s.shears)
        // Thin sheep slightly after shearing, then regrow smoothly over 28s
        s.sheep.scale.set(s.origScale.x * 0.84, s.origScale.y * 0.91, s.origScale.z * 0.91)
        this.regrows.push({
          animal: s.sheep,
          origScale: s.origScale.clone(),
          elapsed: 0,
          duration: 28,
        })
        this.spawnBurst(awp, 'star', 6)
        s.onFinish?.()
        this.shears.splice(i, 1)
        continue
      }
      const yaw = s.player.rotation.y
      const snip = Math.sin(s.elapsed * 22) * 0.28
      s.shears.position.set(
        awp.x + Math.sin(yaw) * -0.45 + Math.cos(yaw) * Math.sin(s.elapsed * 5) * 0.2,
        0.72 + Math.sin(s.elapsed * 7) * 0.08,
        awp.z + Math.cos(yaw) * -0.45 - Math.sin(yaw) * Math.sin(s.elapsed * 5) * 0.2,
      )
      s.shears.rotation.set(0.25, yaw, 0)
      const bladeA = s.shears.getObjectByName('bladeA')
      const bladeB = s.shears.getObjectByName('bladeB')
      if (bladeA && bladeB) {
        bladeA.rotation.y = snip
        bladeB.rotation.y = -snip
      }
      // Shrink slightly while being sheared
      const shrink = 1 - t * 0.14
      s.sheep.scale.set(
        s.origScale.x * shrink,
        s.origScale.y * (1 - t * 0.08),
        s.origScale.z * (1 - t * 0.08),
      )
      s.puffTimer -= dt
      if (s.puffTimer <= 0) {
        s.puffTimer = 0.22
        this.spawnBurst(new THREE.Vector3(awp.x, awp.y + 0.1, awp.z), 'wool', 4)
      }
    }

    for (let i = this.regrows.length - 1; i >= 0; i--) {
      const r = this.regrows[i]!
      r.elapsed += dt
      const k = Math.min(1, r.elapsed / r.duration)
      r.animal.scale.set(
        r.origScale.x * (0.84 + 0.16 * k),
        r.origScale.y * (0.91 + 0.09 * k),
        r.origScale.z * (0.91 + 0.09 * k),
      )
      if (k >= 1) this.regrows.splice(i, 1)
    }

    for (let i = this.tugs.length - 1; i >= 0; i--) {
      const tug = this.tugs[i]!
      tug.elapsed += dt
      const t = tug.elapsed / tug.duration
      if (t >= 1) {
        tug.rope.parent?.remove(tug.rope)
        tug.animal.position.y = tug.origPos.y
        tug.animal.rotation.z = 0
        tug.onFinish?.()
        this.tugs.splice(i, 1)
        continue
      }
      const yaw = tug.player.rotation.y
      const pull = Math.sin(tug.elapsed * 9) * 0.26
      const sway = Math.sin(tug.elapsed * 5.2) * 0.32
      const dist = 1.18 + pull
      const targetX = tug.player.position.x + Math.sin(yaw + sway * 0.45) * dist
      const targetZ = tug.player.position.z + Math.cos(yaw + sway * 0.45) * dist
      tug.animal.position.x += (targetX - tug.animal.position.x) * Math.min(1, dt * 10)
      tug.animal.position.z += (targetZ - tug.animal.position.z) * Math.min(1, dt * 10)
      tug.animal.position.y = tug.origPos.y + Math.abs(Math.sin(tug.elapsed * 8.5)) * 0.22
      tug.animal.rotation.y = Math.atan2(
        tug.player.position.x - tug.animal.position.x,
        tug.player.position.z - tug.animal.position.z,
      )
      tug.animal.rotation.z = Math.sin(tug.elapsed * 12) * 0.14

      // Stretch braided rope smoothly between player hands and pet's mouth
      const pHand = new THREE.Vector3(
        tug.player.position.x + Math.sin(yaw) * 0.42,
        0.78,
        tug.player.position.z + Math.cos(yaw) * 0.42,
      )
      const aMouth = new THREE.Vector3(
        tug.animal.position.x + Math.sin(tug.animal.rotation.y) * 0.26,
        tug.animal.position.y + 0.38,
        tug.animal.position.z + Math.cos(tug.animal.rotation.y) * 0.26,
      )
      const mid = pHand.clone().add(aMouth).multiplyScalar(0.5)
      const dir = aMouth.clone().sub(pHand)
      const len = Math.max(0.05, dir.length())
      tug.rope.position.copy(mid)
      tug.rope.scale.set(1, len, 1)
      tug.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    }

    for (let i = this.troughs.length - 1; i >= 0; i--) {
      const tr = this.troughs[i]!
      tr.elapsed += dt
      const t = tr.elapsed / tr.duration
      if (t >= 1) {
        tr.bucket.parent?.remove(tr.bucket)
        tr.trough.parent?.remove(tr.trough)
        tr.onFinish?.()
        this.troughs.splice(i, 1)
        continue
      }
      // Pour phase (0 - 1.3s)
      if (tr.elapsed < 1.3) {
        const k = tr.elapsed / 1.3
        const yaw = tr.player.rotation.y
        tr.bucket.visible = true
        tr.bucket.position.set(
          tr.player.position.x + Math.sin(yaw) * 0.56,
          0.95 + Math.sin(k * Math.PI) * 0.14,
          tr.player.position.z + Math.cos(yaw) * 0.56,
        )
        tr.bucket.rotation.set(Math.sin(k * Math.PI) * 1.28, yaw, 0)
        const fill = THREE.MathUtils.clamp(k, 0.01, 1)
        tr.waterMesh.scale.set(fill, fill, 1)
        tr.waterMesh.position.y = 0.16 + fill * 0.15
        tr.splashTimer -= dt
        if (tr.splashTimer <= 0) {
          tr.splashTimer = 0.16
          this.spawnBurst(new THREE.Vector3(tr.trough.position.x, 0.35, tr.trough.position.z), 'water', 4)
        }
      } else {
        tr.bucket.visible = false
        if (!tr.filled) {
          tr.filled = true
          const ai = tr.animal.userData?.animalAI as {
            isEating?: boolean
            eatTimer?: number
            napTimer?: number
            wait?: number
          } | undefined
          if (ai) {
            ai.napTimer = 0
            ai.isEating = true
            ai.eatTimer = 4.2
            ai.wait = 4.2
          }
          this.spawnBurst(new THREE.Vector3(tr.trough.position.x, 0.4, tr.trough.position.z), 'star', 4)
        }
        // Subtle shrinking of trough at the very end
        const shrink = t > 0.85 ? Math.max(0.01, 1 - (t - 0.85) / 0.15) : 1
        tr.trough.scale.set(shrink, shrink, shrink)
      }
    }

    for (let i = this.floatingSigns.length - 1; i >= 0; i--) {
      const fs = this.floatingSigns[i]!
      fs.elapsed += dt
      const t = fs.elapsed / fs.duration
      if (t >= 1) {
        fs.sprite.parent?.remove(fs.sprite)
        fs.sprite.material.map?.dispose()
        fs.sprite.material.dispose()
        this.floatingSigns.splice(i, 1)
        continue
      }
      const wp = new THREE.Vector3()
      fs.target.getWorldPosition(wp)
      const pop = t < 0.15 ? 0.35 + 0.65 * Math.sin((t / 0.15) * (Math.PI / 2)) : 1
      fs.sprite.position.set(wp.x, wp.y + fs.height + Math.sin(fs.elapsed * 5) * 0.06, wp.z)
      fs.sprite.scale.setScalar(0.65 * pop)
      fs.sprite.material.opacity = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1
    }

    for (let i = this.teaBreaks.length - 1; i >= 0; i--) {
      const tb = this.teaBreaks[i]!
      tb.elapsed += dt
      const t = tb.elapsed / tb.duration
      if (t >= 1) {
        for (const c of tb.cups) c.parent?.remove(c)
        this.teaBreaks.splice(i, 1)
        continue
      }
      const s = t > 0.85 ? Math.max(0.01, 1 - (t - 0.85) / 0.15) : 1
      tb.steamTimer -= dt
      const emitSteam = tb.steamTimer <= 0
      if (emitSteam) tb.steamTimer = 0.65
      for (let j = 0; j < tb.targets.length; j++) {
        const target = tb.targets[j]!
        const cup = tb.cups[j]!
        const wp = new THREE.Vector3()
        target.getWorldPosition(wp)
        const yaw = target.rotation.y
        const sip = Math.sin(tb.elapsed * 2.2 + j * Math.PI) > 0.55 ? 0.12 : 0
        cup.position.set(
          wp.x + Math.sin(yaw) * (0.44 - sip * 0.12),
          wp.y + 0.68 + sip,
          wp.z + Math.cos(yaw) * (0.44 - sip * 0.12),
        )
        cup.scale.setScalar(s)
        if (emitSteam) {
          this.spawnBurst(new THREE.Vector3(cup.position.x, cup.position.y - 0.72, cup.position.z), 'bubble', 1)
        }
      }
    }

    if (this.campfire) {
      const cf = this.campfire
      cf.elapsed += dt
      const flicker = 0.88 + Math.sin(cf.elapsed * 18) * 0.12 + Math.sin(cf.elapsed * 31) * 0.06
      cf.flameOuter.scale.set(0.95 + Math.sin(cf.elapsed * 14) * 0.08, flicker, 0.95 + Math.cos(cf.elapsed * 16) * 0.08)
      cf.flameInner.scale.set(flicker, 0.9 + Math.cos(cf.elapsed * 22) * 0.14, flicker)
      cf.light.intensity = 2.0 + Math.sin(cf.elapsed * 15) * 0.45
      cf.sparkTimer -= dt
      if (cf.sparkTimer <= 0) {
        cf.sparkTimer = 0.42
        this.spawnBurst(new THREE.Vector3(cf.group.position.x, -0.35, cf.group.position.z), 'star', 1)
      }
    }

    for (let i = this.treeShakes.length - 1; i >= 0; i--) {
      const ts = this.treeShakes[i]!
      ts.elapsed += dt
      if (ts.elapsed < 0.9) {
        const decay = 1 - ts.elapsed / 0.9
        ts.tree.rotation.z = ts.baseRotZ + Math.sin(ts.elapsed * 28) * 0.075 * decay
      } else {
        ts.tree.rotation.z = ts.baseRotZ
      }
      for (const f of ts.fruits) {
        f.age += dt
        f.vel.y -= 11.5 * dt
        f.mesh.position.addScaledVector(f.vel, dt)
        if (f.mesh.position.y <= 0.14) {
          f.mesh.position.y = 0.14
          if (Math.abs(f.vel.y) > 0.9) {
            f.vel.y = -f.vel.y * 0.38
            f.vel.x *= 0.65
            f.vel.z *= 0.65
          } else {
            f.vel.set(0, 0, 0)
          }
        }
        if (ts.elapsed > 1.75) {
          const shrink = Math.max(0.01, 1 - (ts.elapsed - 1.75) / 0.45)
          f.mesh.scale.setScalar(shrink)
        }
      }
      if (ts.elapsed >= ts.duration) {
        ts.tree.rotation.z = ts.baseRotZ
        for (const f of ts.fruits) f.mesh.parent?.remove(f.mesh)
        ts.onFinish?.()
        this.treeShakes.splice(i, 1)
      }
    }

    const b = this.ball
    if (!b) return
    b.age += dt
    if (b.age > 14) {
      this.clearBall()
      return
    }
    if (b.state === 'flying') {
      b.vel.y -= 13.5 * dt
      b.mesh.position.addScaledVector(b.vel, dt)
      if (b.mesh.position.y <= 0.18) {
        b.mesh.position.y = 0.18
        if (Math.abs(b.vel.y) > 1.2) {
          b.vel.y = -b.vel.y * 0.42
          b.vel.x *= 0.65
          b.vel.z *= 0.65
        } else {
          b.vel.set(0, 0, 0)
          b.state = 'rest'
        }
      }
    } else if (retriever) {
      if (b.state === 'rest') {
        const dx = b.mesh.position.x - retriever.position.x
        const dz = b.mesh.position.z - retriever.position.z
        const dist = Math.hypot(dx, dz)
        if (dist > 0.55) {
          const step = Math.min(dist, 4.4 * dt)
          retriever.position.x += (dx / dist) * step
          retriever.position.z += (dz / dist) * step
          retriever.rotation.y = Math.atan2(dx, dz)
        } else {
          b.state = 'returning'
          b.carrier = retriever
        }
      } else if (b.state === 'returning') {
        const dx = playerPos.x - retriever.position.x
        const dz = playerPos.z - retriever.position.z
        const dist = Math.hypot(dx, dz)
        if (dist > 1.35) {
          const step = Math.min(dist, 4.1 * dt)
          retriever.position.x += (dx / dist) * step
          retriever.position.z += (dz / dist) * step
          retriever.rotation.y = Math.atan2(dx, dz)
          b.mesh.position.set(
            retriever.position.x + Math.sin(retriever.rotation.y) * 0.48,
            0.55,
            retriever.position.z + Math.cos(retriever.rotation.y) * 0.48,
          )
        } else {
          this.clearBall()
          onBallReturned?.()
        }
      }
    }
  }

  dispose(): void {
    for (const s of this.sprites) {
      s.sprite.parent?.remove(s.sprite)
      s.sprite.material.dispose()
    }
    this.sprites = []
    for (const h of this.hayPiles) {
      h.group.parent?.remove(h.group)
    }
    this.hayPiles = []
    for (const bath of this.baths) {
      bath.bucket.parent?.remove(bath.bucket)
    }
    this.baths = []
    for (const f of this.feedBaskets) f.group.parent?.remove(f.group)
    this.feedBaskets = []
    for (const s of this.shears) s.shears.parent?.remove(s.shears)
    this.shears = []
    this.regrows = []
    for (const tug of this.tugs) tug.rope.parent?.remove(tug.rope)
    this.tugs = []
    for (const tr of this.troughs) {
      tr.bucket.parent?.remove(tr.bucket)
      tr.trough.parent?.remove(tr.trough)
    }
    this.troughs = []
    for (const fs of this.floatingSigns) {
      fs.sprite.parent?.remove(fs.sprite)
      fs.sprite.material.map?.dispose()
      fs.sprite.material.dispose()
    }
    this.floatingSigns = []
    for (const tb of this.teaBreaks) {
      for (const c of tb.cups) c.parent?.remove(c)
    }
    this.teaBreaks = []
    if (this.campfire) {
      this.campfire.group.parent?.remove(this.campfire.group)
      this.campfire = null
    }
    for (const ts of this.treeShakes) {
      ts.tree.rotation.z = ts.baseRotZ
      for (const f of ts.fruits) f.mesh.parent?.remove(f.mesh)
    }
    this.treeShakes = []
    this.clearBall()
    this.syncRainUmbrellas([], false)
    for (const tex of this.textures.values()) tex.dispose()
    this.textures.clear()
    this.ballGeo?.dispose(); this.ballGeo = null
    this.ballMat?.dispose(); this.ballMat = null
    this.hayMoundGeo?.dispose(); this.hayMoundGeo = null
    this.hayStrandGeo?.dispose(); this.hayStrandGeo = null
    this.hayMat?.dispose(); this.hayMat = null
    this.hayDarkMat?.dispose(); this.hayDarkMat = null
    this.bucketBodyGeo?.dispose(); this.bucketBodyGeo = null
    this.bucketWaterGeo?.dispose(); this.bucketWaterGeo = null
    this.bucketHandleGeo?.dispose(); this.bucketHandleGeo = null
    this.bucketWoodMat?.dispose(); this.bucketWoodMat = null
    this.bucketIronMat?.dispose(); this.bucketIronMat = null
    this.bucketWaterMat?.dispose(); this.bucketWaterMat = null
    this.basketMat?.dispose(); this.basketMat = null
    this.grainMat?.dispose(); this.grainMat = null
    this.ropeGeo?.dispose(); this.ropeGeo = null
    this.ropeMat?.dispose(); this.ropeMat = null
    this.shearBladeGeo?.dispose(); this.shearBladeGeo = null
    this.shearMat?.dispose(); this.shearMat = null
    this.troughOuterGeo?.dispose(); this.troughOuterGeo = null
    this.troughWaterGeo?.dispose(); this.troughWaterGeo = null
    this.cupGeo?.dispose(); this.cupGeo = null
    this.cupMat?.dispose(); this.cupMat = null
    this.teaMat?.dispose(); this.teaMat = null
    this.logGeo?.dispose(); this.logGeo = null
    this.logMat?.dispose(); this.logMat = null
    this.flameOuterGeo?.dispose(); this.flameOuterGeo = null
    this.flameInnerGeo?.dispose(); this.flameInnerGeo = null
    this.flameOuterMat?.dispose(); this.flameOuterMat = null
    this.flameInnerMat?.dispose(); this.flameInnerMat = null
    this.fruitGeo?.dispose(); this.fruitGeo = null
    this.fruitRedMat?.dispose(); this.fruitRedMat = null
    this.fruitOrangeMat?.dispose(); this.fruitOrangeMat = null
    this.umbrellaGeo?.dispose(); this.umbrellaGeo = null
    this.umbrellaPoleGeo?.dispose(); this.umbrellaPoleGeo = null
    this.umbrellaMat?.dispose(); this.umbrellaMat = null
    this.umbrellaPoleMat?.dispose(); this.umbrellaPoleMat = null
  }
}
