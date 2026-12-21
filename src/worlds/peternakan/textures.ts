import * as THREE from 'three'

export function canvasTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D, width: number, height: number) => void, repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  paint(canvas.getContext('2d')!, width, height)
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(...repeat); texture.anisotropy = 4; texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function furTexture(base: string, spot: string, spots: number, seed: number): THREE.CanvasTexture {
  let state = seed
  const random = () => (state = state * 16807 % 2147483647) / 2147483647
  return canvasTexture(256, 256, (ctx, width, height) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, width, height); ctx.fillStyle = spot
    for (let i = 0; i < spots; i++) {
      const x = random() * width, y = random() * height, radius = 16 + random() * 32
      for (const dx of [-width, 0, width]) for (let j = 0; j < 6; j++) {
        ctx.beginPath(); ctx.arc(x + dx + (random() - 0.5) * radius, y + (random() - 0.5) * radius, radius * (0.4 + random() * 0.6), 0, Math.PI * 2); ctx.fill()
      }
    }
    for (let i = 0; i < 2500; i++) { ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.fillRect(random() * width, random() * height, 1, 3) }
  })
}
