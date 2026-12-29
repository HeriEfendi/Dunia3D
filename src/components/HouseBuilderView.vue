<script lang="ts">
import { defineComponent } from 'vue'
import {
  ArrowLeft,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Footprints,
  Grid,
  LayoutTemplate,
  Moon,
  MousePointer2,
  Paintbrush,
  PlusSquare,
  Redo2,
  RotateCw,
  Sun,
  Trash2,
  Undo2,
  Upload,
} from '@lucide/vue'
import {
  HOUSE_CATALOG,
  HOUSE_CATEGORY_TABS,
  findHouseAsset,
} from '../worlds/house-builder/catalog'
import { HouseBuilderRuntime, type HouseCameraMode } from '../worlds/house-builder/HouseBuilderRuntime'
import {
  computeHouseBudget,
  createStarterHousePlan,
  formatRupiah,
} from '../worlds/house-builder/templates'
import {
  createEmptyHousePlan,
  HOUSE_LOT_PRESETS,
  HOUSE_PAINT_COLORS,
  loadSavedHousePlan,
  type HouseCategory,
  type HouseLevel,
  type HousePiece,
  type HousePlan,
  type HouseTool,
} from '../worlds/house-builder/types'

export default defineComponent({
  name: 'HouseBuilderView',
  components: {
    ArrowLeft,
    Copy,
    Download,
    Eraser,
    Eye,
    EyeOff,
    Footprints,
    Grid,
    LayoutTemplate,
    Moon,
    MousePointer2,
    Paintbrush,
    PlusSquare,
    Redo2,
    RotateCw,
    Sun,
    Trash2,
    Undo2,
    Upload,
  },
  emits: ['exit'],
  data() {
    const plan = loadSavedHousePlan() ?? createEmptyHousePlan(10, 20)
    return {
      runtime: undefined as HouseBuilderRuntime | undefined,
      lotWidth: plan.lotWidth,
      lotDepth: plan.lotDepth,
      lotPresets: HOUSE_LOT_PRESETS,
      tabs: HOUSE_CATEGORY_TABS,
      activeCategory: 'wall' as HouseCategory,
      interiorFilter: 'Semua',
      tool: 'place' as HouseTool,
      armedAssetId: 'wall.full' as string | null,
      activeColor: '#f5efe2',
      paintColors: HOUSE_PAINT_COLORS,
      activeLevel: 0 as HouseLevel,
      snapStep: 1,
      showGrid: true,
      selectedPiece: null as HousePiece | null,
      pieceCount: plan.pieces.length,
      budget: computeHouseBudget(plan.pieces),
      canUndo: false,
      canRedo: false,
      cameraMode: 'orbit' as HouseCameraMode,
      cutawayRoof: false,
      timeOfDay: 'day' as 'day' | 'night',
      panelOpen: true,
      lotPopoverOpen: false,
      initialPlan: plan,
    }
  },
  computed: {
    interiorSubGroups(): string[] {
      const set = new Set<string>(['Semua'])
      for (const item of HOUSE_CATALOG) {
        if (item.category === 'interior' && item.subGroup) set.add(item.subGroup)
      }
      return Array.from(set)
    },
    filteredItems() {
      return HOUSE_CATALOG.filter((item) => {
        if (item.category !== this.activeCategory) return false
        if (this.activeCategory === 'interior' && this.interiorFilter !== 'Semua') {
          return item.subGroup === this.interiorFilter
        }
        return true
      })
    },
    selectedAssetName(): string {
      if (!this.selectedPiece) return ''
      return findHouseAsset(this.selectedPiece.assetId)?.name ?? this.selectedPiece.assetId
    },
    formattedBudget(): string {
      return formatRupiah(this.budget)
    },
    lotArea(): number {
      return this.lotWidth * this.lotDepth
    },
    hintText(): string {
      if (this.cameraMode === 'walk') return 'Mode Keliling: WASD jalan · Shift lari · geser mouse lihat sekitar'
      if (this.tool === 'place') return 'Klik untuk taruh · Shift+Geser untuk gambar beruntun · R putar'
      if (this.tool === 'select') return 'Klik objek untuk pilih, klik tanah untuk pindah · R putar · Del hapus'
      if (this.tool === 'paint') return 'Pilih warna di panel lalu klik objek untuk mengecat'
      return 'Klik objek untuk menghapus'
    },
  },
  mounted() {
    const host = this.$refs.host as HTMLElement | undefined
    if (!host) return
    this.runtime = new HouseBuilderRuntime(host, this.initialPlan, {
      onSelect: (piece) => {
        this.selectedPiece = piece
      },
      onChange: (count, budget, canUndo, canRedo) => {
        this.pieceCount = count
        this.budget = budget
        this.canUndo = canUndo
        this.canRedo = canRedo
      },
    })
  },
  beforeUnmount() {
    this.runtime?.dispose()
    this.runtime = undefined
  },
  methods: {
    selectCategory(cat: HouseCategory) {
      this.activeCategory = cat
      this.interiorFilter = 'Semua'
      const first = HOUSE_CATALOG.find((i) => i.category === cat)
      if (first) this.pickAsset(first.id)
    },
    pickAsset(assetId: string) {
      this.armedAssetId = assetId
      this.tool = 'place'
      const asset = findHouseAsset(assetId)
      if (asset) {
        this.activeColor = asset.defaultColor
        if (asset.defaultLevel !== undefined) this.activeLevel = asset.defaultLevel
      }
      this.runtime?.setArmedAsset(assetId)
    },
    selectTool(tool: HouseTool) {
      this.tool = tool
      this.runtime?.setTool(tool)
    },
    pickColor(hex: string) {
      this.activeColor = hex
      this.runtime?.setColor(hex)
    },
    setLevel(level: HouseLevel) {
      this.activeLevel = level
      this.runtime?.setLevel(level)
    },
    toggleSnap() {
      this.snapStep = this.snapStep === 1 ? 0.5 : 1
      this.runtime?.setSnapStep(this.snapStep)
    },
    toggleGrid() {
      this.showGrid = !this.showGrid
      this.runtime?.setShowGrid(this.showGrid)
    },
    setCameraMode(mode: HouseCameraMode) {
      this.cameraMode = mode
      this.runtime?.setCameraMode(mode)
    },
    toggleCutaway() {
      this.cutawayRoof = !this.cutawayRoof
      this.runtime?.setCutawayRoof(this.cutawayRoof)
    },
    toggleTimeOfDay() {
      this.timeOfDay = this.timeOfDay === 'day' ? 'night' : 'day'
      this.runtime?.setTimeOfDay(this.timeOfDay)
    },
    loadStarterTemplate() {
      if (this.pieceCount > 0 && !window.confirm('Ganti denah saat ini dengan Template Rumah Minimalis 10×20?')) return
      const tpl = createStarterHousePlan()
      this.lotWidth = tpl.lotWidth
      this.lotDepth = tpl.lotDepth
      this.cutawayRoof = false
      this.runtime?.setCutawayRoof(false)
      this.runtime?.loadPlan(tpl)
    },
    triggerImport() {
      (this.$refs.importInput as HTMLInputElement | undefined)?.click()
    },
    async onImportFile(event: Event) {
      const input = event.target as HTMLInputElement
      const file = input.files?.[0]
      if (!file) return
      try {
        const text = await file.text()
        const parsed = JSON.parse(text) as Partial<HousePlan>
        if (parsed?.version !== 1 || !Array.isArray(parsed.pieces)) {
          window.alert('Format file JSON rumah tidak valid.')
          return
        }
        const loaded: HousePlan = {
          version: 1,
          name: typeof parsed.name === 'string' ? parsed.name : 'Rumah Impor',
          lotWidth: Number(parsed.lotWidth) || 10,
          lotDepth: Number(parsed.lotDepth) || 20,
          wallHeight: Number(parsed.wallHeight) || 2.8,
          groundColor: typeof parsed.groundColor === 'string' ? parsed.groundColor : '#76c46c',
          pieces: parsed.pieces,
          updatedAt: new Date().toISOString(),
        }
        this.lotWidth = loaded.lotWidth
        this.lotDepth = loaded.lotDepth
        this.runtime?.loadPlan(loaded)
      } catch {
        window.alert('Gagal membaca file JSON rumah.')
      } finally {
        input.value = ''
      }
    },
    applyLotSize(w?: number, d?: number) {
      this.lotWidth = Math.max(6, Math.min(40, Math.round(w ?? this.lotWidth)))
      this.lotDepth = Math.max(6, Math.min(40, Math.round(d ?? this.lotDepth)))
      this.runtime?.setLotSize(this.lotWidth, this.lotDepth)
      this.lotPopoverOpen = false
    },
    rotatePiece() {
      this.runtime?.rotateActive(Math.PI / 2)
    },
    duplicatePiece() {
      this.runtime?.duplicateSelected()
    },
    deletePiece() {
      if (this.selectedPiece) this.runtime?.removePiece(this.selectedPiece.id)
    },
    undo() {
      this.runtime?.undo()
    },
    redo() {
      this.runtime?.redo()
    },
    clearAll() {
      if (!this.pieceCount) return
      if (window.confirm('Kosongkan semua bangunan di lahan ini?')) {
        this.runtime?.clearAll()
      }
    },
    exportJson() {
      if (!this.runtime) return
      const blob = new Blob([this.runtime.exportPlanJson()], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rumah-${this.lotWidth}x${this.lotDepth}.dunia3d.json`
      a.click()
      URL.revokeObjectURL(url)
    },
  },
})
</script>

<template>
  <section class="hb-root" aria-label="Mode Bangun Rumah">
    <div ref="host" class="hb-viewport"></div>

    <!-- Top Header -->
    <header class="hb-topbar">
      <div class="hb-group">
        <button class="hb-btn" title="Kembali ke Home" @click="$emit('exit')">
          <ArrowLeft :size="16" />
          <span>Home</span>
        </button>
        <div class="hb-lot-wrap">
          <button class="hb-btn" @click="lotPopoverOpen = !lotPopoverOpen">
            <Grid :size="15" />
            <span>{{ lotWidth }} × {{ lotDepth }} m</span>
          </button>
          <div v-if="lotPopoverOpen" class="hb-lot-popover">
            <div class="hb-lot-title">Ukuran Tanah</div>
            <div class="hb-lot-presets">
              <button
                v-for="p in lotPresets"
                :key="p.label"
                @click="applyLotSize(p.w, p.d)"
              >
                {{ p.label }}
              </button>
            </div>
            <div class="hb-lot-inputs">
              <label>L <input v-model.number="lotWidth" type="number" min="6" max="40" /></label>
              <label>P <input v-model.number="lotDepth" type="number" min="6" max="40" /></label>
              <button class="hb-apply-btn" @click="applyLotSize()">Atur</button>
            </div>
          </div>
        </div>
      </div>

      <div class="hb-group">
        <div class="hb-level-pills">
          <button :class="{ active: activeLevel === 0 }" @click="setLevel(0)">Lt. 1</button>
          <button :class="{ active: activeLevel === 1 }" @click="setLevel(1)">Lt. 2</button>
          <button :class="{ active: activeLevel === 2 }" @click="setLevel(2)">Atap</button>
        </div>
        <div class="hb-level-pills">
          <button :class="{ active: cameraMode === 'orbit' }" title="Kamera 3D Orbit" @click="setCameraMode('orbit')">3D</button>
          <button :class="{ active: cameraMode === 'top' }" title="Denah Tampak Atas" @click="setCameraMode('top')">Denah</button>
          <button :class="{ active: cameraMode === 'walk' }" title="Keliling di dalam rumah (WASD)" @click="setCameraMode('walk')"><Footprints :size="13" /></button>
        </div>
      </div>

      <div class="hb-group">
        <button class="hb-icon-btn" :class="{ active: cutawayRoof }" :title="cutawayRoof ? 'Tampilkan atap' : 'Sembunyikan atap (lihat interior)'" @click="toggleCutaway">
          <EyeOff v-if="cutawayRoof" :size="16" />
          <Eye v-else :size="16" />
        </button>
        <button class="hb-icon-btn" :class="{ active: timeOfDay === 'night' }" :title="timeOfDay === 'day' ? 'Lihat suasana malam' : 'Kembali ke siang'" @click="toggleTimeOfDay">
          <Moon v-if="timeOfDay === 'day'" :size="16" />
          <Sun v-else :size="16" />
        </button>
        <button class="hb-icon-btn" title="Muat Template Rumah Minimalis 10×20" @click="loadStarterTemplate"><LayoutTemplate :size="16" /></button>
        <button class="hb-icon-btn" :disabled="!canUndo" title="Undo (Ctrl+Z)" @click="undo"><Undo2 :size="16" /></button>
        <button class="hb-icon-btn" :disabled="!canRedo" title="Redo (Ctrl+Y)" @click="redo"><Redo2 :size="16" /></button>
        <button class="hb-icon-btn" title="Impor JSON rumah" @click="triggerImport"><Upload :size="16" /></button>
        <input ref="importInput" type="file" accept=".json,application/json" hidden @change="onImportFile" />
        <button class="hb-icon-btn" title="Ekspor JSON" @click="exportJson"><Download :size="16" /></button>
        <button class="hb-icon-btn danger" title="Kosongkan lahan" @click="clearAll"><Trash2 :size="16" /></button>
      </div>
    </header>

    <!-- Left Tool Bar -->
    <div class="hb-toolbar">
      <button :class="{ active: tool === 'place' }" title="Pasang komponen" @click="selectTool('place')">
        <PlusSquare :size="17" />
        <span>Pasang</span>
      </button>
      <button :class="{ active: tool === 'select' }" title="Pilih & pindah" @click="selectTool('select')">
        <MousePointer2 :size="17" />
        <span>Pindah</span>
      </button>
      <button :class="{ active: tool === 'paint' }" title="Cat komponen" @click="selectTool('paint')">
        <Paintbrush :size="17" />
        <span>Cat</span>
      </button>
      <button :class="{ active: tool === 'erase' }" title="Hapus komponen" @click="selectTool('erase')">
        <Eraser :size="17" />
        <span>Hapus</span>
      </button>
      <div class="hb-tool-sep"></div>
      <button title="Putar 90° (R)" @click="rotatePiece">
        <RotateCw :size="17" />
        <span>Putar</span>
      </button>
      <button :class="{ active: snapStep === 0.5 }" title="Snap grid 0.5m / 1m" @click="toggleSnap">
        <Grid :size="16" />
        <span>{{ snapStep }}m</span>
      </button>
      <button :class="{ active: showGrid }" title="Tampilkan / sembunyikan grid" @click="toggleGrid">
        <span>Grid</span>
      </button>
    </div>

    <!-- Right Catalog & Paint Drawer -->
    <aside class="hb-panel" :class="{ collapsed: !panelOpen }">
      <button class="hb-panel-toggle" @click="panelOpen = !panelOpen">
        {{ panelOpen ? 'Tutup Katalog' : 'Katalog' }}
      </button>

      <template v-if="panelOpen">
        <div class="hb-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            :class="{ active: activeCategory === tab.id }"
            @click="selectCategory(tab.id)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div v-if="activeCategory === 'interior'" class="hb-subtabs">
          <button
            v-for="sub in interiorSubGroups"
            :key="sub"
            :class="{ active: interiorFilter === sub }"
            @click="interiorFilter = sub"
          >
            {{ sub }}
          </button>
        </div>

        <div class="hb-catalog-grid">
          <button
            v-for="item in filteredItems"
            :key="item.id"
            class="hb-item"
            :class="{ active: tool === 'place' && armedAssetId === item.id }"
            @click="pickAsset(item.id)"
          >
            <span class="hb-item-swatch" :style="{ background: item.defaultColor }"></span>
            <span class="hb-item-name">{{ item.name }}</span>
          </button>
        </div>

        <div class="hb-paint-section">
          <div class="hb-section-label">Warna Cat</div>
          <div class="hb-swatches">
            <button
              v-for="c in paintColors"
              :key="c.hex"
              class="hb-swatch"
              :class="{ active: activeColor.toLowerCase() === c.hex.toLowerCase() }"
              :style="{ background: c.hex }"
              :title="c.name"
              @click="pickColor(c.hex)"
            ></button>
          </div>
        </div>

        <div v-if="selectedPiece" class="hb-selected-bar">
          <div class="hb-selected-name">{{ selectedAssetName }}</div>
          <div class="hb-selected-actions">
            <button title="Putar 90°" @click="rotatePiece"><RotateCw :size="14" /></button>
            <button title="Duplikat" @click="duplicatePiece"><Copy :size="14" /></button>
            <button class="danger" title="Hapus" @click="deletePiece"><Trash2 :size="14" /></button>
          </div>
        </div>
      </template>
    </aside>

    <!-- Bottom Compact Hint & Live Simulation Budget -->
    <div class="hb-hint">
      <strong>{{ pieceCount }}</strong> item <b>·</b> {{ lotArea }} m² <b>·</b> <strong class="hb-budget">{{ formattedBudget }}</strong> <b>·</b> {{ hintText }}
    </div>
  </section>
</template>

<style scoped>
.hb-root {
  position: fixed;
  inset: 0;
  z-index: 55;
  overflow: hidden;
  background: #d8eefb;
  font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
  color: #f8fafc;
}

.hb-viewport {
  width: 100%;
  height: 100%;
}

.hb-topbar {
  position: absolute;
  top: max(12px, env(safe-area-inset-top));
  left: max(12px, env(safe-area-inset-left));
  right: max(12px, env(safe-area-inset-right));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
  z-index: 10;
}

.hb-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  pointer-events: auto;
}

.hb-btn,
.hb-icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(18, 28, 43, 0.9);
  color: #f8fafc;
  font: 700 12px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-icon-btn {
  width: 36px;
  padding: 0;
  justify-content: center;
}

.hb-icon-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.hb-icon-btn.active {
  background: rgba(241, 196, 15, 0.24);
  border-color: rgba(241, 196, 15, 0.6);
  color: #fde68a;
}

.hb-budget {
  color: #9bf3bf;
}

.hb-icon-btn.danger:hover,
.hb-selected-actions button.danger:hover {
  background: rgba(231, 76, 60, 0.28);
  border-color: rgba(231, 76, 60, 0.65);
}

.hb-level-pills {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(18, 28, 43, 0.9);
  gap: 3px;
}

.hb-level-pills button {
  height: 30px;
  padding: 0 11px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(226, 232, 240, 0.8);
  font: 700 11.5px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-level-pills button.active {
  background: #2ecc71;
  color: #0b2416;
}

.hb-lot-wrap {
  position: relative;
}

.hb-lot-popover {
  position: absolute;
  top: 42px;
  left: 0;
  width: 224px;
  padding: 12px;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(18, 28, 43, 0.96);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.4);
  display: grid;
  gap: 9px;
}

.hb-lot-title {
  font-size: 11.5px;
  font-weight: 800;
  color: #fde68a;
}

.hb-lot-presets {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 5px;
}

.hb-lot-presets button {
  padding: 6px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #f8fafc;
  font: 700 11px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-lot-inputs {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.hb-lot-inputs input {
  width: 48px;
  padding: 4px 6px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font: 700 11px 'DM Sans', system-ui, sans-serif;
}

.hb-apply-btn {
  margin-left: auto;
  padding: 5px 10px;
  border: none;
  border-radius: 7px;
  background: #2ecc71;
  color: #0b2416;
  font: 800 11px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

/* ---- Left Toolbar ---- */
.hb-toolbar {
  position: absolute;
  top: 62px;
  left: max(12px, env(safe-area-inset-left));
  z-index: 9;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(18, 28, 43, 0.9);
}

.hb-toolbar button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 50px;
  padding: 7px 6px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: rgba(226, 232, 240, 0.86);
  font: 700 9.5px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-toolbar button.active {
  background: rgba(46, 204, 113, 0.24);
  border-color: rgba(46, 204, 113, 0.55);
  color: #9bf3bf;
}

.hb-tool-sep {
  height: 1px;
  margin: 2px 4px;
  background: rgba(255, 255, 255, 0.14);
}

/* ---- Right Catalog Panel ---- */
.hb-panel {
  position: absolute;
  top: 62px;
  right: max(12px, env(safe-area-inset-right));
  bottom: max(46px, calc(env(safe-area-inset-bottom) + 40px));
  width: 268px;
  z-index: 9;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(18, 28, 43, 0.92);
  overflow: hidden;
}

.hb-panel.collapsed {
  bottom: auto;
  width: auto;
  padding: 6px;
}

.hb-panel-toggle {
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #f8fafc;
  font: 700 11px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.hb-tabs button {
  padding: 5px 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: rgba(226, 232, 240, 0.8);
  font: 700 10.5px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-tabs button.active {
  background: #f1c40f;
  color: #1e1b18;
  border-color: #f1c40f;
}

.hb-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.hb-subtabs button {
  padding: 3px 7px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: rgba(226, 232, 240, 0.72);
  font: 600 10px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-subtabs button.active {
  background: rgba(46, 204, 113, 0.22);
  color: #9bf3bf;
  border-color: rgba(46, 204, 113, 0.5);
}

.hb-catalog-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
  align-content: start;
}

.hb-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: #f8fafc;
  text-align: left;
  font: 700 10.5px 'DM Sans', system-ui, sans-serif;
  cursor: pointer;
}

.hb-item.active {
  background: rgba(46, 204, 113, 0.22);
  border-color: #2ecc71;
}

.hb-item-swatch {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  flex-shrink: 0;
}

.hb-item-name {
  line-height: 1.2;
}

.hb-paint-section {
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  padding-top: 8px;
}

.hb-section-label {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: rgba(226, 232, 240, 0.72);
  margin-bottom: 6px;
}

.hb-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.hb-swatch {
  width: 21px;
  height: 21px;
  border-radius: 6px;
  border: 2px solid rgba(255, 255, 255, 0.28);
  cursor: pointer;
}

.hb-swatch.active {
  border-color: #f1c40f;
  transform: scale(1.12);
}

.hb-selected-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 10px;
  background: rgba(241, 196, 15, 0.16);
  border: 1px solid rgba(241, 196, 15, 0.45);
}

.hb-selected-name {
  font-size: 11px;
  font-weight: 800;
  color: #fde68a;
}

.hb-selected-actions {
  display: inline-flex;
  gap: 4px;
}

.hb-selected-actions button {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(18, 28, 43, 0.8);
  color: #f8fafc;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.hb-hint {
  position: absolute;
  left: max(12px, env(safe-area-inset-left));
  bottom: max(10px, env(safe-area-inset-bottom));
  z-index: 8;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(18, 28, 43, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 11px;
  color: rgba(241, 245, 249, 0.9);
}

@media (max-width: 720px) {
  .hb-panel {
    top: auto;
    left: 10px;
    right: 10px;
    width: auto;
    max-height: 44vh;
    bottom: 42px;
  }
  .hb-toolbar {
    flex-direction: row;
    top: auto;
    bottom: 42px;
    left: 10px;
    max-width: calc(100vw - 20px);
    overflow-x: auto;
  }
  .hb-panel:not(.collapsed) {
    bottom: 104px;
  }
  .hb-hint {
    display: none;
  }
}
</style>
