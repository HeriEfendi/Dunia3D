import * as THREE from 'three'

interface FloatingHeart {
  sprite: THREE.Sprite
  elapsed: number
  duration: number
  velY: number
  driftX: number
}

/**
 * Reusable 3D heart-burst sprite effect for petting animals.
 * Manages its own canvas texture and disposes all GPU resources cleanly.
 */
export class PettingFx {
  private hearts: FloatingHeart[] = []
  private heartTexture: THREE.CanvasTexture | null = null

  constructor(private readonly scene: THREE.Scene) {}

  private getTexture(): THREE.CanvasTexture {
    if (this.heartTexture) return this.heartTexture
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 64, 64)
    ctx.fillStyle = '#ff4d6d'
    ctx.beginPath()
    ctx.moveTo(32, 52)
    ctx.bezierCurveTo(10, 36, 6, 16, 20, 14)
    ctx.bezierCurveTo(27, 13, 32, 20, 32, 24)
    ctx.bezierCurveTo(32, 20, 37, 13, 44, 14)
    ctx.bezierCurveTo(58, 16, 54, 36, 32, 52)
    ctx.fill()
    this.heartTexture = new THREE.CanvasTexture(canvas)
    return this.heartTexture
  }

  spawnHearts(target: THREE.Object3D, count = 3): void {
    const wp = new THREE.Vector3()
    target.getWorldPosition(wp)
    const tex = this.getTexture()
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthTest: false })
      const sprite = new THREE.Sprite(mat)
      sprite.position.set(
        wp.x + (Math.random() - 0.5) * 0.65,
        wp.y + 1.05 + i * 0.18,
        wp.z + (Math.random() - 0.5) * 0.45,
      )
      sprite.scale.setScalar(0.32 + Math.random() * 0.12)
      this.scene.add(sprite)
      this.hearts.push({
        sprite,
        elapsed: -i * 0.12,
        duration: 1.05,
        velY: 0.95 + Math.random() * 0.35,
        driftX: (Math.random() - 0.5) * 0.45,
      })
    }
  }

  update(dt: number): void {
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i]!
      h.elapsed += dt
      if (h.elapsed < 0) continue
      const t = h.elapsed / h.duration
      if (t >= 1) {
        this.scene.remove(h.sprite)
        h.sprite.material.dispose()
        this.hearts.splice(i, 1)
        continue
      }
      h.sprite.position.y += h.velY * dt
      h.sprite.position.x += Math.sin(t * Math.PI * 2) * h.driftX * dt
      h.sprite.material.opacity = 1 - t * t
      const pop = t < 0.2 ? 0.5 + (t / 0.2) * 0.65 : 1.15 - (t - 0.2) * 0.35
      h.sprite.scale.setScalar(0.36 * pop)
    }
  }

  dispose(): void {
    for (const h of this.hearts) {
      h.sprite.parent?.remove(h.sprite)
      h.sprite.material.dispose()
    }
    this.hearts = []
    if (this.heartTexture) {
      this.heartTexture.dispose()
      this.heartTexture = null
    }
  }
}
