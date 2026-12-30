import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildHousePieceMesh } from './builders'
import { findHouseAsset } from './catalog'
import { computeHouseBudget } from './templates'
import {
  HOUSE_WALL_HEIGHT,
  saveHousePlanLocal,
  type HouseLevel,
  type HousePiece,
  type HousePlan,
  type HouseTool,
} from './types'

export type HouseCameraMode = 'orbit' | 'top' | 'walk'

export interface HouseBuilderCallbacks {
  onSelect?: (piece: HousePiece | null) => void
  onChange?: (pieceCount: number, budget: number, canUndo: boolean, canRedo: boolean) => void
}

export class HouseBuilderRuntime {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.2, 220)
  readonly renderer: THREE.WebGLRenderer
  readonly controls: OrbitControls

  private plan: HousePlan
  private readonly callbacks: HouseBuilderCallbacks
  private readonly pieceObjects = new Map<string, THREE.Group>()
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private readonly hitPoint = new THREE.Vector3()
  private readonly hemi: THREE.HemisphereLight
  private readonly sun: THREE.DirectionalLight
  private readonly nightLamp: THREE.PointLight
  private readonly keys = new Set<string>()
  private readonly clock = new THREE.Clock()
  private readonly moveForward = new THREE.Vector3()
  private readonly moveRight = new THREE.Vector3()
  private readonly upAxis = new THREE.Vector3(0, 1, 0)

  private groundGroup = new THREE.Group()
  private piecesGroup = new THREE.Group()
  private ghostMesh: THREE.Group | null = null
  private selectionBox: THREE.BoxHelper | null = null

  private tool: HouseTool = 'place'
  private armedAssetId: string | null = 'wall.full'
  private activeColor = '#f5efe2'
  private activeLevel: HouseLevel = 0
  private previewRotY = 0
  private snapStep = 1
  private selectedId: string | null = null
  private showGrid = true
  private cutawayRoof = false
  private cameraMode: HouseCameraMode = 'orbit'
  private timeOfDay: 'day' | 'night' = 'day'

  private undoStack: string[] = []
  private redoStack: string[] = []
  private isDraggingDraw = false
  private lastDragKey = ''
  private pointerDownPos: [number, number] | null = null
  private frame = 0
  private disposed = false

  private readonly onResize = () => this.resize()
  private readonly onPointerMove = (e: PointerEvent) => this.handlePointerMove(e)
  private readonly onPointerDown = (e: PointerEvent) => this.handlePointerDown(e)
  private readonly onPointerUp = (e: PointerEvent) => this.handlePointerUp(e)
  private readonly onKeyDown = (e: KeyboardEvent) => this.handleKeyDown(e)
  private readonly onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())

  constructor(
    private readonly host: HTMLElement,
    initialPlan: HousePlan,
    callbacks: HouseBuilderCallbacks = {},
  ) {
    this.plan = initialPlan
    this.callbacks = callbacks

    this.scene.background = new THREE.Color('#d8eefb')
    this.scene.fog = new THREE.Fog('#d8eefb', 75, 190)

    const lowDpr = window.devicePixelRatio >= 1.5 || Boolean(window.matchMedia?.('(pointer: coarse)').matches)
    this.renderer = new THREE.WebGLRenderer({ antialias: !lowDpr, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowDpr ? 1.25 : 1.75))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    host.appendChild(this.renderer.domElement)

    this.camera.position.set(16, 15, 22)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.maxPolarAngle = Math.PI / 2.04
    this.controls.minDistance = 4
    this.controls.maxDistance = 68
    this.controls.target.set(0, 1.0, 0)

    this.hemi = new THREE.HemisphereLight(0xeef7ff, 0x86c478, 1.28)
    this.scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight(0xfff6e5, 1.15)
    this.sun.position.set(22, 34, 24)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 2, far: 95 })
    this.scene.add(this.sun)
    this.nightLamp = new THREE.PointLight(0xffcb78, 0, 32, 0.9)
    this.nightLamp.position.set(0, 4.5, 4)
    this.nightLamp.visible = false
    this.scene.add(this.nightLamp)

    this.scene.add(this.groundGroup)
    this.scene.add(this.piecesGroup)

    this.rebuildLot()
    this.rebuildAllPieces()
    this.rebuildGhost()

    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove)
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('resize', this.onResize)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)

    this.resize()
    this.emitChange()
    this.animate()
  }

  private animate = (): void => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.animate)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    if (this.cameraMode === 'walk') {
      const fwd = Number(this.keys.has('w') || this.keys.has('arrowup')) - Number(this.keys.has('s') || this.keys.has('arrowdown'))
      const side = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'))
      if (fwd || side) {
        this.camera.getWorldDirection(this.moveForward)
        this.moveForward.y = 0
        this.moveForward.normalize()
        this.moveRight.crossVectors(this.moveForward, this.upAxis).normalize()
        const speed = this.keys.has('shift') ? 8.5 : 5.2
        const dx = (this.moveForward.x * fwd + this.moveRight.x * side) * speed * dt
        const dz = (this.moveForward.z * fwd + this.moveRight.z * side) * speed * dt
        this.camera.position.x += dx
        this.camera.position.z += dz
        this.controls.target.x += dx
        this.controls.target.z += dz
      }
    }
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private pushHistory(): void {
    this.undoStack.push(JSON.stringify(this.plan.pieces))
    if (this.undoStack.length > 40) this.undoStack.shift()
    this.redoStack = []
  }

  private emitChange(): void {
    saveHousePlanLocal(this.plan)
    this.callbacks.onChange?.(
      this.plan.pieces.length,
      computeHouseBudget(this.plan.pieces),
      this.undoStack.length > 0,
      this.redoStack.length > 0,
    )
  }

  private applyRoofVisibility(obj: THREE.Group, piece: HousePiece): void {
    const isRoofPiece =
      piece.assetId === 'roof.flat' ||
      piece.assetId === 'roof.slope' ||
      piece.assetId === 'roof.gable' ||
      piece.level >= 2
    obj.visible = !(this.cutawayRoof && isRoofPiece)
  }

  private levelY(level: HouseLevel): number {
    return level * HOUSE_WALL_HEIGHT
  }

  private rebuildLot(): void {
    while (this.groundGroup.children.length) {
      const child = this.groundGroup.children.pop()!
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
      }
    }

    // Distant calm lawn backdrop
    const outerLawn = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshLambertMaterial({ color: '#9cd18f' }),
    )
    outerLawn.rotation.x = -Math.PI / 2
    outerLawn.position.y = -0.06
    this.groundGroup.add(outerLawn)

    // Buildable plot slab matching exact lotWidth x lotDepth
    const lotMesh = new THREE.Mesh(
      new THREE.BoxGeometry(this.plan.lotWidth, 0.14, this.plan.lotDepth),
      new THREE.MeshLambertMaterial({ color: this.plan.groundColor }),
    )
    lotMesh.position.y = -0.07
    lotMesh.receiveShadow = true
    this.groundGroup.add(lotMesh)

    // Subtle crisp border frame
    const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(this.plan.lotWidth, 0.16, this.plan.lotDepth))
    const border = new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: '#ffffff' }))
    border.position.y = -0.06
    this.groundGroup.add(border)

    if (this.showGrid) {
      const divisions = Math.max(this.plan.lotWidth, this.plan.lotDepth)
      const grid = new THREE.GridHelper(divisions, divisions, 0xffffff, 0xffffff)
      grid.scale.set(this.plan.lotWidth / divisions, 1, this.plan.lotDepth / divisions)
      grid.position.y = 0.015 + this.levelY(this.activeLevel)
      const mats = Array.isArray(grid.material) ? grid.material : [grid.material]
      for (const m of mats) {
        m.transparent = true
        m.opacity = this.activeLevel === 0 ? 0.34 : 0.45
      }
      this.groundGroup.add(grid)
    }

    this.plane.constant = -this.levelY(this.activeLevel)
  }

  private rebuildAllPieces(): void {
    for (const obj of this.pieceObjects.values()) {
      this.piecesGroup.remove(obj)
    }
    this.pieceObjects.clear()
    for (const piece of this.plan.pieces) {
      this.spawnPieceObject(piece)
    }
    this.refreshSelectionBox()
  }

  private spawnPieceObject(piece: HousePiece): THREE.Group {
    const obj = buildHousePieceMesh(piece)
    obj.position.set(piece.x, piece.y, piece.z)
    obj.rotation.y = piece.rotY
    this.applyRoofVisibility(obj, piece)
    this.piecesGroup.add(obj)
    this.pieceObjects.set(piece.id, obj)
    return obj
  }

  private rebuildGhost(): void {
    if (this.ghostMesh) {
      this.scene.remove(this.ghostMesh)
      this.ghostMesh = null
    }
    if (this.tool !== 'place' || !this.armedAssetId) return
    const asset = findHouseAsset(this.armedAssetId)
    if (!asset) return

    const dummy: HousePiece = {
      id: '__ghost',
      assetId: asset.id,
      category: asset.category,
      x: 0,
      y: 0,
      z: 0,
      rotY: this.previewRotY,
      color: this.activeColor || asset.defaultColor,
      level: this.activeLevel,
    }
    const ghost = buildHousePieceMesh(dummy)
    ghost.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = false
        node.receiveShadow = false
        const m = (node.material as THREE.Material).clone()
        m.transparent = true
        m.opacity = 0.56
        node.material = m
      }
    })
    ghost.rotation.y = this.previewRotY
    ghost.visible = false
    this.scene.add(ghost)
    this.ghostMesh = ghost
  }

  private refreshSelectionBox(): void {
    if (this.selectionBox) {
      this.scene.remove(this.selectionBox)
      this.selectionBox = null
    }
    if (!this.selectedId) return
    const obj = this.pieceObjects.get(this.selectedId)
    if (!obj) return
    const helper = new THREE.BoxHelper(obj, 0xf1c40f)
    this.scene.add(helper)
    this.selectionBox = helper
  }

  private snap(val: number): number {
    return Math.round(val / this.snapStep) * this.snapStep
  }

  private clampToLot(x: number, z: number): [number, number] {
    const hw = this.plan.lotWidth / 2
    const hd = this.plan.lotDepth / 2
    return [
      THREE.MathUtils.clamp(x, -hw, hw),
      THREE.MathUtils.clamp(z, -hd, hd),
    ]
  }

  private raycastLevel(e: PointerEvent): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    if (!this.raycaster.ray.intersectPlane(this.plane, this.hitPoint)) return null
    const [cx, cz] = this.clampToLot(this.snap(this.hitPoint.x), this.snap(this.hitPoint.z))
    return new THREE.Vector3(cx, this.levelY(this.activeLevel), cz)
  }

  private pickPiece(e: PointerEvent): HousePiece | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.piecesGroup.children, true)
    if (!hits.length) return null
    let cur: THREE.Object3D | null = hits[0]!.object
    while (cur) {
      if (cur.userData?.pieceId) {
        return this.plan.pieces.find((p) => p.id === cur!.userData.pieceId) ?? null
      }
      cur = cur.parent
    }
    return null
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.tool === 'place' && this.ghostMesh) {
      const pt = this.raycastLevel(e)
      if (!pt) {
        this.ghostMesh.visible = false
        return
      }
      this.ghostMesh.visible = true
      this.ghostMesh.position.copy(pt)
      this.ghostMesh.rotation.y = this.previewRotY

      if (this.isDraggingDraw) {
        const asset = this.armedAssetId ? findHouseAsset(this.armedAssetId) : undefined
        if (asset?.draggable) {
          this.placeAt(pt, false)
        }
      }
    } else if (this.ghostMesh) {
      this.ghostMesh.visible = false
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0) return
    this.pointerDownPos = [e.clientX, e.clientY]
    const asset = this.armedAssetId ? findHouseAsset(this.armedAssetId) : undefined
    if (this.tool === 'place' && asset?.draggable && e.shiftKey) {
      this.isDraggingDraw = true
      this.controls.enabled = false
      this.lastDragKey = ''
      const pt = this.raycastLevel(e)
      if (pt) {
        this.pushHistory()
        this.placeAt(pt, false)
      }
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (this.isDraggingDraw) {
      this.isDraggingDraw = false
      this.controls.enabled = true
      this.lastDragKey = ''
      this.emitChange()
      return
    }
    const down = this.pointerDownPos
    this.pointerDownPos = null
    if (!down || e.button !== 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return

    if (this.tool === 'place') {
      const pt = this.raycastLevel(e)
      if (pt) this.placeAt(pt, true)
      return
    }

    if (this.tool === 'select') {
      const picked = this.pickPiece(e)
      if (picked) {
        this.selectedId = picked.id
        this.refreshSelectionBox()
        this.callbacks.onSelect?.({ ...picked })
      } else if (this.selectedId) {
        // Click empty ground while a piece is selected -> move it smoothly to that spot!
        const pt = this.raycastLevel(e)
        if (pt) this.moveSelectedTo(pt.x, pt.z)
      }
      return
    }

    if (this.tool === 'paint') {
      const picked = this.pickPiece(e)
      if (picked) this.paintPiece(picked.id, this.activeColor)
      return
    }

    if (this.tool === 'erase') {
      const picked = this.pickPiece(e)
      if (picked) this.removePiece(picked.id)
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA') return
    const key = e.key.toLowerCase()
    this.keys.add(key)
    if (this.cameraMode === 'walk' && (key === 'w' || key === 'a' || key === 's' || key === 'd')) return
    if (key === 'r' || key === 'e') {
      this.rotateActive(Math.PI / 2)
    } else if (key === 'q') {
      this.rotateActive(-Math.PI / 2)
    } else if ((key === 'delete' || key === 'backspace') && this.selectedId) {
      this.removePiece(this.selectedId)
    } else if ((e.ctrlKey || e.metaKey) && key === 'z') {
      e.preventDefault()
      if (e.shiftKey) this.redo()
      else this.undo()
    } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
      e.preventDefault()
      this.redo()
    }
  }

  private placeAt(pt: THREE.Vector3, recordUndo: boolean): void {
    if (!this.armedAssetId) return
    const asset = findHouseAsset(this.armedAssetId)
    if (!asset) return

    const key = `${asset.id}:${pt.x.toFixed(2)}:${pt.y.toFixed(2)}:${pt.z.toFixed(2)}:${this.previewRotY.toFixed(2)}`
    if (key === this.lastDragKey) return
    this.lastDragKey = key

    // Prevent stacking identical piece at exact same spot & rotation
    const duplicate = this.plan.pieces.some(
      (p) =>
        p.assetId === asset.id &&
        Math.abs(p.x - pt.x) < 0.05 &&
        Math.abs(p.y - pt.y) < 0.05 &&
        Math.abs(p.z - pt.z) < 0.05 &&
        Math.abs(p.rotY - this.previewRotY) < 0.05,
    )
    if (duplicate) return

    if (recordUndo) this.pushHistory()
    const piece: HousePiece = {
      id: `hp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      assetId: asset.id,
      category: asset.category,
      x: Number(pt.x.toFixed(2)),
      y: Number(pt.y.toFixed(2)),
      z: Number(pt.z.toFixed(2)),
      rotY: this.previewRotY,
      color: this.activeColor || asset.defaultColor,
      level: this.activeLevel,
    }
    this.plan.pieces.push(piece)
    this.spawnPieceObject(piece)
    this.selectedId = piece.id
    this.refreshSelectionBox()
    this.callbacks.onSelect?.({ ...piece })
    if (recordUndo) this.emitChange()
  }

  private moveSelectedTo(x: number, z: number): void {
    if (!this.selectedId) return
    const piece = this.plan.pieces.find((p) => p.id === this.selectedId)
    if (!piece) return
    this.pushHistory()
    piece.x = Number(x.toFixed(2))
    piece.z = Number(z.toFixed(2))
    const obj = this.pieceObjects.get(piece.id)
    if (obj) obj.position.set(piece.x, piece.y, piece.z)
    this.refreshSelectionBox()
    this.callbacks.onSelect?.({ ...piece })
    this.emitChange()
  }

  private paintPiece(id: string, color: string): void {
    const piece = this.plan.pieces.find((p) => p.id === id)
    if (!piece) return
    this.pushHistory()
    piece.color = color
    const obj = this.pieceObjects.get(id)
    const mat = obj?.userData?.paintableMaterial as THREE.MeshStandardMaterial | undefined
    if (mat) mat.color.set(color)
    this.selectedId = piece.id
    this.refreshSelectionBox()
    this.callbacks.onSelect?.({ ...piece })
    this.emitChange()
  }

  // ---- Public API for Vue UI ----
  setTool(tool: HouseTool): void {
    this.tool = tool
    this.rebuildGhost()
  }

  setArmedAsset(assetId: string | null): void {
    this.armedAssetId = assetId
    if (assetId) {
      const asset = findHouseAsset(assetId)
      if (asset) {
        this.activeColor = asset.defaultColor
        if (asset.defaultLevel !== undefined) this.setLevel(asset.defaultLevel)
      }
      this.tool = 'place'
    }
    this.rebuildGhost()
  }

  setColor(color: string): void {
    this.activeColor = color
    if (this.selectedId && (this.tool === 'select' || this.tool === 'paint')) {
      this.paintPiece(this.selectedId, color)
    }
    this.rebuildGhost()
  }

  setLevel(level: HouseLevel): void {
    this.activeLevel = level
    this.rebuildLot()
    this.rebuildGhost()
  }

  setSnapStep(step: number): void {
    this.snapStep = step
  }

  setLotSize(width: number, depth: number): void {
    this.plan.lotWidth = THREE.MathUtils.clamp(Math.round(width), 6, 40)
    this.plan.lotDepth = THREE.MathUtils.clamp(Math.round(depth), 6, 40)
    this.rebuildLot()
    this.emitChange()
  }

  setShowGrid(show: boolean): void {
    this.showGrid = show
    this.rebuildLot()
  }

  setCutawayRoof(hide: boolean): void {
    this.cutawayRoof = hide
    for (const piece of this.plan.pieces) {
      const obj = this.pieceObjects.get(piece.id)
      if (obj) this.applyRoofVisibility(obj, piece)
    }
  }

  setCameraMode(mode: HouseCameraMode): void {
    this.cameraMode = mode
    if (mode === 'top') {
      const h = Math.max(this.plan.lotWidth, this.plan.lotDepth) * 1.15
      this.camera.position.set(0, h, 0.01)
      this.controls.target.set(0, 0, 0)
      this.controls.maxPolarAngle = Math.PI / 6
      this.controls.minDistance = 8
    } else if (mode === 'walk') {
      this.camera.position.set(0, 1.68, this.plan.lotDepth * 0.36)
      this.controls.target.set(0, 1.55, 0)
      this.controls.maxPolarAngle = Math.PI * 0.85
      this.controls.minDistance = 0.8
    } else {
      this.camera.position.set(16, 15, 22)
      this.controls.target.set(0, 1.0, 0)
      this.controls.maxPolarAngle = Math.PI / 2.04
      this.controls.minDistance = 4
    }
    this.controls.update()
  }

  setTimeOfDay(tod: 'day' | 'night'): void {
    this.timeOfDay = tod
    const isNight = tod === 'night'
    const bg = new THREE.Color(isNight ? '#152540' : '#d8eefb')
    this.scene.background = bg
    if (this.scene.fog) this.scene.fog.color.copy(bg)
    this.sun.intensity = isNight ? 0.25 : 1.15
    this.sun.color.set(isNight ? 0x9ec5ff : 0xfff6e5)
    this.hemi.intensity = isNight ? 0.45 : 1.28
    this.nightLamp.visible = isNight
    this.nightLamp.intensity = isNight ? 6.5 : 0
    this.renderer.toneMappingExposure = isNight ? 0.96 : 1.0
  }

  getTimeOfDay(): 'day' | 'night' {
    return this.timeOfDay
  }

  loadPlan(plan: HousePlan): void {
    this.pushHistory()
    this.plan = {
      ...plan,
      pieces: plan.pieces.map((p) => ({ ...p })),
    }
    this.selectedId = null
    this.callbacks.onSelect?.(null)
    this.rebuildLot()
    this.rebuildAllPieces()
    this.emitChange()
  }

  rotateActive(deltaRad = Math.PI / 2): void {
    if (this.tool === 'select' && this.selectedId) {
      const piece = this.plan.pieces.find((p) => p.id === this.selectedId)
      if (!piece) return
      this.pushHistory()
      piece.rotY = (piece.rotY + deltaRad) % (Math.PI * 2)
      const obj = this.pieceObjects.get(piece.id)
      if (obj) obj.rotation.y = piece.rotY
      this.refreshSelectionBox()
      this.callbacks.onSelect?.({ ...piece })
      this.emitChange()
      return
    }
    this.previewRotY = (this.previewRotY + deltaRad) % (Math.PI * 2)
    if (this.ghostMesh) this.ghostMesh.rotation.y = this.previewRotY
  }

  duplicateSelected(): void {
    if (!this.selectedId) return
    const src = this.plan.pieces.find((p) => p.id === this.selectedId)
    if (!src) return
    this.pushHistory()
    const [nx, nz] = this.clampToLot(src.x + 1, src.z + 1)
    const copy: HousePiece = {
      ...src,
      id: `hp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      x: Number(nx.toFixed(2)),
      z: Number(nz.toFixed(2)),
    }
    this.plan.pieces.push(copy)
    this.spawnPieceObject(copy)
    this.selectedId = copy.id
    this.refreshSelectionBox()
    this.callbacks.onSelect?.({ ...copy })
    this.emitChange()
  }

  removePiece(id: string): void {
    const idx = this.plan.pieces.findIndex((p) => p.id === id)
    if (idx < 0) return
    this.pushHistory()
    this.plan.pieces.splice(idx, 1)
    const obj = this.pieceObjects.get(id)
    if (obj) {
      this.piecesGroup.remove(obj)
      this.pieceObjects.delete(id)
    }
    if (this.selectedId === id) {
      this.selectedId = null
      this.callbacks.onSelect?.(null)
    }
    this.refreshSelectionBox()
    this.emitChange()
  }

  clearAll(): void {
    if (!this.plan.pieces.length) return
    this.pushHistory()
    this.plan.pieces = []
    this.selectedId = null
    this.callbacks.onSelect?.(null)
    this.rebuildAllPieces()
    this.emitChange()
  }

  undo(): void {
    const prev = this.undoStack.pop()
    if (!prev) return
    this.redoStack.push(JSON.stringify(this.plan.pieces))
    this.plan.pieces = JSON.parse(prev) as HousePiece[]
    this.selectedId = null
    this.callbacks.onSelect?.(null)
    this.rebuildAllPieces()
    this.emitChange()
  }

  redo(): void {
    const next = this.redoStack.pop()
    if (!next) return
    this.undoStack.push(JSON.stringify(this.plan.pieces))
    this.plan.pieces = JSON.parse(next) as HousePiece[]
    this.selectedId = null
    this.callbacks.onSelect?.(null)
    this.rebuildAllPieces()
    this.emitChange()
  }

  exportPlanJson(): string {
    return JSON.stringify(this.plan, null, 2)
  }

  getPlan(): HousePlan {
    return this.plan
  }

  dispose(): void {
    this.disposed = true
    if (this.frame) cancelAnimationFrame(this.frame)
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove)
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    this.controls.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
