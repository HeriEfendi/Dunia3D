import * as THREE from 'three'

export type WeatherKind = 'auto' | 'clear' | 'rain'
export type WeatherPhase = 'clear' | 'overcast' | 'rain'

interface DustParticle {
  mesh: THREE.Mesh
  age: number
  life: number
  vy: number
  vx: number
  vz: number
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/**
 * Lightweight procedural atmosphere effects:
 * - Random daytime weather cycle: clear -> overcast (thick dark clouds dim the sun) -> rain -> clear
 * - Night always stays clear with drifting golden fireflies
 * - Soft footstep dust puffs when moving outdoors on dry ground
 */
export class AtmosphereSystem {
  readonly group = new THREE.Group()
  private mode: WeatherKind = 'clear'
  private phase: WeatherPhase = 'clear'
  private phaseTimer = randomBetween(32, 65)
  private cloudCover = 0
  private onPhaseChange?: (phase: WeatherPhase) => void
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
  private readonly maxFireflies = 44
  private readonly maxRainLines = 280
  private activeFireflyCount = 44
  private fireflyUpdateTimer = 0
  private qualityScale = 1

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
      opacity: 0.48,
      depthWrite: false,
    })
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat)
    this.rainLines.visible = false
    this.rainLines.frustumCulled = false
    this.group.add(this.rainLines)

    this.scene.add(this.group)
  }

  setPhaseChangeCallback(cb: (phase: WeatherPhase) => void): void {
    this.onPhaseChange = cb
  }

  setWeather(weather: WeatherKind): void {
    this.mode = weather
    if (weather === 'clear') {
      this.setPhase('clear')
      this.phaseTimer = randomBetween(35, 70)
    } else if (weather === 'rain') {
      // Go through overcast first so clouds thicken & dim sun before rain falls
      if (this.cloudCover < 0.85) {
        this.setPhase('overcast')
        this.phaseTimer = 10
      } else {
        this.setPhase('rain')
        this.phaseTimer = randomBetween(25, 45)
      }
    } else {
      // 'auto': stay in current phase and continue random cycle
      if (this.phase === 'clear') this.phaseTimer = randomBetween(32, 65)
    }
  }

  getWeather(): WeatherKind {
    return this.mode
  }

  getPhase(): WeatherPhase {
    return this.phase
  }

  setQualityScale(scale: number): void {
    this.qualityScale = THREE.MathUtils.clamp(scale, 0.3, 1)
    this.activeFireflyCount = Math.round(this.maxFireflies * this.qualityScale)
    this.fireflies.geometry.setDrawRange(0, this.activeFireflyCount)
    this.rainLines.geometry.setDrawRange(0, Math.round(this.maxRainLines * this.qualityScale) * 2)
  }

  getCloudCover(): number {
    return this.cloudCover
  }

  private setPhase(next: WeatherPhase): void {
    if (this.phase === next) return
    this.phase = next
    this.onPhaseChange?.(next)
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isMoving: boolean,
    isNight: boolean,
    isIndoor: boolean,
    allowFireflies = true,
  ): void {
    // Daytime-only random weather state machine: clear -> overcast -> rain -> clear
    if (isNight) {
      if (this.phase !== 'clear') this.setPhase('clear')
      this.cloudCover = Math.max(0, this.cloudCover - dt * 0.25)
    } else if (this.mode === 'clear') {
      if (this.phase !== 'clear') this.setPhase('clear')
      this.cloudCover = Math.max(0, this.cloudCover - dt * 0.14)
    } else if (this.mode === 'rain') {
      if (this.phase === 'clear') this.setPhase('overcast')
      this.cloudCover = Math.min(1, this.cloudCover + dt * 0.14)
      if (this.phase === 'overcast' && this.cloudCover >= 0.96) {
        this.setPhase('rain')
      }
    } else {
      // Auto random cycle during daytime
      this.phaseTimer -= dt
      if (this.phase === 'clear') {
        this.cloudCover = Math.max(0, this.cloudCover - dt * 0.12)
        if (this.phaseTimer <= 0) {
          this.setPhase('overcast')
          this.phaseTimer = randomBetween(10, 14)
        }
      } else if (this.phase === 'overcast') {
        this.cloudCover = Math.min(1, this.cloudCover + dt * 0.1)
        if (this.phaseTimer <= 0 && this.cloudCover >= 0.92) {
          this.setPhase('rain')
          this.phaseTimer = randomBetween(24, 42)
        }
      } else if (this.phase === 'rain') {
        this.cloudCover = Math.min(1, this.cloudCover + dt * 0.2)
        if (this.phaseTimer <= 0) {
          this.setPhase('clear')
          this.phaseTimer = randomBetween(40, 80)
        }
      }
    }

    // Fireflies: soft warm float at night outdoors in calm/natural areas only (skip cities/crowded zones)
    const showFireflies = isNight && !isIndoor && allowFireflies && this.activeFireflyCount > 0
    this.fireflies.visible = showFireflies
    if (showFireflies) {
      this.fireflies.position.set(playerPos.x, 0, playerPos.z)
      this.fireflyUpdateTimer -= dt
      if (this.fireflyUpdateTimer <= 0) {
        this.fireflyUpdateTimer = 0.065 // ~15 Hz buffer upload (smooth slow drift, low GPU bandwidth)
        const posAttr = this.fireflies.geometry.attributes.position as THREE.BufferAttribute
        const arr = posAttr.array as Float32Array
        const count = this.activeFireflyCount
        for (let i = 0; i < count; i++) {
          const i3 = i * 3
          arr[i3] = this.fireflyBase[i3]! + Math.sin(elapsed * 0.7 + i * 1.1) * 0.65
          arr[i3 + 1] = this.fireflyBase[i3 + 1]! + Math.sin(elapsed * 1.4 + i * 0.9) * 0.35
          arr[i3 + 2] = this.fireflyBase[i3 + 2]! + Math.cos(elapsed * 0.6 + i * 1.3) * 0.65
        }
        posAttr.needsUpdate = true
      }
      const ffMat = this.fireflies.material as THREE.PointsMaterial
      ffMat.opacity = 0.62 + Math.sin(elapsed * 3.1) * 0.24
    }

    // Rain streaks: only when phase === 'rain' and outdoors during daytime
    this.rainLines.visible = this.phase === 'rain' && !isNight && !isIndoor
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

    // Footstep dust puffs when moving outdoors on dry ground
    this.dustCooldown = Math.max(0, this.dustCooldown - dt)
    if (isMoving && !isIndoor && this.phase === 'clear' && this.dustCooldown <= 0) {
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
