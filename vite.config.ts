import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  clearScreen: false,
  plugins: [vue()],
  worker: { format: 'es' },
  // The 500 kB default is a generic warning, not a project budget. This early
  // visual 3D app is intentionally allowed to ship a larger initial bundle.
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three'
          if (id.includes('node_modules/vue') || id.includes('node_modules/dexie') || id.includes('node_modules/@lucide')) {
            return 'vendor-app'
          }
          if (id.includes('/src/worlds/zones/city') || id.includes('/src/worlds/interiors/')) {
            return 'world-city-interiors'
          }
          if (id.includes('/src/worlds/zones/builders')) {
            return 'world-zones'
          }
        },
      },
    },
  },
})
