import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { WorldLocation, WorldProject } from '../domain/project'
import { getAnimalCollisionRadius, getAnimalWorldPosition, updateAnimals } from './systems/AnimalSystem'
import { updateDayNight, type DayNightState } from './systems/DayNightCycle'
import { resolveWorldCollision, type WorldObstacles } from './systems/CollisionSystem'
import { findWorldPath } from './systems/NavigationSystem'

export interface WorldAssetProgress {
  loaded: number
  total: number
  label: string
  failed?: number
}

export class WorldRuntime {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1200)
  readonly renderer: THREE.WebGLRenderer
  readonly controls: OrbitControls
  readonly player = new THREE.Group()
  private readonly clock = new THREE.Clock()
  private readonly keys = new Set<string>()
  private frame = 0
  private target = new THREE.Vector3()
  private movePath: THREE.Vector3[] = []
  private currentTime = 15
  private characterRequest = 0
  activeCharacterId = 'farmer'
  private readonly touchInput = new THREE.Vector2()
  private pointerDown: [number, number, number] | null = null
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private readonly upAxis = new THREE.Vector3(0, 1, 0)
  private readonly moveDirection = new THREE.Vector3()
  private readonly cameraForward = new THREE.Vector3()
  private readonly cameraRight = new THREE.Vector3()
  private readonly oldPlayerPosition = new THREE.Vector3()
  private readonly targetGoal = new THREE.Vector3()
  private frameCounter = 0
  private readonly onPointerDown = (event: PointerEvent) => { this.pointerDown = [event.clientX, event.clientY, performance.now()] }
  private readonly onPointerUp = (event: PointerEvent) => this.setMoveTarget(event)
  private readonly onKeyDown = (event: KeyboardEvent) => this.keys.add(event.key.toLowerCase())
  private readonly onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase())
  private readonly onResize = () => this.resize()

  constructor(
    private readonly host: HTMLElement,
    buildWorld: (scene: THREE.Scene, player: THREE.Group, project?: WorldProject) => void,
    onAssetProgress?: (progress: WorldAssetProgress) => void,
    project?: WorldProject,
  ) {
    this.scene.background = new THREE.Color('#b8d7d2')
    this.scene.fog = new THREE.Fog('#b8d7d2', 90, 360)
    this.camera.position.set(14, 12, 18)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    host.appendChild(this.renderer.domElement)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.minDistance = 4
    this.controls.maxDistance = 60
    this.controls.maxPolarAngle = Math.PI / 2.03
    this.controls.target.set(0, 1.5, 0)
    this.scene.userData.reportAssetProgress = onAssetProgress
    buildWorld(this.scene, this.player, project)
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp)
    this.player.position.set(0, 0, 5)
    this.scene.add(this.player)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('resize', this.onResize)
    this.setTime(this.currentTime)
    this.resize()
    this.animate()
  }

  teleport(location: WorldLocation): void {
    this.movePath = []
    this.player.position.set(location.position[0], 0, location.position[2] + 3)
    this.target.set(location.position[0], 1.2, location.position[2])
    this.camera.position.set(location.position[0] + 14, 12, location.position[2] + 18)
    this.controls.target.copy(this.target)
    this.controls.update()
  }

  setTime(hour: number): void {
    this.currentTime = ((hour % 24) + 24) % 24
    const dayNight = this.scene.userData.dayNight as DayNightState | undefined
    const cloudMaterial = this.scene.userData.cloudMaterial as THREE.MeshBasicMaterial | undefined
    if (dayNight && cloudMaterial) updateDayNight(this.scene, this.renderer, { ...dayNight, cloudMaterial }, this.currentTime)
  }

  get timeOfDay(): number { return this.currentTime }

  setMoveInput(x: number, y: number): void { this.touchInput.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1)) }

  zoom(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target)
    const nextLength = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance)
    offset.setLength(nextLength)
    this.camera.position.copy(this.controls.target).add(offset)
    this.controls.update()
  }

  async setPlayerCharacter(id: string): Promise<boolean> {
    const factories = this.scene.userData.characterFactories as Record<string, (() => THREE.Object3D | Promise<THREE.Object3D>)> | undefined
    const factory = factories?.[id]
    if (!factory) return false
    const request = ++this.characterRequest
    try {
      const character = await factory()
      if (request !== this.characterRequest) {
        (character.userData.dispose as (() => void) | undefined)?.()
        return false
      }
      character.name = id
      const previous = this.player.children[0]
      if (previous) {
        this.player.remove(previous);
        (previous.userData.dispose as (() => void) | undefined)?.()
      }
      this.player.add(character)
      this.activeCharacterId = id
      return true
    } catch (error) {
      console.error(`Could not switch to character '${id}'.`, error)
      return false
    }
  }

  dispose(): void {
    this.scene.userData.disposed = true
    cancelAnimationFrame(this.frame)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('resize', this.onResize)
    this.controls.dispose()
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)
    this.scene.traverse((object) => {
      if (object.userData?.dispose && typeof object.userData.dispose === 'function') object.userData.dispose()
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      }
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host
    if (!width || !height) return
    this.renderer.setSize(width, height, false); this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
  }
  private animate = (): void => {
    this.frame = requestAnimationFrame(this.animate)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const elapsed = this.clock.elapsedTime
    const animals = this.scene.userData.animals as THREE.Group[] | undefined
    const npcs = this.scene.userData.npcs as THREE.Group[] | undefined
    const forward = Number(this.keys.has('w') || this.keys.has('arrowup')) - Number(this.keys.has('s') || this.keys.has('arrowdown')) + this.touchInput.y
    const sideways = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft')) + this.touchInput.x
    const direction = this.moveDirection.set(0, 0, 0)
    if (forward || sideways) {
      this.camera.getWorldDirection(this.cameraForward); this.cameraForward.y = 0; this.cameraForward.normalize()
      this.cameraRight.crossVectors(this.cameraForward, this.upAxis).normalize()
      direction.addScaledVector(this.cameraForward, forward).addScaledVector(this.cameraRight, sideways).normalize()
      this.movePath = []
    } else if (this.movePath.length) {
      const waypoint = this.movePath[0]!
      direction.set(waypoint.x - this.player.position.x, 0, waypoint.z - this.player.position.z)
      if (direction.length() < 0.3) { this.movePath.shift(); direction.set(0, 0, 0) } else direction.normalize()
    }
    const moving = direction.lengthSq() > 0
    if (moving) {
      this.oldPlayerPosition.copy(this.player.position)
      this.player.position.addScaledVector(direction, dt * (this.keys.has('shift') ? 4 : 2.6))
      const obstacles = this.scene.userData.obstacles as WorldObstacles | undefined
      if (obstacles) {
        const dynamic: WorldObstacles = {
          boxes: obstacles.boxes,
          circles: [
            ...obstacles.circles,
            ...(animals ?? []).map((animal) => {
              const pos = getAnimalWorldPosition(animal)
              return [pos.x, pos.z, getAnimalCollisionRadius(animal)] as [number, number, number]
            }),
          ],
        }
        resolveWorldCollision(this.player.position, 0.45, dynamic)
      }
      const playerMoved = this.player.position.distanceTo(this.oldPlayerPosition) > 0.002
      if (!playerMoved && this.movePath.length) this.movePath = []
      this.player.rotation.y = Math.atan2(direction.x, direction.z)
    }
    this.player.position.x = THREE.MathUtils.clamp(this.player.position.x, -290, 290)
    this.player.position.z = THREE.MathUtils.clamp(this.player.position.z, -290, 290)
    const farmer = this.player.children[0] as THREE.Group | undefined
    const animation = farmer?.userData.animation as {
      legs?: Array<{ pivot: THREE.Group; side: number; knee?: THREE.Group; ankle?: THREE.Group }>
      arms?: Array<{ pivot: THREE.Group; side: number; elbow?: THREE.Group; wrist?: THREE.Group }>
      animator?: { hasClipDriver?: boolean }
      update?: (delta: number, moving?: boolean, running?: boolean) => void
    } | undefined
    animation?.update?.(dt, moving, moving && this.keys.has('shift'))
    this.frameCounter = (this.frameCounter + 1) & 3
    npcs?.forEach((npc) => {
      const anim = npc.userData.animation as { update?: (delta: number, moving?: boolean) => void } | undefined
      if (!anim?.update) return
      const distSq = npc.position.distanceToSquared(this.camera.position)
      if (distSq > 784) {
        const pending = ((npc.userData.pendingAnimDt as number | undefined) ?? 0) + dt
        if (this.frameCounter === 0) {
          anim.update(pending, false)
          npc.userData.pendingAnimDt = 0
        } else {
          npc.userData.pendingAnimDt = pending
        }
      } else {
        const pending = (npc.userData.pendingAnimDt as number | undefined) ?? 0
        npc.userData.pendingAnimDt = 0
        anim.update(dt + pending, false)
      }
    })
    if (!animation?.animator?.hasClipDriver) {
      const phase = elapsed * 8
      animation?.legs?.forEach(({ pivot, side, knee, ankle }) => {
        const swing = Math.sin(phase) * side
        pivot.rotation.x = moving ? swing * 0.48 : pivot.rotation.x * 0.82
        const bend = moving ? Math.max(0, Math.cos(phase) * side) * 0.52 : 0
        if (knee) knee.rotation.x = moving ? bend : knee.rotation.x * 0.78
        if (ankle) ankle.rotation.x = moving ? -bend * 0.42 + Math.sin(phase) * side * 0.08 : ankle.rotation.x * 0.78
      })
      animation?.arms?.forEach(({ pivot, side, elbow, wrist }) => {
        const swing = -Math.sin(phase) * side
        pivot.rotation.x = moving ? swing * 0.42 : pivot.rotation.x * 0.82
        const bend = moving ? 0.14 + Math.max(0, Math.cos(phase) * side) * 0.26 : 0
        if (elbow) elbow.rotation.x = moving ? bend : elbow.rotation.x * 0.78
        if (wrist) wrist.rotation.x = moving ? -bend * 0.25 : wrist.rotation.x * 0.78
      })
    }
    if (animals) updateAnimals(animals, dt, elapsed, this.scene.userData.obstacles as WorldObstacles | undefined, this.player.position)
    const blades = this.scene.userData.windmillBlades as THREE.Group | undefined
    if (blades) blades.rotation.z += dt * 0.9
    const clouds = this.scene.userData.clouds as THREE.Group[] | undefined
    clouds?.forEach((cloud) => { cloud.position.x += dt * 0.8; if (cloud.position.x > 100) cloud.position.x = -100 })
    this.targetGoal.set(this.player.position.x, this.player.position.y + 1.2, this.player.position.z)
    this.controls.target.lerp(this.targetGoal, 0.08)
    this.controls.update(); this.renderer.render(this.scene, this.camera)
  }

  private setMoveTarget(event: PointerEvent): void {
    const down = this.pointerDown; this.pointerDown = null
    if (!down || event.button !== 0 || event.target !== this.renderer.domElement || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6 || performance.now() - down[2] > 450) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const point = new THREE.Vector3()
    if (this.raycaster.ray.intersectPlane(this.groundPlane, point)) {
      point.x = THREE.MathUtils.clamp(point.x, -290, 290); point.z = THREE.MathUtils.clamp(point.z, -290, 290)
      const obstacles = this.scene.userData.obstacles as WorldObstacles | undefined
      this.movePath = obstacles ? findWorldPath(this.player.position, point, obstacles, 0.45) : [point]
    }
  }
}
