import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  clearScreen: false,
  server: { strictPort: true },
  plugins: [vue()],
  worker: { format: 'es' },
  // The 500 kB default is a generic warning, not a project budget. This early
  // visual 3D app is intentionally allowed to ship a larger initial bundle.
  build: { chunkSizeWarningLimit: 1000 },
})
