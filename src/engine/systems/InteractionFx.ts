import * as THREE from 'three'

export type BurstKind = 'star' | 'bubble' | 'crumb' | 'whistle' | 'straw' | 'water'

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
      const baseScale = kind === 'whistle' ? 0.8 : kind === 'crumb' ? 0.22 : kind === 'straw' ? 0.26 : kind === 'water' ? 0.28 : 0.34
      sprite.scale.setScalar(baseScale)
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4
      const speed = kind === 'crumb' ? 1.6 + Math.random() * 1.4 : kind === 'water' ? 1.3 + Math.random() * 1.0 : kind === 'straw' ? 1.0 + Math.random() * 0.8 : kind === 'bubble' ? 0.4 : 0.9
      const vel = new THREE.Vector3(
        kind === 'whistle' ? 0 : Math.cos(angle) * speed,
        kind === 'crumb' ? 2.4 + Math.random() * 0.9 : kind === 'water' ? 1.6 + Math.random() * 0.9 : kind === 'straw' ? 1.3 + Math.random() * 0.5 : kind === 'whistle' ? 0.2 : 1.2 + Math.random() * 0.6,
        kind === 'whistle' ? 0 : Math.sin(angle) * speed,
      )
      this.scene.add(sprite)
      this.sprites.push({
        sprite,
        elapsed: 0,
        duration: kind === 'whistle' ? 0.75 : kind === 'crumb' ? 0.8 : kind === 'water' ? 0.65 : kind === 'straw' ? 0.95 : 1.1,
        vel,
        gravity: kind === 'crumb' ? 7.8 : kind === 'water' ? 9.5 : kind === 'straw' ? 4.8 : kind === 'bubble' ? -0.45 : 0.4,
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
    this.umbrellaGeo?.dispose(); this.umbrellaGeo = null
    this.umbrellaPoleGeo?.dispose(); this.umbrellaPoleGeo = null
    this.umbrellaMat?.dispose(); this.umbrellaMat = null
    this.umbrellaPoleMat?.dispose(); this.umbrellaPoleMat = null
  }
}
