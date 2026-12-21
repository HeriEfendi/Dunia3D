import * as THREE from 'three'
import { box, cylinder, mat, mesh } from './shared'

export function addPeternakanEnvironment(scene: THREE.Scene): void {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#5d9a45'; ctx.fillRect(0, 0, 256, 256)
  let seed = 11; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 3500; i++) { ctx.fillStyle = `hsl(${85 + random() * 35},${40 + random() * 25}%,${26 + random() * 24}%)`; ctx.fillRect(random() * 256, random() * 256, 2, 2 + random() * 3) }
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(45, 45)
  const ground = mesh(scene, new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }), [0, 0, 0]); ground.rotation.x = -Math.PI / 2
  const path = mesh(scene, new THREE.PlaneGeometry(12, 3), mat(0xa88a5c, 1), [-2, 0.02, 2]); path.rotation.x = -Math.PI / 2
  const pond = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32), new THREE.MeshStandardMaterial({ color: 0x2f7fa6, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.88 }))
  pond.rotation.x = -Math.PI / 2; pond.position.set(13, 0.04, -20); scene.add(pond)
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, rock = mesh(scene, new THREE.SphereGeometry(0.5, 8, 6), mat(0x8a8f94), [13 + Math.cos(a) * 5.7, 0.2, -20 + Math.sin(a) * 5.7]); rock.scale.y = 0.6 }
  const hay = mat(0xd9b84a, 1)
  for (const [x, y, z] of [[-6.5, 0.6, -4], [-6.5, 0.6, -5.4], [-6.5, 1.7, -4.7]]) { const bale = cylinder(scene, 0.6, 0.6, 1.3, hay, [x, y, z], 16); bale.rotation.x = Math.PI / 2 }
  box(scene, [3, 0.5, 0.8], mat(0x8a5a35), [20, 0.25, -7]); box(scene, [2.8, 0.1, 0.6], new THREE.MeshStandardMaterial({ color: 0x5ab0d8, roughness: 0.1 }), [20, 0.45, -7])
  const fenceMat = mat(0xefe8da, 0.9)
  const fenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const length = Math.hypot(x2 - x1, z2 - z1), group = new THREE.Group(); group.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); group.rotation.y = Math.atan2(x2 - x1, z2 - z1)
    box(group, [0.16, 1.2, 0.16], fenceMat, [0, 0.6, -length / 2]); box(group, [0.08, 0.12, length], fenceMat, [0, 0.45, 0]); box(group, [0.08, 0.12, length], fenceMat, [0, 0.95, 0]); scene.add(group)
  }
  for (let x = 3; x < 23; x += 2) { fenceSegment(x, -10, x + 2, -10); fenceSegment(x + 2, 10, x, 10) }
  for (let z = -10; z < 10; z += 2) { fenceSegment(23, z, 23, z + 2); if (z !== 0 && z !== 2) fenceSegment(3, z + 2, 3, z) }
}
