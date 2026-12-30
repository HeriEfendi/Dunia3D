import * as THREE from 'three'

export type BurstKind = 'star' | 'bubble' | 'crumb' | 'whistle'

interface BurstSprite {
  sprite: THREE.Sprite
  elapsed: number
  duration: number
  vel: THREE.Vector3
  gravity: number
  baseScale: number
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
      const baseScale = kind === 'whistle' ? 0.8 : kind === 'crumb' ? 0.22 : 0.34
      sprite.scale.setScalar(baseScale)
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4
      const speed = kind === 'crumb' ? 1.6 + Math.random() * 1.4 : kind === 'bubble' ? 0.4 : 0.9
      const vel = new THREE.Vector3(
        kind === 'whistle' ? 0 : Math.cos(angle) * speed,
        kind === 'crumb' ? 2.4 + Math.random() * 0.9 : kind === 'whistle' ? 0.2 : 1.2 + Math.random() * 0.6,
        kind === 'whistle' ? 0 : Math.sin(angle) * speed,
      )
      this.scene.add(sprite)
      this.sprites.push({
        sprite,
        elapsed: 0,
        duration: kind === 'whistle' ? 0.75 : kind === 'crumb' ? 0.8 : 1.1,
        vel,
        gravity: kind === 'crumb' ? 7.8 : kind === 'bubble' ? -0.45 : 0.4,
        baseScale,
      })
    }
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
    this.clearBall()
    this.syncRainUmbrellas([], false)
    for (const tex of this.textures.values()) tex.dispose()
    this.textures.clear()
    this.ballGeo?.dispose(); this.ballGeo = null
    this.ballMat?.dispose(); this.ballMat = null
    this.umbrellaGeo?.dispose(); this.umbrellaGeo = null
    this.umbrellaPoleGeo?.dispose(); this.umbrellaPoleGeo = null
    this.umbrellaMat?.dispose(); this.umbrellaMat = null
    this.umbrellaPoleMat?.dispose(); this.umbrellaPoleMat = null
  }
}
