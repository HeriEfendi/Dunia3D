<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import * as THREE from 'three'
import {
  PROFESSION_OUTFITS,
  applyOutfitPreset,
  createCartoonHuman,
  listExpressionsByCategory,
  type CartoonHairStyle,
  type CartoonHumanProfile,
  type CartoonPose,
  type ExpressionCategory,
  type FabricKind,
  type FaceExpressionId,
  type FaceGender,
  type OutfitCategory,
  type ProfessionOutfitPreset,
  type TalkSequenceStyle,
} from '../assets/humanoid'
import {
  createCharacterId,
  deleteCustomCharacter,
  getAllCharacters,
  hasCharacterOverride,
  isCustomCharacter,
  resetCharacterOverride,
  saveCharacterEntry,
  type CharacterRosterEntry,
} from '../worlds/characters/roster'

const HAIR_OPTIONS: Array<{ id: CartoonHairStyle; label: string; group: 'male' | 'female' }> = [
  { id: 'short', label: 'Pendek', group: 'male' },
  { id: 'side_part', label: 'Belah Samping', group: 'male' },
  { id: 'buzz', label: 'Cepak', group: 'male' },
  { id: 'spiky', label: 'Spiky', group: 'male' },
  { id: 'curly', label: 'Ikal', group: 'male' },
  { id: 'pompadour', label: 'Pompadour', group: 'male' },
  { id: 'long', label: 'Panjang', group: 'female' },
  { id: 'bob', label: 'Bob', group: 'female' },
  { id: 'ponytail', label: 'Kuncir Satu', group: 'female' },
  { id: 'twin_tails', label: 'Kuncir Dua', group: 'female' },
  { id: 'braid', label: 'Kepang', group: 'female' },
  { id: 'bun', label: 'Sanggul', group: 'female' },
]

const FABRIC_OPTIONS: Array<{ id: FabricKind; label: string }> = [
  { id: 'plain', label: 'Polos' },
  { id: 'plaid', label: 'Kotak-kotak' },
  { id: 'denim', label: 'Denim' },
]

const HAT_OPTIONS: Array<{ id: 'none' | 'caping' | 'straw'; label: string }> = [
  { id: 'none', label: 'Tanpa Topi' },
  { id: 'caping', label: 'Caping' },
  { id: 'straw', label: 'Topi Jerami / Helm' },
]

const OUTFIT_TABS: Array<{ id: 'all' | OutfitCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pertanian', label: 'Tani' },
  { id: 'layanan', label: 'Layanan' },
  { id: 'teknik', label: 'Teknik' },
  { id: 'umum', label: 'Umum' },
]

const EXPR_TABS: Array<{ id: ExpressionCategory; label: string }> = [
  { id: 'positive', label: 'Positif' },
  { id: 'neutral', label: 'Netral' },
  { id: 'negative', label: 'Dramatis' },
  { id: 'talking', label: 'Ngomong' },
]

const POSE_OPTIONS: Array<{ id: CartoonPose; label: string }> = [
  { id: 'idle', label: 'Diam' },
  { id: 'greet', label: 'Sapa' },
  { id: 'explain', label: 'Ngomong' },
  { id: 'working', label: 'Kerja' },
  { id: 'laugh', label: 'Ketawa' },
]

const SKIN_SWATCHES = ['#f6d5b8', '#f0c098', '#e8b588', '#d9a074', '#c6885b', '#a86b42', '#7a4b2c']
const HAIR_SWATCHES = ['#1f1b18', '#36261d', '#523426', '#7a4b2a', '#b8833e', '#d6b478', '#8d8d8d', '#b83c3c']

function createBlankCharacter(): CharacterRosterEntry {
  return {
    id: '__new__',
    label: 'Karakter Baru',
    role: 'Warga',
    defaultPose: 'idle',
    profile: {
      name: 'Karakter Baru',
      gender: 'male',
      scale: 1.0,
      build: 'regular',
      skinColor: '#e8b588',
      hairColor: '#2d221c',
      hairStyle: 'side_part',
      eyeColor: '#2e1d14',
      browColor: '#2d221c',
      lipColor: '#d97a76',
      stubble: false,
      blush: false,
      lashes: false,
      expression: 'happy',
      shirtColor: '#2980b9',
      shirtKind: 'plain',
      pantsColor: '#2c3e50',
      pantsKind: 'denim',
      shoesColor: '#4e342e',
      beltColor: '#2c221b',
      gloveColor: undefined,
      handStyle: 'mitten',
      overalls: false,
      overallsColor: '#2d76b8',
      pocket: true,
      scarf: false,
      scarfColor: '#e74c3c',
      hat: 'none',
      hatColor: '#dcb96c',
      hatBandColor: '#8d5e31',
    },
  }
}

export default defineComponent({
  name: 'CharacterEditorModal',
  props: {
    open: { type: Boolean, required: true },
    initialId: { type: String as PropType<string>, default: 'farmer' },
  },
  emits: ['close', 'saved', 'deleted'],
  data() {
    return {
      characters: [] as CharacterRosterEntry[],
      selectedId: 'farmer',
      isCreatingNew: false,
      draft: createBlankCharacter(),
      editorTab: 'outfit' as 'outfit' | 'face' | 'hair' | 'clothes',
      outfitFilter: 'all' as 'all' | OutfitCategory,
      exprTab: 'positive' as ExpressionCategory,
      activeTalkStyle: null as TalkSequenceStyle | null,
      statusMsg: '',
      previewYaw: 0.25,
      hairOptions: HAIR_OPTIONS,
      fabricOptions: FABRIC_OPTIONS,
      hatOptions: HAT_OPTIONS,
      outfitTabs: OUTFIT_TABS,
      exprTabs: EXPR_TABS,
      poseOptions: POSE_OPTIONS,
      skinSwatches: SKIN_SWATCHES,
      hairSwatches: HAIR_SWATCHES,
    }
  },
  computed: {
    filteredOutfits(): ProfessionOutfitPreset[] {
      if (this.outfitFilter === 'all') return PROFESSION_OUTFITS
      return PROFESSION_OUTFITS.filter((item) => item.category === this.outfitFilter)
    },
    filteredExpressions() {
      return listExpressionsByCategory(this.exprTab)
    },
    canDelete(): boolean {
      return !this.isCreatingNew && isCustomCharacter(this.selectedId)
    },
    canReset(): boolean {
      return !this.isCreatingNew && hasCharacterOverride(this.selectedId)
    },
    useGloves: {
      get(): boolean {
        return Boolean(this.draft.profile.gloveColor)
      },
      set(val: boolean) {
        this.draft.profile.gloveColor = val ? '#f1c40f' : undefined
        this.rebuildPreview()
      },
    },
  },
  watch: {
    open: {
      immediate: true,
      handler(isOpen: boolean) {
        if (isOpen) {
          this.refreshList()
          this.selectCharacter(this.initialId)
          this.$nextTick(() => this.initPreview())
        } else {
          this.disposePreview()
        }
      },
    },
  },
  beforeUnmount() {
    this.disposePreview()
  },
  methods: {
    refreshList(): void {
      this.characters = getAllCharacters()
    },
    selectCharacter(id: string): void {
      const found = this.characters.find((c) => c.id === id) ?? this.characters[0]
      if (!found) return
      this.isCreatingNew = false
      this.selectedId = found.id
      this.activeTalkStyle = null
      this.statusMsg = ''
      this.draft = {
        ...found,
        profile: { ...found.profile },
      }
      this.rebuildPreview()
    },
    startNewCharacter(): void {
      this.isCreatingNew = true
      this.selectedId = '__new__'
      this.activeTalkStyle = null
      this.statusMsg = 'Mode tambah karakter baru'
      this.draft = createBlankCharacter()
      this.rebuildPreview()
    },
    setGender(gender: FaceGender): void {
      this.draft.profile.gender = gender
      if (gender === 'female') {
        this.draft.profile.lashes = true
        this.draft.profile.blush = true
        this.draft.profile.stubble = false
      } else if (gender === 'male') {
        this.draft.profile.lashes = false
        this.draft.profile.blush = false
      }
      this.rebuildPreview()
    },
    applyProfession(preset: ProfessionOutfitPreset): void {
      this.draft.profile = applyOutfitPreset(this.draft.profile, preset)
      if (this.isCreatingNew || !this.draft.role.trim()) {
        this.draft.role = preset.role
      }
      this.statusMsg = `Pakaian "${preset.label}" diterapkan`
      this.rebuildPreview()
    },
    setExpression(id: FaceExpressionId): void {
      this.draft.profile.expression = id
      this.activeTalkStyle = null
      const model = (this as unknown as { _previewModel?: THREE.Group })._previewModel
      const faceApi = model?.userData?.face as { setExpression?: (expr: FaceExpressionId) => void; stopTalking?: () => void } | undefined
      if (faceApi?.stopTalking) faceApi.stopTalking()
      if (faceApi?.setExpression) faceApi.setExpression(id)
      else this.rebuildPreview()
    },
    toggleTalkPreview(style: TalkSequenceStyle): void {
      const model = (this as unknown as { _previewModel?: THREE.Group })._previewModel
      const faceApi = model?.userData?.face as { startTalking?: (s: TalkSequenceStyle) => void; stopTalking?: () => void } | undefined
      if (!faceApi) return
      if (this.activeTalkStyle === style) {
        this.activeTalkStyle = null
        faceApi.stopTalking?.()
      } else {
        this.activeTalkStyle = style
        faceApi.startTalking?.(style)
      }
    },
    setPreviewPose(pose: CartoonPose): void {
      this.draft.defaultPose = pose
      const model = (this as unknown as { _previewModel?: THREE.Group })._previewModel
      const playAction = model?.userData?.playAction as ((name: string) => boolean) | undefined
      playAction?.(pose)
    },
    isCustom(id: string): boolean {
      return isCustomCharacter(id)
    },
    isOverridden(id: string): boolean {
      return hasCharacterOverride(id)
    },
    saveCharacter(): void {
      const label = this.draft.label.trim()
      if (!label) {
        this.statusMsg = 'Nama karakter tidak boleh kosong'
        return
      }
      const role = this.draft.role.trim() || 'Warga'
      const id = this.isCreatingNew ? createCharacterId(label) : this.selectedId
      const entry: CharacterRosterEntry = {
        id,
        label,
        role,
        defaultPose: this.draft.defaultPose ?? 'idle',
        profile: {
          ...this.draft.profile,
          name: label,
          assetId: this.draft.profile.assetId || `character.cartoon.${id}.v1`,
        },
      }
      const saved = saveCharacterEntry(entry)
      this.refreshList()
      this.isCreatingNew = false
      this.selectedId = saved.id
      this.statusMsg = `Tersimpan: ${saved.label}`
      this.$emit('saved', saved)
    },
    deleteCurrent(): void {
      if (!this.canDelete) return
      const id = this.selectedId
      const name = this.draft.label
      if (deleteCustomCharacter(id)) {
        this.refreshList()
        const fallback = this.characters[0]
        if (fallback) this.selectCharacter(fallback.id)
        this.statusMsg = `Dihapus: ${name}`
        this.$emit('deleted', id)
      }
    },
    resetCurrent(): void {
      if (!this.canReset) return
      const reset = resetCharacterOverride(this.selectedId)
      if (reset) {
        this.refreshList()
        this.selectCharacter(reset.id)
        this.statusMsg = `Dikembalikan ke default: ${reset.label}`
        this.$emit('saved', reset)
      }
    },
    initPreview(): void {
      const host = this.$refs.previewHost as HTMLElement | undefined
      if (!host) return
      this.disposePreview()

      const width = host.clientWidth || 260
      const height = host.clientHeight || 300
      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#202b3a')

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30)
      camera.position.set(0, 1.18, 3.65)
      camera.lookAt(0, 0.88, 0)

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
      renderer.setSize(width, height)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.shadowMap.enabled = true
      renderer.outputColorSpace = THREE.SRGBColorSpace
      host.innerHTML = ''
      host.appendChild(renderer.domElement)

      const hemi = new THREE.HemisphereLight('#f5f8ff', '#3a4a5e', 1.25)
      scene.add(hemi)
      const dir = new THREE.DirectionalLight('#fff8eb', 1.55)
      dir.position.set(2.5, 4.5, 3.2)
      scene.add(dir)
      const rim = new THREE.DirectionalLight('#7cc6ff', 0.55)
      rim.position.set(-2.5, 2.0, -2.5)
      scene.add(rim)

      // Subtle pedestal disc
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.92, 0.08, 28),
        new THREE.MeshStandardMaterial({ color: '#2c3c52', roughness: 0.8 }),
      )
      floor.position.y = -0.04
      scene.add(floor)

      const store = this as unknown as {
        _previewScene?: THREE.Scene
        _previewCamera?: THREE.PerspectiveCamera
        _previewRenderer?: THREE.WebGLRenderer
        _previewRaf?: number
        _previewLast?: number
        _previewModel?: THREE.Group
      }
      store._previewScene = scene
      store._previewCamera = camera
      store._previewRenderer = renderer
      store._previewLast = performance.now()

      this.rebuildPreview()

      const tick = (now: number) => {
        if (!store._previewRenderer || !store._previewScene || !store._previewCamera) return
        const delta = Math.min(0.05, Math.max(0.001, (now - (store._previewLast ?? now)) / 1000))
        store._previewLast = now
        if (store._previewModel) {
          store._previewModel.rotation.y = this.previewYaw
          const anim = store._previewModel.userData?.animation as { update?: (d: number, m?: boolean) => void } | undefined
          anim?.update?.(delta, false)
        }
        store._previewRenderer.render(store._previewScene, store._previewCamera)
        store._previewRaf = requestAnimationFrame(tick)
      }
      store._previewRaf = requestAnimationFrame(tick)
    },
    rebuildPreview(): void {
      const store = this as unknown as {
        _previewScene?: THREE.Scene
        _previewModel?: THREE.Group
      }
      if (!store._previewScene) return
      if (store._previewModel) {
        store._previewScene.remove(store._previewModel)
        store._previewModel = undefined
      }
      const model = createCartoonHuman({
        ...this.draft.profile,
        name: this.draft.label || 'Preview',
      })
      model.rotation.y = this.previewYaw
      if (this.draft.defaultPose && this.draft.defaultPose !== 'idle') {
        const playAction = model.userData?.playAction as ((name: string) => boolean) | undefined
        playAction?.(this.draft.defaultPose)
      }
      if (this.activeTalkStyle) {
        const faceApi = model.userData?.face as { startTalking?: (s: TalkSequenceStyle) => void } | undefined
        faceApi?.startTalking?.(this.activeTalkStyle)
      }
      store._previewScene.add(model)
      store._previewModel = model
    },
    disposePreview(): void {
      const store = this as unknown as {
        _previewScene?: THREE.Scene
        _previewRenderer?: THREE.WebGLRenderer
        _previewRaf?: number
        _previewModel?: THREE.Group
      }
      if (store._previewRaf) cancelAnimationFrame(store._previewRaf)
      store._previewRaf = undefined
      store._previewRenderer?.dispose()
      store._previewRenderer = undefined
      store._previewScene = undefined
      store._previewModel = undefined
    },
  },
})
</script>

<template>
  <div v-if="open" class="char-modal-backdrop" @click.self="$emit('close')">
    <div class="char-modal" role="dialog" aria-modal="true" aria-label="Editor Karakter">
      <header class="char-modal-head">
        <div>
          <span class="eyebrow accent">STUDIO KARAKTER</span>
          <h2>Kustomisasi &amp; Tambah Karakter</h2>
        </div>
        <button class="char-close" aria-label="Tutup editor" @click="$emit('close')">×</button>
      </header>

      <div class="char-modal-body">
        <!-- Sidebar daftar karakter -->
        <aside class="char-list-col">
          <button class="char-new-btn" @click="startNewCharacter">＋ Karakter Baru</button>
          <div class="char-list-scroll">
            <button
              v-for="item in characters"
              :key="item.id"
              class="char-list-item"
              :class="{ active: !isCreatingNew && selectedId === item.id }"
              @click="selectCharacter(item.id)"
            >
              <span class="char-swatch" :style="{ background: item.profile.shirtColor }"></span>
              <span class="char-list-meta">
                <strong>{{ item.label }}</strong>
                <small>{{ item.role }}</small>
              </span>
              <span v-if="isCustom(item.id)" class="char-badge custom">Baru</span>
              <span v-else-if="isOverridden(item.id)" class="char-badge edited">Edit</span>
            </button>
          </div>
        </aside>

        <!-- Kolom preview 3D -->
        <section class="char-preview-col">
          <div ref="previewHost" class="char-preview-canvas"></div>
          <label class="char-yaw-control">
            <span>Putar</span>
            <input v-model.number="previewYaw" type="range" min="-3.14" max="3.14" step="0.05" />
          </label>
          <div class="char-quick-actions">
            <span class="char-mini-label">Pose &amp; Tes Ngomong</span>
            <div class="char-chip-row">
              <button
                v-for="p in poseOptions"
                :key="p.id"
                class="char-chip"
                :class="{ active: draft.defaultPose === p.id && !activeTalkStyle }"
                @click="setPreviewPose(p.id)"
              >{{ p.label }}</button>
            </div>
            <div class="char-chip-row">
              <button class="char-chip talk" :class="{ active: activeTalkStyle === 'normal' }" @click="toggleTalkPreview('normal')">Ngomong Normal</button>
              <button class="char-chip talk" :class="{ active: activeTalkStyle === 'happy' }" @click="toggleTalkPreview('happy')">Ngomong Ceria</button>
              <button class="char-chip talk" :class="{ active: activeTalkStyle === 'angry' }" @click="toggleTalkPreview('angry')">Ngomong Marah</button>
            </div>
          </div>
        </section>

        <!-- Kolom form editor -->
        <section class="char-form-col">
          <div class="char-identity-grid">
            <label>
              <span>Nama Karakter</span>
              <input v-model="draft.label" type="text" maxlength="32" placeholder="mis. Dokter Rani" />
            </label>
            <label>
              <span>Peran / Profesi</span>
              <input v-model="draft.role" type="text" maxlength="32" placeholder="mis. Dokter Desa" />
            </label>
          </div>

          <div class="char-row-3">
            <div>
              <span class="char-mini-label">Gender</span>
              <div class="char-seg">
                <button :class="{ active: draft.profile.gender === 'male' }" @click="setGender('male')">Cowok</button>
                <button :class="{ active: draft.profile.gender === 'female' }" @click="setGender('female')">Cewek</button>
                <button :class="{ active: draft.profile.gender === 'neutral' }" @click="setGender('neutral')">Netral</button>
              </div>
            </div>
            <div>
              <span class="char-mini-label">Postur</span>
              <div class="char-seg">
                <button :class="{ active: draft.profile.build === 'slim' }" @click="draft.profile.build = 'slim'; rebuildPreview()">Ramping</button>
                <button :class="{ active: (draft.profile.build ?? 'regular') === 'regular' }" @click="draft.profile.build = 'regular'; rebuildPreview()">Sedang</button>
                <button :class="{ active: draft.profile.build === 'broad' }" @click="draft.profile.build = 'broad'; rebuildPreview()">Tegap</button>
              </div>
            </div>
            <label class="char-range-field">
              <span>Tinggi ({{ (draft.profile.scale ?? 1).toFixed(2) }}×)</span>
              <input v-model.number="draft.profile.scale" type="range" min="0.8" max="1.25" step="0.01" @input="rebuildPreview" />
            </label>
          </div>

          <div class="char-tabs">
            <button :class="{ active: editorTab === 'outfit' }" @click="editorTab = 'outfit'">Profesi</button>
            <button :class="{ active: editorTab === 'face' }" @click="editorTab = 'face'">Wajah &amp; Ekspresi</button>
            <button :class="{ active: editorTab === 'hair' }" @click="editorTab = 'hair'">Rambut</button>
            <button :class="{ active: editorTab === 'clothes' }" @click="editorTab = 'clothes'">Pakaian &amp; Topi</button>
          </div>

          <div class="char-tab-content">
            <!-- TAB PROFESI -->
            <template v-if="editorTab === 'outfit'">
              <div class="char-chip-row">
                <button
                  v-for="tab in outfitTabs"
                  :key="tab.id"
                  class="char-chip"
                  :class="{ active: outfitFilter === tab.id }"
                  @click="outfitFilter = tab.id"
                >{{ tab.label }}</button>
              </div>
              <div class="char-outfit-grid">
                <button
                  v-for="preset in filteredOutfits"
                  :key="preset.id"
                  class="char-outfit-card"
                  @click="applyProfession(preset)"
                >
                  <span class="char-outfit-dots">
                    <i :style="{ background: preset.shirtColor }"></i>
                    <i :style="{ background: preset.overalls ? (preset.overallsColor || preset.pantsColor) : preset.pantsColor }"></i>
                  </span>
                  <strong>{{ preset.label }}</strong>
                </button>
              </div>
            </template>

            <!-- TAB WAJAH & EKSPRESI -->
            <template v-else-if="editorTab === 'face'">
              <div class="char-field-group">
                <span class="char-mini-label">Warna Kulit</span>
                <div class="char-swatch-row">
                  <button
                    v-for="sw in skinSwatches"
                    :key="sw"
                    class="char-color-dot"
                    :class="{ active: draft.profile.skinColor === sw }"
                    :style="{ background: sw }"
                    @click="draft.profile.skinColor = sw; rebuildPreview()"
                  ></button>
                  <input v-model="draft.profile.skinColor" type="color" @input="rebuildPreview" />
                </div>
              </div>
              <div class="char-color-grid">
                <label><span>Warna Mata</span><input v-model="draft.profile.eyeColor" type="color" @input="rebuildPreview" /></label>
                <label><span>Warna Alis</span><input v-model="draft.profile.browColor" type="color" @input="rebuildPreview" /></label>
                <label><span>Warna Bibir</span><input v-model="draft.profile.lipColor" type="color" @input="rebuildPreview" /></label>
              </div>
              <div class="char-toggle-row">
                <label><input v-model="draft.profile.lashes" type="checkbox" @change="rebuildPreview" /> Bulu mata</label>
                <label><input v-model="draft.profile.blush" type="checkbox" @change="rebuildPreview" /> Blush pipi</label>
                <label><input v-model="draft.profile.stubble" type="checkbox" @change="rebuildPreview" /> Kumis tipis / stubble</label>
              </div>
              <div class="char-field-group">
                <span class="char-mini-label">Ekspresi Default ({{ filteredExpressions.length }})</span>
                <div class="char-chip-row">
                  <button
                    v-for="et in exprTabs"
                    :key="et.id"
                    class="char-chip"
                    :class="{ active: exprTab === et.id }"
                    @click="exprTab = et.id"
                  >{{ et.label }}</button>
                </div>
                <div class="char-expr-grid">
                  <button
                    v-for="expr in filteredExpressions"
                    :key="expr.id"
                    class="char-chip"
                    :class="{ active: draft.profile.expression === expr.id }"
                    :title="expr.description"
                    @click="setExpression(expr.id)"
                  >{{ expr.label }}</button>
                </div>
              </div>
            </template>

            <!-- TAB RAMBUT -->
            <template v-else-if="editorTab === 'hair'">
              <div class="char-field-group">
                <span class="char-mini-label">Warna Rambut</span>
                <div class="char-swatch-row">
                  <button
                    v-for="sw in hairSwatches"
                    :key="sw"
                    class="char-color-dot"
                    :class="{ active: draft.profile.hairColor === sw }"
                    :style="{ background: sw }"
                    @click="draft.profile.hairColor = sw; draft.profile.browColor = sw; rebuildPreview()"
                  ></button>
                  <input v-model="draft.profile.hairColor" type="color" @input="draft.profile.browColor = draft.profile.hairColor; rebuildPreview()" />
                </div>
              </div>
              <span class="char-mini-label">Gaya Rambut Cowok</span>
              <div class="char-expr-grid">
                <button
                  v-for="h in hairOptions.filter((x) => x.group === 'male')"
                  :key="h.id"
                  class="char-chip"
                  :class="{ active: draft.profile.hairStyle === h.id }"
                  @click="draft.profile.hairStyle = h.id; rebuildPreview()"
                >{{ h.label }}</button>
              </div>
              <span class="char-mini-label">Gaya Rambut Cewek</span>
              <div class="char-expr-grid">
                <button
                  v-for="h in hairOptions.filter((x) => x.group === 'female')"
                  :key="h.id"
                  class="char-chip"
                  :class="{ active: draft.profile.hairStyle === h.id }"
                  @click="draft.profile.hairStyle = h.id; rebuildPreview()"
                >{{ h.label }}</button>
              </div>
            </template>

            <!-- TAB PAKAIAN & TOPI -->
            <template v-else>
              <div class="char-color-grid">
                <label><span>Baju</span><input v-model="draft.profile.shirtColor" type="color" @input="rebuildPreview" /></label>
                <label><span>Celana</span><input v-model="draft.profile.pantsColor" type="color" @input="rebuildPreview" /></label>
                <label><span>Sepatu</span><input v-model="draft.profile.shoesColor" type="color" @input="rebuildPreview" /></label>
                <label><span>Sabuk</span><input v-model="draft.profile.beltColor" type="color" @input="rebuildPreview" /></label>
              </div>
              <div class="char-row-2">
                <label>
                  <span>Tekstur Baju</span>
                  <select v-model="draft.profile.shirtKind" @change="rebuildPreview">
                    <option v-for="f in fabricOptions" :key="f.id" :value="f.id">{{ f.label }}</option>
                  </select>
                </label>
                <label>
                  <span>Tekstur Celana</span>
                  <select v-model="draft.profile.pantsKind" @change="rebuildPreview">
                    <option v-for="f in fabricOptions" :key="f.id" :value="f.id">{{ f.label }}</option>
                  </select>
                </label>
              </div>
              <div class="char-toggle-row">
                <label><input v-model="draft.profile.overalls" type="checkbox" @change="rebuildPreview" /> Overall / Celemek</label>
                <label><input v-model="draft.profile.pocket" type="checkbox" @change="rebuildPreview" /> Saku</label>
                <label><input v-model="draft.profile.scarf" type="checkbox" @change="rebuildPreview" /> Syal / Dasi</label>
                <label><input v-model="useGloves" type="checkbox" /> Sarung tangan</label>
              </div>
              <div class="char-color-grid">
                <label v-if="draft.profile.overalls"><span>Warna Overall</span><input v-model="draft.profile.overallsColor" type="color" @input="rebuildPreview" /></label>
                <label v-if="draft.profile.scarf"><span>Warna Syal</span><input v-model="draft.profile.scarfColor" type="color" @input="rebuildPreview" /></label>
                <label v-if="useGloves"><span>Warna Sarung</span><input v-model="draft.profile.gloveColor" type="color" @input="rebuildPreview" /></label>
              </div>
              <div class="char-row-2">
                <label>
                  <span>Model Topi</span>
                  <select v-model="draft.profile.hat" @change="rebuildPreview">
                    <option v-for="hat in hatOptions" :key="hat.id" :value="hat.id">{{ hat.label }}</option>
                  </select>
                </label>
                <label>
                  <span>Gaya Tangan</span>
                  <select v-model="draft.profile.handStyle" @change="rebuildPreview">
                    <option value="mitten">Mitten (Jempol + Garis Jari)</option>
                    <option value="block">Kotak Membulat</option>
                  </select>
                </label>
              </div>
              <div v-if="draft.profile.hat && draft.profile.hat !== 'none'" class="char-color-grid">
                <label><span>Warna Topi</span><input v-model="draft.profile.hatColor" type="color" @input="rebuildPreview" /></label>
                <label><span>Warna Pita</span><input v-model="draft.profile.hatBandColor" type="color" @input="rebuildPreview" /></label>
              </div>
            </template>
          </div>
        </section>
      </div>

      <footer class="char-modal-foot">
        <span class="char-status">{{ statusMsg }}</span>
        <div class="char-foot-actions">
          <button v-if="canReset" class="char-btn secondary" @click="resetCurrent">Reset Default</button>
          <button v-if="canDelete" class="char-btn danger" @click="deleteCurrent">Hapus</button>
          <button class="char-btn secondary" @click="$emit('close')">Tutup</button>
          <button class="char-btn primary" @click="saveCharacter">{{ isCreatingNew ? 'Tambah & Pakai' : 'Simpan & Pakai' }}</button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.char-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(11, 16, 24, 0.72);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  padding: 16px;
}

.char-modal {
  width: min(1040px, 100%);
  max-height: min(760px, 94vh);
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.52);
}

.char-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
  background: rgba(25, 33, 45, 0.85);
}

.char-modal-head h2 {
  margin: 2px 0 0;
  font: 700 17px 'Plus Jakarta Sans', 'DM Sans', sans-serif;
}

.char-close {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--bg-panel-elev);
  color: var(--text);
  font-size: 20px;
  cursor: pointer;
}

.char-modal-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 205px 270px 1fr;
  overflow: hidden;
}

.char-list-col {
  border-right: 1px solid var(--border);
  background: rgba(25, 33, 45, 0.55);
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 10px;
  gap: 8px;
}

.char-new-btn {
  border: 1px dashed rgba(46, 204, 113, 0.55);
  background: rgba(46, 204, 113, 0.14);
  color: #8df0b4;
  border-radius: 10px;
  padding: 8px 10px;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}

.char-list-scroll {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.char-list-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  text-align: left;
  padding: 7px 8px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text);
  cursor: pointer;
}

.char-list-item:hover {
  background: rgba(255, 255, 255, 0.05);
}

.char-list-item.active {
  background: rgba(46, 204, 113, 0.16);
  border-color: rgba(46, 204, 113, 0.45);
}

.char-swatch {
  width: 12px;
  height: 26px;
  border-radius: 6px;
  flex: none;
  border: 1px solid rgba(255, 255, 255, 0.25);
}

.char-list-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.char-list-meta strong {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.char-list-meta small {
  font-size: 10.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.char-badge {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 5px;
  border-radius: 99px;
  text-transform: uppercase;
}

.char-badge.custom {
  background: rgba(52, 152, 219, 0.22);
  color: #8cc9f5;
}

.char-badge.edited {
  background: rgba(243, 156, 18, 0.22);
  color: #fcd38d;
}

.char-preview-col {
  border-right: 1px solid var(--border);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(19, 26, 36, 0.6);
}

.char-preview-canvas {
  width: 100%;
  height: 290px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border);
}

.char-yaw-control {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
}

.char-yaw-control input {
  flex: 1;
}

.char-quick-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.char-form-col {
  padding: 12px 14px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.char-identity-grid,
.char-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.char-row-3 {
  display: grid;
  grid-template-columns: 1fr 1fr 0.9fr;
  gap: 8px;
  align-items: end;
}

.char-form-col label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: var(--text-muted);
}

.char-form-col input[type='text'],
.char-form-col select {
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 6px 8px;
  font-size: 12px;
}

.char-mini-label {
  display: block;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.char-seg {
  display: flex;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 2px;
  gap: 2px;
}

.char-seg button {
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  border-radius: 6px;
  padding: 5px 4px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.char-seg button.active {
  background: var(--emerald);
  color: #0e1d14;
}

.char-tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 6px;
}

.char-tabs button {
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.char-tabs button.active {
  background: var(--bg-panel-elev);
  border-color: var(--border);
  color: var(--text);
}

.char-tab-content {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.char-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.char-expr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 5px;
}

.char-chip {
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text);
  border-radius: 8px;
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.char-chip.active {
  background: rgba(46, 204, 113, 0.22);
  border-color: rgba(46, 204, 113, 0.65);
  color: #9bf3bf;
}

.char-chip.talk.active {
  background: rgba(243, 156, 18, 0.24);
  border-color: rgba(243, 156, 18, 0.65);
  color: #ffd588;
}

.char-outfit-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 7px;
}

.char-outfit-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 9px 6px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text);
  cursor: pointer;
}

.char-outfit-card:hover {
  border-color: rgba(46, 204, 113, 0.6);
  background: rgba(46, 204, 113, 0.1);
}

.char-outfit-card strong {
  font-size: 11.5px;
}

.char-outfit-dots {
  display: flex;
  gap: 4px;
}

.char-outfit-dots i {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.28);
}

.char-swatch-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.char-color-dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  cursor: pointer;
}

.char-color-dot.active {
  border-color: #ffffff;
  transform: scale(1.1);
}

.char-color-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
  gap: 8px;
}

.char-color-grid input[type='color'] {
  width: 100%;
  height: 28px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}

.char-toggle-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.char-toggle-row label {
  flex-direction: row;
  align-items: center;
  gap: 5px;
  color: var(--text);
  font-size: 11.5px;
  cursor: pointer;
}

.char-modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 16px;
  border-top: 1px solid var(--border);
  background: rgba(25, 33, 45, 0.85);
}

.char-status {
  font-size: 11.5px;
  color: #8df0b4;
}

.char-foot-actions {
  display: flex;
  gap: 8px;
}

.char-btn {
  border-radius: 9px;
  padding: 7px 13px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid var(--border);
}

.char-btn.primary {
  background: var(--emerald);
  border-color: #48dc86;
  color: #0e1d14;
}

.char-btn.secondary {
  background: var(--bg-panel-elev);
  color: var(--text);
}

.char-btn.danger {
  background: rgba(231, 76, 60, 0.22);
  border-color: rgba(231, 76, 60, 0.55);
  color: #ffb3aa;
}

@media (max-width: 820px) {
  .char-modal-body {
    grid-template-columns: 1fr;
    overflow-y: auto;
  }
  .char-list-col,
  .char-preview-col {
    border-right: 0;
    border-bottom: 1px solid var(--border);
  }
  .char-preview-canvas {
    height: 220px;
  }
}
</style>
