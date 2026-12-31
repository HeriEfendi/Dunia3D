import { createApp } from 'vue'
import App from './App.vue'
import './styles.css'
import './ui-compact.css'

// Request landscape orientation on supported mobile browsers / PWAs
const lockLandscape = () => {
  const orientation = globalThis.screen?.orientation as (ScreenOrientation & {
    lock?: (orientation: string) => Promise<void>
  }) | undefined
  orientation?.lock?.('landscape')?.catch(() => {
    // Ignore when unsupported or when not in fullscreen/PWA mode
  })
}

if (typeof window !== 'undefined') {
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window
  if (isTouchDevice) {
    lockLandscape()
    window.addEventListener('pointerdown', lockLandscape, { passive: true })
    window.addEventListener('touchend', lockLandscape, { passive: true })
    window.addEventListener('fullscreenchange', lockLandscape, { passive: true })
  }
}

createApp(App).mount('#app')
