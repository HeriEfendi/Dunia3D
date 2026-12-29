import * as THREE from 'three'

export type WeatherKind = 'clear' | 'rain'

interface DustParticle {
  mesh: THREE.Mesh
  age: number
  life: number
  vy: number
  vx: number
  vz: number
}

/**
 * Lightweight procedural atmosphere effects:
 * - Night fireflies drifting gently around the player
 * - Soft footstep dust puffs when walking/running outdoors
 * - Optional rain streaks around the camera/player
 */
export class AtmosphereSystem {
  readonly group = new THREE.Group()
  private weather: WeatherKind = 'clear'
  private fireflies: THREE.Points
  private fireflyBase: Float32Array
  private rainLines: THREE.LineSegments
  private rainPositions: Float32Array
  private readonly dustGeo = new THREE.SphereGeometry(0.11, 6, 5)
  private readonly dustMat = new THREE.MeshBasicMaterial({
    color: 0xe6dcc8,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  })
  private dustPool: DustParticle[] = []
  private dustCooldown = 0

  constructor(private readonly scene: THREE.Scene) {
    this.group.name = 'AtmosphereSystem'

    // 44 glowing fireflies (visible at night)
    const ffCount = 44
    const ffPos = new Float32Array(ffCount * 3)
    this.fireflyBase = new Float32Array(ffCount * 3)
    for (let i = 0; i < ffCount; i++) {
      const a = (i / ffCount) * Math.PI * 2 + Math.sin(i * 1.7) * 0.4
      const r = 4 + (i % 9) * 2.4
      const x = Math.cos(a) * r
      const y = 0.7 + ((i * 37) % 100) / 38
      const z = Math.sin(a) * r
      ffPos[i * 3] = x
      ffPos[i * 3 + 1] = y
      ffPos[i * 3 + 2] = z
      this.fireflyBase[i * 3] = x
      this.fireflyBase[i * 3 + 1] = y
      this.fireflyBase[i * 3 + 2] = z
    }
    const ffGeo = new THREE.BufferGeometry()
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3))
    const ffMat = new THREE.PointsMaterial({
      color: 0xffe066,
      size: 0.34,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.fireflies = new THREE.Points(ffGeo, ffMat)
    this.fireflies.visible = false
    this.group.add(this.fireflies)

    // 280 lightweight rain streaks
    const rainCount = 280
    this.rainPositions = new Float32Array(rainCount * 6)
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 46
      const y = Math.random() * 22
      const z = (Math.random() - 0.5) * 46
      this.rainPositions[i * 6] = x
      this.rainPositions[i * 6 + 1] = y
      this.rainPositions[i * 6 + 2] = z
      this.rainPositions[i * 6 + 3] = x - 0.08
      this.rainPositions[i * 6 + 4] = y - 0.85
      this.rainPositions[i * 6 + 5] = z
    }
    const rainGeo = new THREE.BufferGeometry()
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3))
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat)
    this.rainLines.visible = false
    this.rainLines.frustumCulled = false
    this.group.add(this.rainLines)

    this.scene.add(this.group)
  }

  setWeather(weather: WeatherKind): void {
    this.weather = weather
    this.rainLines.visible = weather === 'rain'
  }

  getWeather(): WeatherKind {
    return this.weather
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isMoving: boolean,
    isNight: boolean,
    isIndoor: boolean,
  ): void {
    // Fireflies: soft warm float at night outdoors
    this.fireflies.visible = isNight && !isIndoor
    if (this.fireflies.visible) {
      const posAttr = this.fireflies.geometry.attributes.position as THREE.BufferAttribute
      const arr = posAttr.array as Float32Array
      for (let i = 0; i < arr.length / 3; i++) {
        const bx = this.fireflyBase[i * 3]!
        const by = this.fireflyBase[i * 3 + 1]!
        const bz = this.fireflyBase[i * 3 + 2]!
        arr[i * 3] = playerPos.x + bx + Math.sin(elapsed * 0.7 + i * 1.1) * 0.65
        arr[i * 3 + 1] = by + Math.sin(elapsed * 1.4 + i * 0.9) * 0.35
        arr[i * 3 + 2] = playerPos.z + bz + Math.cos(elapsed * 0.6 + i * 1.3) * 0.65
      }
      posAttr.needsUpdate = true
      const ffMat = this.fireflies.material as THREE.PointsMaterial
      ffMat.opacity = 0.62 + Math.sin(elapsed * 3.1) * 0.24
    }

    // Rain streaks: follow player horizontally and loop vertically
    this.rainLines.visible = this.weather === 'rain' && !isIndoor
    if (this.rainLines.visible) {
      this.rainLines.position.set(playerPos.x, 0, playerPos.z)
      const attr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      const fall = dt * 22
      for (let i = 0; i < arr.length / 6; i++) {
        let y = arr[i * 6 + 1]! - fall
        if (y < 0) y = 21 + Math.random() * 2
        arr[i * 6 + 1] = y
        arr[i * 6 + 4] = y - 0.85
      }
      attr.needsUpdate = true
    }

    // Footstep dust puffs when moving outdoors
    this.dustCooldown = Math.max(0, this.dustCooldown - dt)
    if (isMoving && !isIndoor && this.weather === 'clear' && this.dustCooldown <= 0) {
      this.dustCooldown = 0.22
      this.spawnDust(playerPos.x, playerPos.z)
    }

    for (let i = this.dustPool.length - 1; i >= 0; i--) {
      const p = this.dustPool[i]!
      p.age += dt
      if (p.age >= p.life) {
        this.group.remove(p.mesh)
        this.dustPool.splice(i, 1)
        continue
      }
      const progress = p.age / p.life
      p.mesh.position.x += p.vx * dt
      p.mesh.position.y += p.vy * dt
      p.mesh.position.z += p.vz * dt
      const scale = 0.7 + progress * 1.4
      p.mesh.scale.setScalar(scale)
      const mat = p.mesh.material as THREE.MeshBasicMaterial
      mat.opacity = 0.42 * (1 - progress)
    }
  }

  private spawnDust(x: number, z: number): void {
    if (this.dustPool.length >= 16) return
    const mat = this.dustMat.clone()
    const mesh = new THREE.Mesh(this.dustGeo, mat)
    mesh.position.set(x + (Math.random() - 0.5) * 0.35, 0.12, z + (Math.random() - 0.5) * 0.35)
    this.group.add(mesh)
    this.dustPool.push({
      mesh,
      age: 0,
      life: 0.55,
      vx: (Math.random() - 0.5) * 0.35,
      vy: 0.45 + Math.random() * 0.25,
      vz: (Math.random() - 0.5) * 0.35,
    })
  }

  dispose(): void {
    this.fireflies.geometry.dispose()
    ;(this.fireflies.material as THREE.Material).dispose()
    this.rainLines.geometry.dispose()
    ;(this.rainLines.material as THREE.Material).dispose()
    this.dustGeo.dispose()
    this.dustMat.dispose()
    for (const p of this.dustPool) {
      ;(p.mesh.material as THREE.Material).dispose()
    }
    this.dustPool = []
    this.scene.remove(this.group)
  }
}
